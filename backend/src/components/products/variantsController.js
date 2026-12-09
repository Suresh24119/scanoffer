import {
  addProductActivity,
  canonicalAttributes,
  cleanText,
  getMerchantContext,
  makeProductError,
  milliToQuantity,
  minorToMoney,
  moneyToMinor,
  newId,
  nowIso,
  quantityToMilli,
  sendProductError,
  validateUploads,
  withImmediateTransaction,
} from './productHelpers.js';
import { lockBusinessNamespace } from '../../utils/databaseLocks.js';
import { parseBoolean } from '../../utils/helpers.js';

const getOwnedProduct = async (db, businessId, productId) => db.prepare(`
  SELECT id, sku, name, unit, track_inventory AS trackInventory, has_variants AS hasVariants, version, is_archived AS isArchived
  FROM products WHERE id = ? AND business_id = ?
`).get(productId, businessId);

export const listVariants = async (req, res, _next, db) => {
  try {
    const context = await getMerchantContext(db, req.userId);
    if (!context) return res.status(404).json({ success: false, code: 'BUSINESS_NOT_FOUND', error: 'Business profile not found.' });
    const product = await getOwnedProduct(db, context.business.id, req.params.id);
    if (!product || product.isArchived) return res.status(404).json({ success: false, code: 'PRODUCT_NOT_FOUND', error: 'Product not found.' });
    const rows = await db.prepare(`
      SELECT v.id,v.sku,v.attributes_json AS attributesJson,v.mrp_minor AS mrpMinor,
        v.selling_price_minor AS sellingPriceMinor,v.cost_price_minor AS costPriceMinor,
        v.is_active AS isActive,v.version,v.created_at AS createdAt,
        COALESCE((SELECT SUM(ib.available_milli) FROM inventory_balances ib WHERE ib.variant_id=v.id),0) AS stockMilli,
        (SELECT pi.image_url FROM product_images pi WHERE pi.variant_id=v.id ORDER BY pi.is_primary DESC,pi.sort_order LIMIT 1) AS imageUrl
      FROM product_variants v WHERE v.product_id = ? ORDER BY v.created_at
    `).all(product.id);
    return res.json({ success: true, data: rows.map((row) => ({
      id: row.id, sku: row.sku, attributes: JSON.parse(row.attributesJson || '{}'),
      mrp: minorToMoney(row.mrpMinor), sellingPrice: minorToMoney(row.sellingPriceMinor), costPrice: minorToMoney(row.costPriceMinor),
      stock: milliToQuantity(row.stockMilli), imageUrl: row.imageUrl || '', isActive: Boolean(row.isActive), version: Number(row.version || 1), createdAt: row.createdAt,
    })) });
  } catch (error) { return sendProductError(res, error); }
};

export const createVariant = async (req, res, _next, db) => {
  try {
    const context = await getMerchantContext(db, req.userId);
    if (!context) return res.status(404).json({ success: false, code: 'BUSINESS_NOT_FOUND', error: 'Business profile not found.' });
    const product = await getOwnedProduct(db, context.business.id, req.params.id);
    if (!product || product.isArchived) return res.status(404).json({ success: false, code: 'PRODUCT_NOT_FOUND', error: 'Product not found.' });
    if (!context.plan.productVariantsPerItem) throw makeProductError(403, 'FEATURE_NOT_ALLOWED', 'Product variants require a paid plan.', { show_upgrade_modal: true });
    const count = await db.prepare('SELECT COUNT(*) AS total FROM product_variants WHERE product_id = ? AND is_active = 1').get(product.id);
    if (Number(count?.total || 0) >= context.plan.productVariantsPerItem) throw makeProductError(403, 'VARIANT_LIMIT_REACHED', `Your plan allows ${context.plan.productVariantsPerItem} variants per product.`, { show_upgrade_modal: true });
    const body = req.body || {};
    const sku = cleanText(body.sku, 100).toUpperCase();
    const attributesJson = canonicalAttributes(body.attributes);
    const sellingPriceMinor = moneyToMinor(body.selling_price ?? body.sellingPrice);
    const mrpMinor = moneyToMinor(body.mrp, { optional: true });
    const costPriceMinor = moneyToMinor(body.cost_price ?? body.costPrice, { optional: true });
    const openingStock = quantityToMilli(body.opening_stock ?? body.openingStock ?? 0, product.unit);
    if (!sku || !attributesJson) throw makeProductError(400, 'CONTENT_INVALID', 'Variant SKU and at least one attribute are required.');
    if (!Number.isSafeInteger(sellingPriceMinor) || sellingPriceMinor < 0 || (mrpMinor !== null && (!Number.isSafeInteger(mrpMinor) || mrpMinor < sellingPriceMinor)) || (costPriceMinor !== null && (!Number.isSafeInteger(costPriceMinor) || costPriceMinor < 0))) throw makeProductError(400, 'INVALID_PRICE', 'Enter valid variant prices.');
    if (!Number.isSafeInteger(openingStock) || openingStock < 0) throw makeProductError(400, 'INVALID_QUANTITY', 'Enter a valid non-negative opening quantity.');
    const imageIds = Array.isArray(body.image_file_ids) ? body.image_file_ids : [];
    if (imageIds.length > context.plan.productImagesPerItem) throw makeProductError(403, 'IMAGE_LIMIT_REACHED', `Your plan allows up to ${context.plan.productImagesPerItem} images for this item.`, { show_upgrade_modal: true });
    const uploads = await validateUploads(db, req.userId, context.business.id, imageIds);
    const variantId = newId();
    const now = nowIso();

    await withImmediateTransaction(db, async () => {
      await lockBusinessNamespace(db, context.business.id, 'catalogue-identifiers');
      const duplicateSku = await db.prepare(`
        SELECT p.id FROM products p WHERE p.business_id=? AND LOWER(p.sku)=LOWER(?) AND p.is_archived=0
        UNION ALL SELECT v.id FROM product_variants v JOIN products p ON p.id=v.product_id WHERE p.business_id=? AND LOWER(v.sku)=LOWER(?) AND v.is_active=1 LIMIT 1
      `).get(context.business.id, sku, context.business.id, sku);
      if (duplicateSku) throw makeProductError(409, 'DUPLICATE_SKU', 'A product or variant with this SKU already exists.');
      const duplicateAttributes = await db.prepare('SELECT id FROM product_variants WHERE product_id = ? AND attributes_json = ?').get(product.id, attributesJson);
      if (duplicateAttributes) throw makeProductError(409, 'VARIANT_ALREADY_EXISTS', 'This variant combination already exists.');
      const current = await db.prepare('SELECT version,has_variants AS hasVariants FROM products WHERE id=? AND business_id=?').get(product.id, context.business.id);
      const variantCount = await db.prepare('SELECT COUNT(*) AS total FROM product_variants WHERE product_id=?').get(product.id);
      if (Number(variantCount?.total || 0) >= context.plan.productVariantsPerItem) throw makeProductError(403, 'VARIANT_LIMIT_REACHED', `Your plan allows ${context.plan.productVariantsPerItem} variants per product.`, { show_upgrade_modal: true });
      if (Number(current?.version) !== Number(product.version)) throw makeProductError(409, 'PRODUCT_VERSION_CONFLICT', 'This product changed on another device. Refresh before adding a variant.');

      let transferredMilli = 0;
      if (Number(variantCount?.total || 0) === 0 && product.trackInventory) {
        const parentBalance = await db.prepare('SELECT id,available_milli AS availableMilli FROM inventory_balances WHERE business_id=? AND product_id=? AND variant_id IS NULL').get(context.business.id, product.id);
        transferredMilli = Number(parentBalance?.availableMilli || 0);
        if (parentBalance) await db.prepare('UPDATE inventory_balances SET available_milli=0,updated_at=? WHERE id=?').run(now, parentBalance.id);
      }
      const initialMilli = Number(variantCount?.total || 0) === 0 && transferredMilli > 0 ? transferredMilli : openingStock;
      await db.prepare(`INSERT INTO product_variants (id,product_id,sku,attributes_json,mrp_minor,selling_price_minor,cost_price_minor,is_active,version,created_at,updated_at) VALUES (?,?,?,?,?,?,?,1,1,?,?)`)
        .run(variantId, product.id, sku, attributesJson, mrpMinor ?? sellingPriceMinor, sellingPriceMinor, costPriceMinor || 0, now, now);
      if (product.trackInventory) {
        const inventoryId = newId();
        await db.prepare('INSERT INTO inventory_balances (id,business_id,product_id,variant_id,available_milli,updated_at) VALUES (?,?,?,?,?,?)')
          .run(inventoryId, context.business.id, product.id, variantId, initialMilli, now);
        if (initialMilli > 0) {
          await db.prepare(`INSERT INTO inventory_movements (id,inventory_id,movement_type,quantity_change_milli,previous_quantity_milli,new_quantity_milli,reason,reference_number,idempotency_key,performed_by,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
            .run(newId(), inventoryId, 'opening_stock', initialMilli, 0, initialMilli, transferredMilli > 0 ? 'Transferred from simple product inventory' : 'Opening variant stock', '', `variant-opening:${variantId}`, req.userId, now);
        }
      }
      for (let index = 0; index < uploads.length; index += 1) {
        const image = uploads[index];
        await db.prepare(`INSERT INTO product_images (id,product_id,variant_id,upload_id,image_url,alt_text,sort_order,is_primary,created_at) VALUES (?,?,?,?,?,?,?,?,?)`)
          .run(newId(), product.id, variantId, image.id, image.url, `${product.name} ${sku}`, index, index === 0 ? 1 : 0, now);
      }
      await db.prepare('UPDATE products SET has_variants=1,stock=0,version=version+1,updated_at=? WHERE id=? AND business_id=?')
        .run(now, product.id, context.business.id);
      await addProductActivity(db, context.business.id, req.userId, 'product_variant_created', product.id, { variant_id: variantId, sku, transferred_milli: transferredMilli });
    });
    return res.status(201).json({ success: true, data: { id: variantId, productId: product.id, sku, attributes: JSON.parse(attributesJson), mrp: minorToMoney(mrpMinor ?? sellingPriceMinor), sellingPrice: minorToMoney(sellingPriceMinor), stock: milliToQuantity(Number(product.trackInventory ? (await db.prepare('SELECT available_milli AS stock FROM inventory_balances WHERE variant_id=?').get(variantId))?.stock || 0 : 0)) } });
  } catch (error) { return sendProductError(res, error); }
};

export const updateVariant = async (req, res, _next, db) => {
  try {
    const context = await getMerchantContext(db, req.userId);
    if (!context) return res.status(404).json({ success: false, code: 'BUSINESS_NOT_FOUND', error: 'Business profile not found.' });
    const product = await getOwnedProduct(db, context.business.id, req.params.id);
    if (!product || product.isArchived) return res.status(404).json({ success: false, code: 'PRODUCT_NOT_FOUND', error: 'Product not found.' });
    const variant = await db.prepare('SELECT * FROM product_variants WHERE id=? AND product_id=?').get(req.params.variantId, product.id);
    if (!variant) return res.status(404).json({ success: false, code: 'VARIANT_NOT_FOUND', error: 'Variant not found.' });
    const expected = Number(req.body?.expected_version ?? req.body?.expectedVersion);
    if (!Number.isInteger(expected) || expected !== Number(variant.version)) return res.status(409).json({ success: false, code: 'PRODUCT_VERSION_CONFLICT', error: 'This variant changed on another device. Refresh before saving.', data: { current_version: Number(variant.version) } });
    const attrs = req.body?.attributes === undefined ? variant.attributes_json : canonicalAttributes(req.body.attributes);
    if (!attrs) throw makeProductError(400, 'CONTENT_INVALID', 'Add at least one variant attribute.');
    const sku = req.body?.sku === undefined ? variant.sku : cleanText(req.body.sku, 100).toUpperCase();
    const selling = req.body?.selling_price === undefined && req.body?.sellingPrice === undefined ? Number(variant.selling_price_minor) : moneyToMinor(req.body?.selling_price ?? req.body?.sellingPrice);
    const mrp = req.body?.mrp === undefined ? variant.mrp_minor : moneyToMinor(req.body?.mrp, { optional: true });
    const cost = req.body?.cost_price === undefined && req.body?.costPrice === undefined ? variant.cost_price_minor : moneyToMinor(req.body?.cost_price ?? req.body?.costPrice, { optional: true });
    if (!sku || !Number.isSafeInteger(selling) || selling < 0 || (mrp !== null && (!Number.isSafeInteger(mrp) || mrp < selling)) || (cost !== null && (!Number.isSafeInteger(cost) || cost < 0))) throw makeProductError(400, 'INVALID_PRICE', 'Enter valid variant SKU and prices.');
    const active = req.body?.is_active === undefined && req.body?.isActive === undefined
      ? Boolean(variant.is_active)
      : parseBoolean(req.body?.is_active ?? req.body?.isActive, Boolean(variant.is_active));
    await withImmediateTransaction(db, async () => {
      await lockBusinessNamespace(db, context.business.id, 'catalogue-identifiers');
      const latest = await db.prepare('SELECT version FROM product_variants WHERE id=? AND product_id=?').get(variant.id, product.id);
      if (Number(latest?.version) !== expected) throw makeProductError(409, 'PRODUCT_VERSION_CONFLICT', 'This variant changed on another device. Refresh before saving.');
      const duplicateInProduct = await db.prepare('SELECT id FROM product_variants WHERE product_id=? AND LOWER(sku)=LOWER(?) AND id<>?').get(product.id, sku, variant.id);
      if (duplicateInProduct) throw makeProductError(409, 'DUPLICATE_SKU', 'This product already has a variant with that SKU.');
      if (active) {
        const duplicateSku = await db.prepare(`
          SELECT p.id FROM products p WHERE p.business_id=? AND LOWER(p.sku)=LOWER(?) AND p.is_archived=0
          UNION ALL SELECT v.id FROM product_variants v JOIN products p ON p.id=v.product_id WHERE p.business_id=? AND LOWER(v.sku)=LOWER(?) AND v.is_active=1 AND v.id<>? LIMIT 1
        `).get(context.business.id, sku, context.business.id, sku, variant.id);
        if (duplicateSku) throw makeProductError(409, 'DUPLICATE_SKU', 'A product or variant with this SKU already exists.');
      }
      const duplicate = await db.prepare('SELECT id FROM product_variants WHERE product_id=? AND attributes_json=? AND id<>?').get(product.id, attrs, variant.id);
      if (duplicate) throw makeProductError(409, 'VARIANT_ALREADY_EXISTS', 'This variant combination already exists.');
      await db.prepare('UPDATE product_variants SET sku=?,attributes_json=?,mrp_minor=?,selling_price_minor=?,cost_price_minor=?,is_active=?,version=version+1,updated_at=? WHERE id=? AND product_id=? AND version=?')
        .run(sku, attrs, mrp ?? selling, selling, cost || 0, active ? 1 : 0, nowIso(), variant.id, product.id, expected);
      await db.prepare('UPDATE products SET version=version+1,updated_at=? WHERE id=?').run(nowIso(), product.id);
      await addProductActivity(db, context.business.id, req.userId, 'product_variant_updated', product.id, { variant_id: variant.id, sku });
    });
    return res.json({ success: true, message: 'Variant updated.', data: { id: variant.id, sku, attributes: JSON.parse(attrs), version: expected + 1, isActive: active } });
  } catch (error) { return sendProductError(res, error); }
};

export const addProductImages = async (req, res, _next, db) => {
  try {
    const context = await getMerchantContext(db, req.userId);
    if (!context) return res.status(404).json({ success: false, code: 'BUSINESS_NOT_FOUND', error: 'Business profile not found.' });
    const product = await getOwnedProduct(db, context.business.id, req.params.id);
    if (!product || product.isArchived) return res.status(404).json({ success: false, code: 'PRODUCT_NOT_FOUND', error: 'Product not found.' });
    const ids = Array.isArray(req.body?.image_file_ids) ? req.body.image_file_ids : Array.isArray(req.body?.imageFileIds) ? req.body.imageFileIds : [];
    const currentCount = await db.prepare('SELECT COUNT(*) AS total FROM product_images WHERE product_id=? AND variant_id IS NULL').get(product.id);
    if (Number(currentCount?.total || 0) + ids.length > context.plan.productImagesPerItem) throw makeProductError(403, 'IMAGE_LIMIT_REACHED', `Your plan allows up to ${context.plan.productImagesPerItem} images per product.`, { show_upgrade_modal: true });
    const images = await validateUploads(db, req.userId, context.business.id, ids);
    const now = nowIso();
    for (let index = 0; index < images.length; index += 1) {
      const image = images[index];
      await db.prepare('INSERT INTO product_images (id,product_id,upload_id,image_url,alt_text,sort_order,is_primary,created_at) VALUES (?,?,?,?,?,?,?,?)')
        .run(newId(), product.id, image.id, image.url, cleanText(req.body?.alt_text, 160) || product.name, Number(currentCount?.total || 0) + index, Number(currentCount?.total || 0) === 0 && index === 0 ? 1 : 0, now);
    }
    if (images[0] && Number(currentCount?.total || 0) === 0) await db.prepare('UPDATE products SET image_url=?,version=version+1,updated_at=? WHERE id=?').run(images[0].url, now, product.id);
    await addProductActivity(db, context.business.id, req.userId, 'product_images_added', product.id, { count: images.length });
    const rows = await db.prepare('SELECT id,upload_id AS uploadId,image_url AS imageUrl,alt_text AS altText,sort_order AS sortOrder,is_primary AS isPrimary FROM product_images WHERE product_id=? AND variant_id IS NULL ORDER BY sort_order').all(product.id);
    return res.json({ success: true, data: rows.map((item) => ({ ...item, isPrimary: Boolean(item.isPrimary) })) });
  } catch (error) { return sendProductError(res, error); }
};

export const removeProductImage = async (req, res, _next, db) => {
  try {
    const context = await getMerchantContext(db, req.userId);
    if (!context) return res.status(404).json({ success: false, code: 'BUSINESS_NOT_FOUND', error: 'Business profile not found.' });
    const product = await getOwnedProduct(db, context.business.id, req.params.id);
    if (!product || product.isArchived) return res.status(404).json({ success: false, code: 'PRODUCT_NOT_FOUND', error: 'Product not found.' });
    const image = await db.prepare('SELECT id,image_url AS imageUrl,is_primary AS isPrimary FROM product_images WHERE id=? AND product_id=? AND variant_id IS NULL').get(req.params.imageId, product.id);
    if (!image) return res.status(404).json({ success: false, code: 'IMAGE_NOT_FOUND', error: 'Product image not found.' });
    await db.prepare('DELETE FROM product_images WHERE id=? AND product_id=?').run(image.id, product.id);
    const replacement = await db.prepare('SELECT image_url AS imageUrl FROM product_images WHERE product_id=? AND variant_id IS NULL ORDER BY sort_order LIMIT 1').get(product.id);
    await db.prepare('UPDATE products SET image_url=?,version=version+1,updated_at=? WHERE id=?').run(replacement?.imageUrl || '', nowIso(), product.id);
    await addProductActivity(db, context.business.id, req.userId, 'product_image_removed', product.id, { image_id: image.id });
    return res.json({ success: true, message: 'Product image removed.' });
  } catch (error) { return sendProductError(res, error); }
};
