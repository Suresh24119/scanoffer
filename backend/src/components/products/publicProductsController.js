import { cleanText, makeProductError, newId, nowIso, sendProductError } from './productHelpers.js';
import { getCatalogueItems } from './cataloguesController.js';

async function resolvePublicCatalogue(db, publicId) {
  const catalogueIdExpression = db.isPostgres
    ? "(qc.content_json::jsonb ->> 'catalogue_id')"
    : "json_extract(qc.content_json,'$.catalogue_id')";
  return db.prepare(`
    SELECT q.id AS qrId,q.slug,q.status AS qrStatus,q.is_archived AS qrArchived,
      COALESCE(q.moderation_status,'active') AS qrModerationStatus,
      c.id AS catalogueId,c.business_id AS businessId,c.name AS catalogueName,c.description AS catalogueDescription,
      c.selection_mode AS selectionMode,c.settings_json AS settingsJson,c.status AS catalogueStatus,
      b.business_name AS businessName,b.category AS businessCategory,b.location AS businessLocation
    FROM qr_codes q JOIN qr_contents qc ON qc.qr_id=q.id
    JOIN catalogues c ON c.id=${catalogueIdExpression}
    JOIN business_profiles b ON b.id=c.business_id
    WHERE q.slug=? AND qc.content_type='product_list'
  `).get(publicId);
}

async function recordEvent(db, catalogue, productId, eventType, sourceSlug) {
  await db.prepare(`INSERT INTO product_analytics_events (id,business_id,catalogue_id,product_id,event_type,source_slug,created_at) VALUES (?,?,?,?,?,?,?)`)
    .run(newId(), catalogue.businessId, catalogue.catalogueId, productId, eventType, sourceSlug || '', nowIso());
}

function publicError(res, code, message, status = 404) {
  return res.status(status).json({ success: false, code, error: message });
}

export const listPublicProducts = async (req, res, _next, db) => {
  try {
    const catalogue = await resolvePublicCatalogue(db, req.params.publicId);
    if (!catalogue) return publicError(res, 'CATALOGUE_NOT_FOUND', 'This product catalogue is unavailable.');
    if (catalogue.qrArchived || catalogue.qrStatus !== 'active' || catalogue.qrModerationStatus !== 'active' || catalogue.catalogueStatus !== 'published') return publicError(res, 'CATALOGUE_UNAVAILABLE', 'This catalogue is not currently available.');
    const categoryId = cleanText(req.query?.category_id, 80);
    const search = cleanText(req.query?.search, 100).toLowerCase();
    let products = await getCatalogueItems(db, { ...catalogue, id: catalogue.catalogueId, businessId: catalogue.businessId, settingsJson: catalogue.settingsJson });
    if (categoryId) products = products.filter((product) => product.categoryId === categoryId);
    if (search) products = products.filter((product) => `${product.name} ${product.sku} ${product.description} ${product.category}`.toLowerCase().includes(search));
    const settings = JSON.parse(catalogue.settingsJson || '{}');
    if (settings.show_prices === false) products = products.map(({ mrp, sellingPrice, currency, ...item }) => item);
    await recordEvent(db, catalogue, null, 'catalogue_view', catalogue.slug);
    return res.json({ success: true, data: {
      catalogue: { id: catalogue.catalogueId, name: catalogue.catalogueName, description: catalogue.catalogueDescription, settings },
      business: { name: catalogue.businessName, category: catalogue.businessCategory, location: catalogue.businessLocation },
      products,
      categories: [...new Map(products.map((item) => [item.categoryId || item.category, { id: item.categoryId, name: item.category }])).values()],
      enquiry: { enabled: settings.enable_whatsapp_enquiry !== false, whatsapp_number: settings.whatsapp_number || '' },
    } });
  } catch (error) { return sendProductError(res, error); }
};

export const getPublicProduct = async (req, res, _next, db) => {
  try {
    const catalogue = await resolvePublicCatalogue(db, req.params.publicId);
    if (!catalogue || catalogue.qrArchived || catalogue.qrStatus !== 'active' || catalogue.qrModerationStatus !== 'active' || catalogue.catalogueStatus !== 'published') return publicError(res, 'CATALOGUE_UNAVAILABLE', 'This catalogue is not currently available.');
    const membership = catalogue.selectionMode === 'all_products'
      ? true
      : await db.prepare('SELECT id FROM catalogue_products WHERE catalogue_id=? AND product_id=?').get(catalogue.catalogueId, req.params.productId);
    if (!membership) return publicError(res, 'PRODUCT_NOT_FOUND', 'This product is not part of the published catalogue.');
    const row = await db.prepare(`
      SELECT p.id,p.name,p.sku,p.description,p.brand,p.mrp_minor AS mrpMinor,p.selling_price_minor AS sellingPriceMinor,
        p.currency,p.unit,p.track_inventory AS trackInventory,p.category_id AS categoryId,c.name AS category,p.status,p.is_archived AS isArchived,
        CASE WHEN EXISTS (SELECT 1 FROM inventory_balances i WHERE i.business_id=p.business_id AND i.product_id=p.id)
          THEN COALESCE((SELECT SUM(i.available_milli) FROM inventory_balances i WHERE i.business_id=p.business_id AND i.product_id=p.id),0)
          ELSE p.stock*1000 END AS availableMilli
      FROM products p LEFT JOIN product_categories c ON c.id=p.category_id
      WHERE p.id=? AND p.business_id=?
    `).get(req.params.productId, catalogue.businessId);
    if (!row || row.status !== 'published' || row.isArchived) return publicError(res, 'PRODUCT_NOT_FOUND', 'This product is not currently available.');
    const settings = JSON.parse(catalogue.settingsJson || '{}');
    if (settings.show_out_of_stock !== true && row.trackInventory && Number(row.availableMilli) <= 0) return publicError(res, 'PRODUCT_NOT_FOUND', 'This product is not currently available.');
    const [images, variants] = await Promise.all([
      db.prepare('SELECT image_url AS imageUrl,alt_text AS altText,sort_order AS sortOrder FROM product_images WHERE product_id=? AND variant_id IS NULL ORDER BY is_primary DESC,sort_order').all(row.id),
      db.prepare(`SELECT v.id,v.sku,v.attributes_json AS attributesJson,v.mrp_minor AS mrpMinor,v.selling_price_minor AS sellingPriceMinor,
        COALESCE((SELECT SUM(i.available_milli) FROM inventory_balances i WHERE i.variant_id=v.id),0) AS availableMilli,
        (SELECT pi.image_url FROM product_images pi WHERE pi.variant_id=v.id ORDER BY pi.is_primary DESC,pi.sort_order LIMIT 1) AS imageUrl
        FROM product_variants v WHERE v.product_id=? AND v.is_active=1 ORDER BY v.created_at`).all(row.id),
    ]);
    await recordEvent(db, catalogue, row.id, 'product_view', catalogue.slug);
    const visibleVariants = settings.show_out_of_stock === true
      ? variants
      : variants.filter((variant) => !row.trackInventory || Number(variant.availableMilli) > 0);
    const details = {
      id: row.id,name: row.name,sku: row.sku,description: row.description,brand: row.brand,
      category: row.category || 'General',unit: row.unit,
      availability: !row.trackInventory || Number(row.availableMilli) > 0 ? 'in_stock' : 'out_of_stock',
      images: images.map((image) => ({ url: image.imageUrl, alt: image.altText })),
      variants: visibleVariants.map((variant) => ({
        id: variant.id,sku: variant.sku,attributes: JSON.parse(variant.attributesJson || '{}'),
        availability: !row.trackInventory || Number(variant.availableMilli) > 0 ? 'in_stock' : 'out_of_stock',
        ...(settings.show_prices === false ? {} : { mrp: Number(variant.mrpMinor || 0) / 100, sellingPrice: Number(variant.sellingPriceMinor || 0) / 100, currency: row.currency || 'INR' }),
        imageUrl: variant.imageUrl || '',
      })),
    };
    if (settings.show_prices !== false) {
      details.mrp = Number(row.mrpMinor || 0) / 100;
      details.sellingPrice = Number(row.sellingPriceMinor || 0) / 100;
      details.currency = row.currency || 'INR';
    }
    return res.json({ success: true, data: { catalogue: { id: catalogue.catalogueId, name: catalogue.catalogueName }, business: { name: catalogue.businessName }, product: details, enquiry: { enabled: settings.enable_whatsapp_enquiry !== false, whatsapp_number: settings.whatsapp_number || '' } } });
  } catch (error) { return sendProductError(res, error); }
};

export const recordPublicProductEvent = async (req, res, _next, db) => {
  try {
    const catalogue = await resolvePublicCatalogue(db, req.params.publicId);
    if (!catalogue || catalogue.qrArchived || catalogue.qrStatus !== 'active' || catalogue.qrModerationStatus !== 'active' || catalogue.catalogueStatus !== 'published') return publicError(res, 'CATALOGUE_UNAVAILABLE', 'This catalogue is not currently available.');
    const type = cleanText(req.body?.event_type || req.body?.eventType, 30);
    if (!['enquiry','share'].includes(type)) return publicError(res, 'INVALID_EVENT', 'Only enquiry and share events can be recorded.', 400);
    const productId = cleanText(req.body?.product_id || req.body?.productId, 80) || null;
    if (productId) {
      const product = await db.prepare("SELECT id FROM products WHERE id=? AND business_id=? AND status='published' AND is_archived=0").get(productId, catalogue.businessId);
      const membership = catalogue.selectionMode === 'all_products' ? product : await db.prepare('SELECT id FROM catalogue_products WHERE catalogue_id=? AND product_id=?').get(catalogue.catalogueId, productId);
      if (!product || !membership) return publicError(res, 'PRODUCT_NOT_FOUND', 'Product not found.', 404);
    }
    await recordEvent(db, catalogue, productId, type, catalogue.slug);
    return res.status(201).json({ success: true, message: 'Product interaction recorded.' });
  } catch (error) { return sendProductError(res, error); }
};
