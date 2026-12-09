import {
  addProductActivity,
  cleanText,
  getInventoryMilli,
  getMerchantContext,
  makeProductError,
  milliToQuantity,
  minorToMoney,
  moneyToMinor,
  newId,
  nowIso,
  sendProductError,
  validateUploads,
  withImmediateTransaction,
} from './productHelpers.js';
import { lockBusinessNamespace } from '../../utils/databaseLocks.js';

const PRODUCT_SELECT = `
  SELECT p.id, p.business_id AS businessId, p.name, p.sku, p.barcode,
         p.description, p.brand, p.price, p.sale_price AS salePrice,
         p.mrp_minor AS mrpMinor, p.selling_price_minor AS sellingPriceMinor,
         p.cost_price_minor AS costPriceMinor, p.currency, p.unit, p.tax_rate AS taxRate,
         p.category_id AS categoryId, COALESCE(c.name, p.category, 'General') AS category,
         p.track_inventory AS trackInventory, p.low_stock_threshold_milli AS lowStockThresholdMilli,
         p.has_variants AS hasVariants, p.is_featured AS isFeatured, p.status, p.version,
         p.is_archived AS isArchived, p.created_at AS createdAt,
         CASE WHEN EXISTS (
           SELECT 1 FROM inventory_balances ib WHERE ib.business_id = p.business_id AND ib.product_id = p.id
         ) THEN COALESCE((
           SELECT SUM(ib.available_milli) FROM inventory_balances ib
           WHERE ib.business_id = p.business_id AND ib.product_id = p.id
         ), 0) ELSE p.stock * 1000 END AS availableMilli,
         COALESCE((
           SELECT pi.image_url FROM product_images pi
           WHERE pi.product_id = p.id AND pi.variant_id IS NULL
           ORDER BY pi.is_primary DESC, pi.sort_order ASC, pi.created_at ASC LIMIT 1
         ), p.image_url, '') AS imageUrl
  FROM products p
  LEFT JOIN product_categories c ON c.id = p.category_id AND c.business_id = p.business_id
`;

function presentProduct(row, { includePrivate = true } = {}) {
  if (!row) return null;
  const sellingMinor = Number(row.sellingPriceMinor || Math.round(Number(row.salePrice || row.price || 0) * 100));
  const mrpMinor = Number(row.mrpMinor || Math.round(Number(row.price || 0) * 100));
  const stock = milliToQuantity(row.availableMilli);
  const trackInventory = Boolean(row.trackInventory);
  const result = {
    id: row.id,
    businessId: row.businessId,
    name: row.name,
    sku: row.sku,
    barcode: row.barcode,
    description: row.description,
    brand: row.brand,
    categoryId: row.categoryId,
    category: row.category,
    mrp: minorToMoney(mrpMinor),
    sellingPrice: minorToMoney(sellingMinor),
    price: minorToMoney(mrpMinor),
    salePrice: minorToMoney(sellingMinor),
    currency: row.currency || 'INR',
    unit: row.unit || 'piece',
    taxRate: Number(row.taxRate || 0),
    stock: trackInventory ? stock : null,
    availability: !trackInventory || stock > 0 ? 'in_stock' : 'out_of_stock',
    lowStockThreshold: milliToQuantity(row.lowStockThresholdMilli),
    trackInventory,
    hasVariants: Boolean(row.hasVariants),
    isFeatured: Boolean(row.isFeatured),
    status: row.isArchived ? 'archived' : row.status,
    isAvailable: row.status === 'published' && (!trackInventory || stock > 0) && !row.isArchived,
    imageUrl: row.imageUrl || '',
    version: Number(row.version || 1),
    createdAt: row.createdAt,
  };
  if (includePrivate) result.costPrice = minorToMoney(row.costPriceMinor);
  return result;
}

async function getProductRow(db, businessId, productId) {
  return db.prepare(`${PRODUCT_SELECT} WHERE p.id = ? AND p.business_id = ?`).get(productId, businessId);
}

async function findCategory(db, businessId, categoryId, fallbackName = 'General', categoryLimit = Number.MAX_SAFE_INTEGER) {
  if (categoryId) {
    const row = await db.prepare(`
      SELECT id, name FROM product_categories
      WHERE id = ? AND business_id = ? AND is_archived = 0 AND is_active = 1
    `).get(categoryId, businessId);
    if (!row) throw makeProductError(400, 'CATEGORY_NOT_FOUND', 'Choose an active category for this business.');
    return row;
  }
  const name = cleanText(fallbackName, 150) || 'General';
  let row = await db.prepare('SELECT id, name FROM product_categories WHERE business_id = ? AND LOWER(name) = LOWER(?) AND is_archived = 0')
    .get(businessId, name);
  if (!row) {
    await withImmediateTransaction(db, async () => {
      await lockBusinessNamespace(db, businessId, 'category-names');
      row = await db.prepare('SELECT id, name FROM product_categories WHERE business_id = ? AND LOWER(name) = LOWER(?) AND is_archived = 0')
        .get(businessId, name);
      if (row) return;
      const archived = await db.prepare('SELECT id FROM product_categories WHERE business_id = ? AND LOWER(name) = LOWER(?) AND is_archived = 1')
        .get(businessId, name);
      if (archived) throw makeProductError(409, 'CATEGORY_ARCHIVED', 'A matching archived category exists. Restore it before creating another.');
      const categoryCount = await db.prepare('SELECT COUNT(*) AS total FROM product_categories WHERE business_id=? AND is_archived=0').get(businessId);
      if (Number(categoryCount?.total || 0) >= categoryLimit) throw makeProductError(403, 'CATEGORY_LIMIT_REACHED', 'Your plan has reached its product category limit.', { show_upgrade_modal: true });
      const id = newId();
      const now = nowIso();
      await db.prepare(`INSERT INTO product_categories (id, business_id, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?)`)
        .run(id, businessId, name, now, now);
      row = { id, name };
    });
  }
  return row;
}

export const listProducts = async (req, res, _next, db) => {
  try {
    const context = await getMerchantContext(db, req.userId);
    if (!context) return res.status(404).json({ success: false, code: 'BUSINESS_NOT_FOUND', error: 'Business profile not found.' });

    const page = Math.max(1, Math.trunc(Number(req.query?.page) || 1));
    const limit = Math.min(100, Math.max(1, Math.trunc(Number(req.query?.limit) || 20)));
    const search = cleanText(req.query?.search, 120);
    const status = cleanText(req.query?.status, 20);
    const categoryId = cleanText(req.query?.category_id, 80);
    const stockFilter = cleanText(req.query?.stock, 20);
    const conditions = ['p.business_id = ?'];
    const values = [context.business.id];
    if (status === 'archived') conditions.push('p.is_archived = 1');
    else {
      conditions.push('p.is_archived = 0');
      if (['draft', 'published', 'hidden'].includes(status)) { conditions.push('p.status = ?'); values.push(status); }
    }
    if (categoryId) { conditions.push('p.category_id = ?'); values.push(categoryId); }
    if (search) {
      const like = `%${search.replace(/[\\%_]/g, '\\$&')}%`;
      conditions.push('(p.name LIKE ? ESCAPE \'\\\' OR p.sku LIKE ? ESCAPE \'\\\' OR p.barcode LIKE ? ESCAPE \'\\\' OR p.description LIKE ? ESCAPE \'\\\')');
      values.push(like, like, like, like);
    }
    const stockExpression = `CASE WHEN EXISTS (SELECT 1 FROM inventory_balances ib WHERE ib.business_id = p.business_id AND ib.product_id = p.id) THEN COALESCE((SELECT SUM(ib.available_milli) FROM inventory_balances ib WHERE ib.business_id = p.business_id AND ib.product_id = p.id),0) ELSE p.stock * 1000 END`;
    if (stockFilter === 'out_of_stock') conditions.push(`p.track_inventory = 1 AND ${stockExpression} <= 0`);
    if (stockFilter === 'low_stock') conditions.push(`p.track_inventory = 1 AND ${stockExpression} > 0 AND ${stockExpression} <= p.low_stock_threshold_milli`);
    if (stockFilter === 'in_stock') conditions.push(`(p.track_inventory = 0 OR ${stockExpression} > p.low_stock_threshold_milli)`);
    const where = conditions.join(' AND ');
    const totalRow = await db.prepare(`SELECT COUNT(*) AS total FROM products p WHERE ${where}`).get(...values);
    const rows = await db.prepare(`${PRODUCT_SELECT} WHERE ${where} ORDER BY p.is_featured DESC, p.updated_at DESC, p.created_at DESC LIMIT ? OFFSET ?`)
      .all(...values, limit, (page - 1) * limit);
    const products = rows.map((row) => presentProduct(row));
    return res.json({ success: true, data: products, products, pagination: { page, limit, total: Number(totalRow?.total || 0) } });
  } catch (error) {
    return sendProductError(res, error);
  }
};

export const productDashboard = async (req, res, _next, db) => {
  try {
    const context = await getMerchantContext(db, req.userId);
    if (!context) return res.status(404).json({ success: false, code: 'BUSINESS_NOT_FOUND', error: 'Business profile not found.' });
    const summary = await db.prepare(`
      SELECT COUNT(*) AS totalProducts,
        SUM(CASE WHEN p.status = 'published' AND p.is_archived = 0 THEN 1 ELSE 0 END) AS activeProducts,
        SUM(CASE WHEN p.status = 'hidden' AND p.is_archived = 0 THEN 1 ELSE 0 END) AS hiddenProducts,
        SUM(CASE WHEN p.is_archived = 1 THEN 1 ELSE 0 END) AS archivedProducts,
        SUM(CASE WHEN p.track_inventory = 1 AND
          CASE WHEN EXISTS (SELECT 1 FROM inventory_balances ib WHERE ib.business_id = p.business_id AND ib.product_id = p.id)
            THEN COALESCE((SELECT SUM(ib.available_milli) FROM inventory_balances ib WHERE ib.business_id = p.business_id AND ib.product_id = p.id),0)
            ELSE p.stock * 1000 END = 0 AND p.is_archived = 0 THEN 1 ELSE 0 END) AS outOfStock,
        SUM(CASE WHEN p.track_inventory = 1 AND
          CASE WHEN EXISTS (SELECT 1 FROM inventory_balances ib WHERE ib.business_id = p.business_id AND ib.product_id = p.id)
            THEN COALESCE((SELECT SUM(ib.available_milli) FROM inventory_balances ib WHERE ib.business_id = p.business_id AND ib.product_id = p.id),0)
            ELSE p.stock * 1000 END > 0 AND
          CASE WHEN EXISTS (SELECT 1 FROM inventory_balances ib WHERE ib.business_id = p.business_id AND ib.product_id = p.id)
            THEN COALESCE((SELECT SUM(ib.available_milli) FROM inventory_balances ib WHERE ib.business_id = p.business_id AND ib.product_id = p.id),0)
            ELSE p.stock * 1000 END <= p.low_stock_threshold_milli AND p.is_archived = 0 THEN 1 ELSE 0 END) AS lowStock
      FROM products p WHERE p.business_id = ?
    `).get(context.business.id);
    const catalogues = await db.prepare("SELECT COUNT(*) AS total FROM catalogues WHERE business_id = ? AND status <> 'archived'").get(context.business.id);
    const categoryCount = await db.prepare('SELECT COUNT(*) AS total FROM product_categories WHERE business_id = ? AND is_archived = 0').get(context.business.id);
    return res.json({
      success: true,
      data: {
        total_products: Number(summary?.totalProducts || 0),
        active_products: Number(summary?.activeProducts || 0),
        hidden_products: Number(summary?.hiddenProducts || 0),
        archived_products: Number(summary?.archivedProducts || 0),
        low_stock_products: Number(summary?.lowStock || 0),
        out_of_stock_products: Number(summary?.outOfStock || 0),
        total_categories: Number(categoryCount?.total || 0),
        total_catalogues: Number(catalogues?.total || 0),
        limits: {
          products: context.plan.productLimit,
          categories: context.plan.productCategoryLimit,
          catalogues: context.plan.productCatalogueLimit,
          images_per_product: context.plan.productImagesPerItem,
          variants_per_product: context.plan.productVariantsPerItem,
          can_bulk_import: context.plan.canBulkImportProducts,
          can_export: context.plan.canExportProducts,
        },
      },
    });
  } catch (error) { return sendProductError(res, error); }
};

export const getProduct = async (req, res, _next, db) => {
  try {
    const context = await getMerchantContext(db, req.userId);
    if (!context) return res.status(404).json({ success: false, code: 'BUSINESS_NOT_FOUND', error: 'Business profile not found.' });
    const row = await getProductRow(db, context.business.id, req.params.id);
    if (!row) return res.status(404).json({ success: false, code: 'PRODUCT_NOT_FOUND', error: 'Product not found.' });
    const [images, variants, activity] = await Promise.all([
      db.prepare('SELECT id, variant_id AS variantId, upload_id AS uploadId, image_url AS imageUrl, alt_text AS altText, sort_order AS sortOrder, is_primary AS isPrimary FROM product_images WHERE product_id = ? ORDER BY sort_order, created_at').all(row.id),
      db.prepare(`SELECT v.id, v.sku, v.attributes_json AS attributesJson, v.mrp_minor AS mrpMinor, v.selling_price_minor AS sellingPriceMinor, v.cost_price_minor AS costPriceMinor, v.version, v.is_active AS isActive FROM product_variants v WHERE v.product_id = ? ORDER BY v.created_at`).all(row.id),
      db.prepare('SELECT action, metadata_json AS metadataJson, created_at AS createdAt FROM product_activity_logs WHERE product_id = ? ORDER BY created_at DESC LIMIT 20').all(row.id),
    ]);
    const shapedVariants = await Promise.all(variants.map(async (variant) => ({
      id: variant.id,
      sku: variant.sku,
      attributes: JSON.parse(variant.attributesJson || '{}'),
      mrp: minorToMoney(variant.mrpMinor),
      sellingPrice: minorToMoney(variant.sellingPriceMinor),
      costPrice: minorToMoney(variant.costPriceMinor),
      stock: milliToQuantity(await getInventoryMilli(db, context.business.id, row.id, variant.id)),
      version: Number(variant.version || 1),
      isActive: Boolean(variant.isActive),
    })));
    return res.json({ success: true, data: { ...presentProduct(row), images: images.map((image) => ({ ...image, isPrimary: Boolean(image.isPrimary) })), variants: shapedVariants, activity: activity.map((item) => ({ action: item.action, metadata: JSON.parse(item.metadataJson || '{}'), createdAt: item.createdAt })) } });
  } catch (error) { return sendProductError(res, error); }
};

export const createProduct = async (req, res, _next, db) => {
  try {
    const context = await getMerchantContext(db, req.userId);
    if (!context) return res.status(404).json({ success: false, code: 'BUSINESS_NOT_FOUND', error: 'Business profile not found.' });
    const body = req.body || {};
    const name = cleanText(body.name, 200);
    const sku = cleanText(body.sku, 100).toUpperCase();
    const unit = cleanText(body.unit, 30).toLowerCase() || 'piece';
    const mrpMinor = moneyToMinor(body.mrp ?? body.price, { optional: true });
    const sellingPriceMinor = moneyToMinor(body.selling_price ?? body.sellingPrice ?? body.salePrice ?? body.price);
    const costPriceMinor = moneyToMinor(body.cost_price ?? body.costPrice, { optional: true });
    const taxRate = Number(body.tax_rate ?? body.taxRate ?? 0);
    const trackInventory = body.track_inventory ?? body.trackInventory ?? true;
    const openingStock = quantityToMilli(body.opening_stock ?? body.stock ?? 0, unit);
    const lowStockThreshold = quantityToMilli(body.low_stock_threshold ?? body.lowStockThreshold ?? 5, unit);
    const status = ['draft', 'published', 'hidden'].includes(body.status) ? body.status : 'draft';
    if (!name || !sku) throw makeProductError(400, 'CONTENT_INVALID', 'Product name and unique SKU are required.');
    if (!Number.isSafeInteger(sellingPriceMinor) || sellingPriceMinor < 0 || (mrpMinor !== null && (!Number.isSafeInteger(mrpMinor) || mrpMinor < sellingPriceMinor)) || (costPriceMinor !== null && (!Number.isSafeInteger(costPriceMinor) || costPriceMinor < 0))) {
      throw makeProductError(400, 'INVALID_PRICE', 'Enter non-negative prices with no more than two decimal places; MRP must be at least the selling price.');
    }
    if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 100) throw makeProductError(400, 'INVALID_TAX_RATE', 'Tax rate must be between 0 and 100.');
    if (!Number.isSafeInteger(openingStock) || openingStock < 0 || !Number.isSafeInteger(lowStockThreshold) || lowStockThreshold < 0) throw makeProductError(400, 'INVALID_QUANTITY', 'Enter a valid non-negative quantity.');
    if (!trackInventory && openingStock !== 0) throw makeProductError(400, 'INVALID_QUANTITY', 'Opening stock must be zero when stock tracking is disabled.');

    const idempotencyKey = cleanText(req.get?.('Idempotency-Key') || body.idempotency_key, 150);
    if (idempotencyKey) {
      const duplicate = await db.prepare('SELECT id FROM products WHERE business_id = ? AND idempotency_key = ?').get(context.business.id, idempotencyKey);
      if (duplicate) {
        const existing = await getProductRow(db, context.business.id, duplicate.id);
        return res.status(200).json({ success: true, data: presentProduct(existing), idempotent_replay: true });
      }
    }
    const existingCount = await db.prepare('SELECT COUNT(*) AS total FROM products WHERE business_id = ? AND is_archived = 0').get(context.business.id);
    if (Number(existingCount?.total || 0) >= context.plan.productLimit) throw makeProductError(403, 'PRODUCT_LIMIT_REACHED', `Your ${context.plan.name} plan allows ${context.plan.productLimit} products.`, { show_upgrade_modal: true });
    const category = await findCategory(db, context.business.id, cleanText(body.category_id || body.categoryId, 80), body.category || 'General', context.plan.productCategoryLimit);
    const uploadIds = Array.isArray(body.image_file_ids) ? body.image_file_ids : Array.isArray(body.imageFileIds) ? body.imageFileIds : [];
    if (uploadIds.length > context.plan.productImagesPerItem) throw makeProductError(403, 'IMAGE_LIMIT_REACHED', `Your plan allows up to ${context.plan.productImagesPerItem} images per product.`, { show_upgrade_modal: true });
    const uploads = await validateUploads(db, req.userId, context.business.id, uploadIds);
    const now = nowIso();
    const id = newId();
    const barcode = cleanText(body.barcode, 100);
    const description = cleanText(body.description, 4000);
    const brand = cleanText(body.brand, 150);
    const imageUrl = uploads[0]?.url || '';

    await withImmediateTransaction(db, async () => {
      await lockBusinessNamespace(db, context.business.id, 'catalogue-identifiers');
      const latestCount = await db.prepare('SELECT COUNT(*) AS total FROM products WHERE business_id=? AND is_archived=0').get(context.business.id);
      if (Number(latestCount?.total || 0) >= context.plan.productLimit) throw makeProductError(403, 'PRODUCT_LIMIT_REACHED', `Your ${context.plan.name} plan allows ${context.plan.productLimit} products.`, { show_upgrade_modal: true });
      const duplicateSku = await db.prepare(`
        SELECT id FROM products WHERE business_id = ? AND LOWER(sku) = LOWER(?) AND is_archived = 0
        UNION ALL SELECT v.id FROM product_variants v JOIN products p ON p.id = v.product_id
          WHERE p.business_id = ? AND p.is_archived = 0 AND v.is_active = 1 AND LOWER(v.sku) = LOWER(?)
        LIMIT 1
      `).get(context.business.id, sku, context.business.id, sku);
      if (duplicateSku) {
        throw makeProductError(409, 'DUPLICATE_SKU', 'A product with this SKU already exists.');
      }
      if (barcode && await db.prepare('SELECT id FROM products WHERE business_id = ? AND LOWER(barcode) = LOWER(?) AND is_archived = 0').get(context.business.id, barcode)) {
        throw makeProductError(409, 'DUPLICATE_BARCODE', 'A product with this barcode already exists.');
      }
      await db.prepare(`
        INSERT INTO products (
          id,business_id,name,sku,barcode,description,brand,price,sale_price,category,category_id,
          stock,image_url,is_available,mrp_minor,selling_price_minor,cost_price_minor,currency,unit,tax_rate,
          track_inventory,low_stock_threshold_milli,is_featured,has_variants,status,version,is_archived,idempotency_key,created_at,updated_at
        ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0,?,?,?)
      `).run(
        id, context.business.id, name, sku, barcode, description, brand,
        minorToMoney(mrpMinor ?? sellingPriceMinor), minorToMoney(sellingPriceMinor), category.name, category.id,
        Math.trunc(openingStock / 1000), imageUrl, status === 'published' ? 1 : 0,
        mrpMinor ?? sellingPriceMinor, sellingPriceMinor, costPriceMinor || 0,
        cleanText(body.currency, 3).toUpperCase() || 'INR', unit, taxRate,
        trackInventory ? 1 : 0, lowStockThreshold, body.is_featured || body.isFeatured ? 1 : 0,
        body.has_variants || body.hasVariants ? 1 : 0, status, 1, idempotencyKey, now, now,
      );
      if (trackInventory) {
        const inventoryId = newId();
        await db.prepare('INSERT INTO inventory_balances (id,business_id,product_id,available_milli,updated_at) VALUES (?,?,?,?,?)')
          .run(inventoryId, context.business.id, id, openingStock, now);
        if (openingStock > 0) {
          await db.prepare(`INSERT INTO inventory_movements (id,inventory_id,movement_type,quantity_change_milli,previous_quantity_milli,new_quantity_milli,reason,reference_number,idempotency_key,performed_by,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
            .run(newId(), inventoryId, 'opening_stock', openingStock, 0, openingStock, 'Opening stock', '', `opening:${id}`, req.userId, now);
        }
      }
      for (let index = 0; index < uploads.length; index += 1) {
        const upload = uploads[index];
        await db.prepare(`INSERT INTO product_images (id,product_id,upload_id,image_url,alt_text,sort_order,is_primary,created_at) VALUES (?,?,?,?,?,?,?,?)`)
          .run(newId(), id, upload.id, upload.url, name, index, index === 0 ? 1 : 0, now);
      }
      await addProductActivity(db, context.business.id, req.userId, 'product_created', id, { sku, status });
    });

    const row = await getProductRow(db, context.business.id, id);
    return res.status(201).json({ success: true, message: 'Product created successfully.', data: presentProduct(row) });
  } catch (error) {
    if (String(error?.message || '').includes('idx_products_business_sku')) return res.status(409).json({ success: false, code: 'DUPLICATE_SKU', error: 'A product with this SKU already exists.' });
    return sendProductError(res, error);
  }
};

export const updateProduct = async (req, res, _next, db) => {
  try {
    const context = await getMerchantContext(db, req.userId);
    if (!context) return res.status(404).json({ success: false, code: 'BUSINESS_NOT_FOUND', error: 'Business profile not found.' });
    const current = await getProductRow(db, context.business.id, req.params.id);
    if (!current || current.isArchived) return res.status(404).json({ success: false, code: 'PRODUCT_NOT_FOUND', error: 'Product not found.' });
    const body = req.body || {};
    const expectedVersion = Number(body.expected_version ?? body.expectedVersion);
    if (!Number.isInteger(expectedVersion) || expectedVersion !== Number(current.version)) {
      return res.status(409).json({ success: false, code: 'PRODUCT_VERSION_CONFLICT', error: 'This product changed on another device. Refresh before saving.', data: { expected_version: expectedVersion || null, current_version: Number(current.version) } });
    }
    const name = body.name === undefined ? current.name : cleanText(body.name, 200);
    const sku = body.sku === undefined ? current.sku : cleanText(body.sku, 100).toUpperCase();
    if (!name || !sku) throw makeProductError(400, 'CONTENT_INVALID', 'Product name and SKU are required.');
    const sellingMinor = body.selling_price === undefined && body.sellingPrice === undefined ? Number(current.sellingPriceMinor) : moneyToMinor(body.selling_price ?? body.sellingPrice);
    const mrpMinor = body.mrp === undefined ? Number(current.mrpMinor) : moneyToMinor(body.mrp, { optional: true });
    const costMinor = body.cost_price === undefined && body.costPrice === undefined ? Number(current.costPriceMinor) : moneyToMinor(body.cost_price ?? body.costPrice, { optional: true });
    if (!Number.isSafeInteger(sellingMinor) || sellingMinor < 0 || (mrpMinor !== null && (!Number.isSafeInteger(mrpMinor) || mrpMinor < sellingMinor)) || (costMinor !== null && (!Number.isSafeInteger(costMinor) || costMinor < 0))) {
      throw makeProductError(400, 'INVALID_PRICE', 'Enter valid prices and keep MRP at or above the selling price.');
    }
    let category = { id: current.categoryId, name: current.category };
    if (body.category_id !== undefined || body.categoryId !== undefined || body.category !== undefined) {
      category = await findCategory(db, context.business.id, cleanText(body.category_id || body.categoryId, 80), body.category || 'General', context.plan.productCategoryLimit);
    }
    const status = body.status === undefined ? current.status : body.status;
    if (!['draft', 'published', 'hidden'].includes(status)) throw makeProductError(400, 'INVALID_STATUS', 'Choose draft, published, or hidden status.');
    const taxRate = body.tax_rate === undefined && body.taxRate === undefined ? Number(current.taxRate || 0) : Number(body.tax_rate ?? body.taxRate);
    if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 100) throw makeProductError(400, 'INVALID_TAX_RATE', 'Tax rate must be between 0 and 100.');
    const uploadIds = body.image_file_ids ?? body.imageFileIds;
    let uploads = null;
    if (uploadIds !== undefined) {
      if (!Array.isArray(uploadIds) || uploadIds.length > context.plan.productImagesPerItem) throw makeProductError(403, 'IMAGE_LIMIT_REACHED', `Your plan allows up to ${context.plan.productImagesPerItem} images per product.`, { show_upgrade_modal: true });
      uploads = await validateUploads(db, req.userId, context.business.id, uploadIds);
    }
    const barcode = body.barcode === undefined ? current.barcode : cleanText(body.barcode, 100);
    const description = body.description === undefined ? current.description : cleanText(body.description, 4000);
    const brand = body.brand === undefined ? current.brand : cleanText(body.brand, 150);
    const isFeatured = body.is_featured === undefined && body.isFeatured === undefined ? Boolean(current.isFeatured) : Boolean(body.is_featured ?? body.isFeatured);
    const now = nowIso();

    await withImmediateTransaction(db, async () => {
      await lockBusinessNamespace(db, context.business.id, 'catalogue-identifiers');
      const latest = await db.prepare('SELECT version FROM products WHERE id = ? AND business_id = ?').get(current.id, context.business.id);
      if (Number(latest?.version) !== expectedVersion) throw makeProductError(409, 'PRODUCT_VERSION_CONFLICT', 'This product changed on another device. Refresh before saving.');
      if (sku !== current.sku) {
        const duplicateSku = await db.prepare(`
          SELECT id FROM products WHERE business_id = ? AND LOWER(sku) = LOWER(?) AND id <> ? AND is_archived = 0
          UNION ALL SELECT v.id FROM product_variants v JOIN products p ON p.id = v.product_id
            WHERE p.business_id = ? AND p.is_archived = 0 AND v.is_active = 1 AND LOWER(v.sku) = LOWER(?)
          LIMIT 1
        `).get(context.business.id, sku, current.id, context.business.id, sku);
        if (duplicateSku) throw makeProductError(409, 'DUPLICATE_SKU', 'A product or variant with this SKU already exists.');
      }
      if (barcode && await db.prepare('SELECT id FROM products WHERE business_id = ? AND LOWER(barcode) = LOWER(?) AND id <> ? AND is_archived = 0').get(context.business.id, barcode, current.id)) {
        throw makeProductError(409, 'DUPLICATE_BARCODE', 'A product with this barcode already exists.');
      }
      await db.prepare(`
        UPDATE products SET name=?,sku=?,barcode=?,description=?,brand=?,price=?,sale_price=?,mrp_minor=?,selling_price_minor=?,cost_price_minor=?,category=?,category_id=?,currency=?,unit=?,tax_rate=?,is_featured=?,status=?,is_available=?,version=version+1,updated_at=?
        WHERE id=? AND business_id=? AND version=?
      `).run(
        name, sku, barcode, description, brand,
        minorToMoney(mrpMinor ?? sellingMinor), minorToMoney(sellingMinor), mrpMinor ?? sellingMinor, sellingMinor, costMinor || 0,
        category.name, category.id, cleanText(body.currency, 3).toUpperCase() || current.currency,
        cleanText(body.unit, 30).toLowerCase() || current.unit, taxRate, isFeatured ? 1 : 0,
        status, status === 'published' ? 1 : 0, now, current.id, context.business.id, expectedVersion,
      );
      if (sellingMinor !== Number(current.sellingPriceMinor) || mrpMinor !== Number(current.mrpMinor)) {
        await db.prepare(`INSERT INTO product_price_history (id,product_id,user_id,previous_mrp_minor,previous_selling_price_minor,new_mrp_minor,new_selling_price_minor,created_at) VALUES (?,?,?,?,?,?,?,?)`)
          .run(newId(), current.id, req.userId, current.mrpMinor, current.sellingPriceMinor, mrpMinor, sellingMinor, now);
      }
      if (uploads) {
        await db.prepare('DELETE FROM product_images WHERE product_id = ? AND variant_id IS NULL').run(current.id);
        for (let index = 0; index < uploads.length; index += 1) {
          const upload = uploads[index];
          await db.prepare(`INSERT INTO product_images (id,product_id,upload_id,image_url,alt_text,sort_order,is_primary,created_at) VALUES (?,?,?,?,?,?,?,?)`)
            .run(newId(), current.id, upload.id, upload.url, name, index, index === 0 ? 1 : 0, now);
        }
        await db.prepare('UPDATE products SET image_url = ? WHERE id = ?').run(uploads[0]?.url || '', current.id);
      }
      await addProductActivity(db, context.business.id, req.userId, 'product_updated', current.id, { version: expectedVersion + 1 });
    });
    return res.json({ success: true, message: 'Product updated successfully.', data: presentProduct(await getProductRow(db, context.business.id, current.id)) });
  } catch (error) { return sendProductError(res, error); }
};

export const updateProductPrice = async (req, res, _next, db) => {
  try {
    const currentBody = req.body || {};
    req.body = { ...currentBody, selling_price: currentBody.selling_price ?? currentBody.sellingPrice, expected_version: currentBody.expected_version ?? currentBody.expectedVersion };
    return updateProduct(req, res, _next, db);
  } catch (error) { return sendProductError(res, error); }
};

export const updateProductStatus = async (req, res, _next, db) => {
  const body = req.body || {};
  req.body = { status: body.status, expected_version: body.expected_version ?? body.expectedVersion };
  return updateProduct(req, res, _next, db);
};

export const archiveProduct = async (req, res, _next, db) => {
  try {
    const context = await getMerchantContext(db, req.userId);
    if (!context) return res.status(404).json({ success: false, code: 'BUSINESS_NOT_FOUND', error: 'Business profile not found.' });
    const result = await db.prepare(`UPDATE products SET is_archived=1, archived_at=?, status='archived', is_available=0, version=version+1, updated_at=? WHERE id=? AND business_id=? AND is_archived=0`)
      .run(nowIso(), nowIso(), req.params.id, context.business.id);
    if (!result.changes) return res.status(404).json({ success: false, code: 'PRODUCT_NOT_FOUND', error: 'Product not found.' });
    await addProductActivity(db, context.business.id, req.userId, 'product_archived', req.params.id);
    return res.json({ success: true, message: 'Product archived. Its inventory history is preserved.' });
  } catch (error) { return sendProductError(res, error); }
};

export const restoreProduct = async (req, res, _next, db) => {
  try {
    const context = await getMerchantContext(db, req.userId);
    if (!context) return res.status(404).json({ success: false, code: 'BUSINESS_NOT_FOUND', error: 'Business profile not found.' });
    await withImmediateTransaction(db, async () => {
      await lockBusinessNamespace(db, context.business.id, 'catalogue-identifiers');
      const archivedProduct = await db.prepare(`
        SELECT id, sku, barcode FROM products
        WHERE id = ? AND business_id = ? AND is_archived = 1 ${db.isPostgres ? 'FOR UPDATE' : ''}
      `).get(req.params.id, context.business.id);
      if (!archivedProduct) throw makeProductError(404, 'PRODUCT_NOT_FOUND', 'Archived product not found.');
      const activeCount = await db.prepare('SELECT COUNT(*) AS total FROM products WHERE business_id=? AND is_archived=0').get(context.business.id);
      if (Number(activeCount?.total || 0) >= context.plan.productLimit) {
        throw makeProductError(403, 'PRODUCT_LIMIT_REACHED', `Your ${context.plan.name} plan allows ${context.plan.productLimit} products.`, { show_upgrade_modal: true });
      }
      const duplicateSku = await db.prepare(`
        SELECT id FROM products WHERE business_id=? AND LOWER(sku)=LOWER(?) AND is_archived=0
        UNION ALL SELECT v.id FROM product_variants v JOIN products p ON p.id=v.product_id
          WHERE p.business_id=? AND p.is_archived=0 AND v.is_active=1 AND LOWER(v.sku)=LOWER(?)
        LIMIT 1
      `).get(context.business.id, archivedProduct.sku, context.business.id, archivedProduct.sku);
      if (duplicateSku) throw makeProductError(409, 'DUPLICATE_SKU', 'A product or variant with this SKU already exists.');
      if (archivedProduct.barcode) {
        const duplicateBarcode = await db.prepare('SELECT id FROM products WHERE business_id=? AND LOWER(barcode)=LOWER(?) AND is_archived=0').get(context.business.id, archivedProduct.barcode);
        if (duplicateBarcode) throw makeProductError(409, 'DUPLICATE_BARCODE', 'A product with this barcode already exists.');
      }
      await db.prepare(`UPDATE products SET is_archived=0, archived_at='', status='draft', is_available=0, version=version+1, updated_at=? WHERE id=? AND business_id=? AND is_archived=1`)
        .run(nowIso(), archivedProduct.id, context.business.id);
      await addProductActivity(db, context.business.id, req.userId, 'product_restored', archivedProduct.id);
    });
    const row = await getProductRow(db, context.business.id, req.params.id);
    return res.json({ success: true, data: presentProduct(row) });
  } catch (error) { return sendProductError(res, error); }
};

// Backwards-compatible export name for the original products screen.
export const deleteProduct = archiveProduct;
