import { randomUUID } from 'node:crypto';
import { getPublicQrUrl } from '../../utils/publicQrUrl.js';
import { checkQrEligibility } from '../../service/subscription/index.js';
import {
  addProductActivity,
  cleanText,
  getMerchantContext,
  makeProductError,
  newId,
  nowIso,
  parseJson,
  sendProductError,
  withImmediateTransaction,
} from './productHelpers.js';

function catalogueShape(row, items = []) {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    selectionMode: row.selectionMode,
    settings: parseJson(row.settingsJson, {}),
    status: row.status,
    qrCodeId: row.qrCodeId || null,
    permanentUrl: row.qrSlug ? getPublicQrUrl(row.qrSlug) : null,
    version: Number(row.version || 1),
    productCount: Number(row.productCount || items.length || 0),
    products: items,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

const CATALOGUE_SELECT = `
  SELECT c.id,c.name,c.slug,c.description,c.selection_mode AS selectionMode,
    c.settings_json AS settingsJson,c.status,c.qr_code_id AS qrCodeId,c.version,
    c.created_at AS createdAt,c.updated_at AS updatedAt,q.slug AS qrSlug,
    CASE WHEN c.selection_mode='all_products' THEN
      (SELECT COUNT(*) FROM products p WHERE p.business_id=c.business_id AND p.status='published' AND p.is_archived=0)
    ELSE (SELECT COUNT(*) FROM catalogue_products cp JOIN products p ON p.id=cp.product_id WHERE cp.catalogue_id=c.id AND p.status='published' AND p.is_archived=0)
    END AS productCount
  FROM catalogues c LEFT JOIN qr_codes q ON q.id=c.qr_code_id
`;

async function validateCatalogueProductIds(db, businessId, productIds) {
  const ids = [...new Set((Array.isArray(productIds) ? productIds : []).map((id) => cleanText(id, 80)).filter(Boolean))];
  if (ids.length === 0) return [];
  const placeholders = ids.map(() => '?').join(',');
  const rows = await db.prepare(`SELECT id FROM products WHERE business_id=? AND is_archived=0 AND id IN (${placeholders})`).all(businessId, ...ids);
  if (rows.length !== ids.length) throw makeProductError(400, 'PRODUCT_NOT_FOUND', 'One or more selected products are not available in this business.');
  return ids;
}

async function getCatalogueRow(db, businessId, id) {
  return db.prepare(`${CATALOGUE_SELECT} WHERE c.id=? AND c.business_id=?`).get(id, businessId);
}

export async function getCatalogueItems(db, catalogue) {
  const includeOutOfStock = parseJson(catalogue.settingsJson, {}).show_out_of_stock === true;
  const sql = catalogue.selectionMode === 'all_products'
    ? `SELECT p.id,p.name,p.sku,p.description,p.brand,p.mrp_minor AS mrpMinor,p.selling_price_minor AS sellingPriceMinor,p.currency,p.unit,p.track_inventory AS trackInventory,p.category_id AS categoryId,c.name AS category,
        CASE WHEN EXISTS(SELECT 1 FROM inventory_balances i WHERE i.business_id=p.business_id AND i.product_id=p.id) THEN COALESCE((SELECT SUM(i.available_milli) FROM inventory_balances i WHERE i.business_id=p.business_id AND i.product_id=p.id),0) ELSE p.stock*1000 END AS availableMilli,
        (SELECT pi.image_url FROM product_images pi WHERE pi.product_id=p.id AND pi.variant_id IS NULL ORDER BY pi.is_primary DESC,pi.sort_order LIMIT 1) AS imageUrl
      FROM products p LEFT JOIN product_categories c ON c.id=p.category_id
      WHERE p.business_id=? AND p.status='published' AND p.is_archived=0 ORDER BY p.is_featured DESC,p.created_at DESC`
    : `SELECT p.id,p.name,p.sku,p.description,p.brand,p.mrp_minor AS mrpMinor,p.selling_price_minor AS sellingPriceMinor,p.currency,p.unit,p.track_inventory AS trackInventory,p.category_id AS categoryId,c.name AS category,
        CASE WHEN EXISTS(SELECT 1 FROM inventory_balances i WHERE i.business_id=p.business_id AND i.product_id=p.id) THEN COALESCE((SELECT SUM(i.available_milli) FROM inventory_balances i WHERE i.business_id=p.business_id AND i.product_id=p.id),0) ELSE p.stock*1000 END AS availableMilli,
        (SELECT pi.image_url FROM product_images pi WHERE pi.product_id=p.id AND pi.variant_id IS NULL ORDER BY pi.is_primary DESC,pi.sort_order LIMIT 1) AS imageUrl
      FROM catalogue_products cp JOIN products p ON p.id=cp.product_id LEFT JOIN product_categories c ON c.id=p.category_id
      WHERE cp.catalogue_id=? AND p.business_id=? AND p.status='published' AND p.is_archived=0 ORDER BY cp.is_featured DESC,cp.sort_order,p.created_at DESC`;
  const rows = catalogue.selectionMode === 'all_products'
    ? await db.prepare(sql).all(catalogue.businessId)
    : await db.prepare(sql).all(catalogue.id, catalogue.businessId);
  const filtered = includeOutOfStock ? rows : rows.filter((row) => !row.trackInventory || Number(row.availableMilli) > 0);
  return filtered.map((row) => ({
    id: row.id,
    name: row.name,
    sku: row.sku,
    description: row.description,
    brand: row.brand,
    categoryId: row.categoryId,
    category: row.category || 'General',
    mrp: Number(row.mrpMinor || 0) / 100,
    sellingPrice: Number(row.sellingPriceMinor || 0) / 100,
    currency: row.currency || 'INR',
    unit: row.unit || 'piece',
    imageUrl: row.imageUrl || '',
    availability: !row.trackInventory || Number(row.availableMilli) > 0 ? 'in_stock' : 'out_of_stock',
  }));
}

export const listCatalogues = async (req, res, _next, db) => {
  try {
    const context = await getMerchantContext(db, req.userId);
    if (!context) return res.status(404).json({ success: false, code: 'BUSINESS_NOT_FOUND', error: 'Business profile not found.' });
    const rows = await db.prepare(`${CATALOGUE_SELECT} WHERE c.business_id=? AND c.status<>'archived' ORDER BY c.updated_at DESC`).all(context.business.id);
    return res.json({ success: true, data: rows.map((row) => catalogueShape(row)) });
  } catch (error) { return sendProductError(res, error); }
};

export const createCatalogue = async (req, res, _next, db) => {
  try {
    const context = await getMerchantContext(db, req.userId);
    if (!context) return res.status(404).json({ success: false, code: 'BUSINESS_NOT_FOUND', error: 'Business profile not found.' });
    const name = cleanText(req.body?.name, 150);
    if (!name) throw makeProductError(400, 'CONTENT_INVALID', 'Catalogue name is required.');
    const count = await db.prepare("SELECT COUNT(*) AS total FROM catalogues WHERE business_id=? AND status<>'archived'").get(context.business.id);
    if (Number(count?.total || 0) >= context.plan.productCatalogueLimit) throw makeProductError(403, 'CATALOGUE_LIMIT_REACHED', `Your ${context.plan.name} plan allows ${context.plan.productCatalogueLimit} catalogues.`, { show_upgrade_modal: true });
    const selectionMode = req.body?.selection_mode === 'all_products' || req.body?.selectionMode === 'all_products' ? 'all_products' : 'manual';
    const ids = await validateCatalogueProductIds(db, context.business.id, req.body?.product_ids || req.body?.productIds);
    if (selectionMode === 'manual' && ids.length === 0 && req.body?.status === 'published') throw makeProductError(400, 'CONTENT_INVALID', 'Add at least one product before publishing this catalogue.');
    const settings = {
      show_prices: req.body?.show_prices !== false && req.body?.showPrices !== false,
      show_out_of_stock: req.body?.show_out_of_stock === true || req.body?.showOutOfStock === true,
      enable_whatsapp_enquiry: req.body?.enable_whatsapp_enquiry !== false && req.body?.enableWhatsappEnquiry !== false,
      whatsapp_number: cleanText(req.body?.whatsapp_number || req.body?.whatsappNumber, 40),
      theme: ['classic','midnight','lime'].includes(req.body?.theme) ? req.body.theme : 'classic',
    };
    const now = nowIso();
    const id = newId();
    const slug = randomUUID().replace(/-/g, '').slice(0, 16);
    const status = req.body?.status === 'published' ? 'published' : 'draft';
    await withImmediateTransaction(db, async () => {
      const latestCount = await db.prepare("SELECT COUNT(*) AS total FROM catalogues WHERE business_id=? AND status<>'archived'").get(context.business.id);
      if (Number(latestCount?.total || 0) >= context.plan.productCatalogueLimit) throw makeProductError(403, 'CATALOGUE_LIMIT_REACHED', `Your ${context.plan.name} plan allows ${context.plan.productCatalogueLimit} catalogues.`, { show_upgrade_modal: true });
      await db.prepare(`INSERT INTO catalogues (id,business_id,name,slug,description,selection_mode,settings_json,status,version,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,1,?,?)`)
        .run(id, context.business.id, name, slug, cleanText(req.body?.description, 2000), selectionMode, JSON.stringify(settings), status, now, now);
      for (let index = 0; index < ids.length; index += 1) {
        await db.prepare('INSERT INTO catalogue_products (id,catalogue_id,product_id,sort_order,created_at) VALUES (?,?,?,?,?)')
          .run(newId(), id, ids[index], index, now);
      }
      await addProductActivity(db, context.business.id, req.userId, 'catalogue_created', null, { catalogue_id: id, status });
    });
    return res.status(201).json({ success: true, data: catalogueShape(await getCatalogueRow(db, context.business.id, id)) });
  } catch (error) { return sendProductError(res, error); }
};

export const getCatalogue = async (req, res, _next, db) => {
  try {
    const context = await getMerchantContext(db, req.userId);
    if (!context) return res.status(404).json({ success: false, code: 'BUSINESS_NOT_FOUND', error: 'Business profile not found.' });
    const row = await getCatalogueRow(db, context.business.id, req.params.id);
    if (!row) return res.status(404).json({ success: false, code: 'CATALOGUE_NOT_FOUND', error: 'Catalogue not found.' });
    const items = await getCatalogueItems(db, { ...row, businessId: context.business.id });
    const productIds = row.selectionMode === 'all_products' ? [] : (await db.prepare('SELECT product_id AS productId FROM catalogue_products WHERE catalogue_id=? ORDER BY sort_order').all(row.id)).map((item) => item.productId);
    return res.json({ success: true, data: { ...catalogueShape(row, items), productIds } });
  } catch (error) { return sendProductError(res, error); }
};

export const updateCatalogue = async (req, res, _next, db) => {
  try {
    const context = await getMerchantContext(db, req.userId);
    if (!context) return res.status(404).json({ success: false, code: 'BUSINESS_NOT_FOUND', error: 'Business profile not found.' });
    const current = await getCatalogueRow(db, context.business.id, req.params.id);
    if (!current || current.status === 'archived') return res.status(404).json({ success: false, code: 'CATALOGUE_NOT_FOUND', error: 'Catalogue not found.' });
    const expected = Number(req.body?.expected_version ?? req.body?.expectedVersion);
    if (!Number.isInteger(expected) || expected !== Number(current.version)) return res.status(409).json({ success: false, code: 'CATALOGUE_VERSION_CONFLICT', error: 'This catalogue changed on another device. Refresh before saving.', data: { current_version: Number(current.version) } });
    const name = req.body?.name === undefined ? current.name : cleanText(req.body.name, 150);
    if (!name) throw makeProductError(400, 'CONTENT_INVALID', 'Catalogue name is required.');
    const selectionMode = req.body?.selection_mode ?? req.body?.selectionMode ?? current.selectionMode;
    if (!['manual','all_products'].includes(selectionMode)) throw makeProductError(400, 'CONTENT_INVALID', 'Choose manual or all products.');
    const status = req.body?.status ?? current.status;
    if (!['draft','published'].includes(status)) throw makeProductError(400, 'INVALID_STATUS', 'Choose draft or published status.');
    const oldSettings = parseJson(current.settingsJson, {});
    const settings = {
      ...oldSettings,
      ...(req.body?.settings && typeof req.body.settings === 'object' ? req.body.settings : {}),
    };
    const selected = selectionMode === 'manual' ? await db.prepare('SELECT COUNT(*) AS total FROM catalogue_products cp JOIN products p ON p.id=cp.product_id WHERE cp.catalogue_id=? AND p.status=\'published\' AND p.is_archived=0').get(current.id) : null;
    if (status === 'published' && selectionMode === 'manual' && Number(selected?.total || 0) === 0) throw makeProductError(400, 'CONTENT_INVALID', 'Publish at least one active product in this catalogue.');
    const now = nowIso();
    const result = await db.prepare('UPDATE catalogues SET name=?,description=?,selection_mode=?,settings_json=?,status=?,version=version+1,updated_at=? WHERE id=? AND business_id=? AND version=?')
      .run(name, req.body?.description === undefined ? current.description : cleanText(req.body.description, 2000), selectionMode, JSON.stringify(settings), status, now, current.id, context.business.id, expected);
    if (!result.changes) throw makeProductError(409, 'CATALOGUE_VERSION_CONFLICT', 'This catalogue changed on another device. Refresh before saving.');
    await addProductActivity(db, context.business.id, req.userId, 'catalogue_updated', null, { catalogue_id: current.id, status });
    return res.json({ success: true, data: catalogueShape(await getCatalogueRow(db, context.business.id, current.id)) });
  } catch (error) { return sendProductError(res, error); }
};

export const setCatalogueProducts = async (req, res, _next, db) => {
  try {
    const context = await getMerchantContext(db, req.userId);
    if (!context) return res.status(404).json({ success: false, code: 'BUSINESS_NOT_FOUND', error: 'Business profile not found.' });
    const catalogue = await getCatalogueRow(db, context.business.id, req.params.id);
    if (!catalogue || catalogue.status === 'archived') return res.status(404).json({ success: false, code: 'CATALOGUE_NOT_FOUND', error: 'Catalogue not found.' });
    const expected = Number(req.body?.expected_version ?? req.body?.expectedVersion);
    if (!Number.isInteger(expected) || expected !== Number(catalogue.version)) return res.status(409).json({ success: false, code: 'CATALOGUE_VERSION_CONFLICT', error: 'This catalogue changed on another device. Refresh before saving.' });
    const ids = await validateCatalogueProductIds(db, context.business.id, req.body?.product_ids || req.body?.productIds);
    if (catalogue.status === 'published' && ids.length === 0) throw makeProductError(400, 'CONTENT_INVALID', 'A published catalogue must keep at least one product.');
    await withImmediateTransaction(db, async () => {
      await db.prepare('DELETE FROM catalogue_products WHERE catalogue_id=?').run(catalogue.id);
      for (let index = 0; index < ids.length; index += 1) {
        await db.prepare('INSERT INTO catalogue_products (id,catalogue_id,product_id,sort_order,is_featured,created_at) VALUES (?,?,?,?,?,?)')
          .run(newId(), catalogue.id, ids[index], index, 0, nowIso());
      }
      await db.prepare('UPDATE catalogues SET version=version+1,updated_at=? WHERE id=? AND version=?').run(nowIso(), catalogue.id, expected);
      await addProductActivity(db, context.business.id, req.userId, 'catalogue_products_changed', null, { catalogue_id: catalogue.id, product_count: ids.length });
    });
    return res.json({ success: true, message: 'Catalogue products updated.', data: { catalogue_id: catalogue.id, product_ids: ids, qr_url_changed: false } });
  } catch (error) { return sendProductError(res, error); }
};

export const linkCatalogueQr = async (req, res, _next, db) => {
  try {
    const context = await getMerchantContext(db, req.userId);
    if (!context) return res.status(404).json({ success: false, code: 'BUSINESS_NOT_FOUND', error: 'Business profile not found.' });
    const catalogue = await getCatalogueRow(db, context.business.id, req.params.id);
    if (!catalogue || catalogue.status === 'archived') return res.status(404).json({ success: false, code: 'CATALOGUE_NOT_FOUND', error: 'Catalogue not found.' });
    const qrId = cleanText(req.body?.qr_code_id || req.body?.qrCodeId, 80);
    if (!qrId) throw makeProductError(400, 'CONTENT_INVALID', 'Choose an existing dynamic QR to keep its permanent URL.');
    const qr = await db.prepare(`
      SELECT q.id,q.title,q.slug,q.status,q.is_archived AS isArchived,c.content_type AS contentType,
        c.content_version AS contentVersion,c.is_dynamic AS isDynamic
      FROM qr_codes q LEFT JOIN qr_contents c ON c.qr_id=q.id WHERE q.id=? AND q.business_id=?
    `).get(qrId, context.business.id);
    if (!qr) return res.status(404).json({ success: false, code: 'QR_NOT_FOUND', error: 'QR code not found.' });
    if (catalogue.qrCodeId && catalogue.qrCodeId !== qrId) throw makeProductError(409, 'CATALOGUE_QR_ALREADY_LINKED', 'This catalogue already has a permanent QR. Keep using that QR or create a separate catalogue.');
    const otherCatalogue = await db.prepare("SELECT id FROM catalogues WHERE business_id=? AND qr_code_id=? AND id<>? AND status<>'archived'").get(context.business.id, qrId, catalogue.id);
    if (otherCatalogue) throw makeProductError(409, 'QR_ALREADY_LINKED', 'This permanent QR already opens another catalogue. Choose a different active dynamic QR.');
    if (qr.isArchived || qr.status !== 'active') throw makeProductError(409, 'QR_UNAVAILABLE', 'Restore and activate the QR before linking a catalogue.');
    if (Number(qr.isDynamic) !== 1) throw makeProductError(409, 'STATIC_QR_CANNOT_CHANGE', 'A static QR cannot be changed into a catalogue. Create a dynamic QR instead.');
    const currentVersion = Number(qr.contentVersion || 1);
    const expected = Number(req.body?.expected_version ?? req.body?.expectedVersion ?? currentVersion);
    if (expected !== currentVersion) return res.status(409).json({ success: false, code: 'CONTENT_VERSION_CONFLICT', error: 'This QR content changed on another device. Refresh it before linking.' });
    const itemCount = catalogue.selectionMode === 'all_products'
      ? await db.prepare("SELECT COUNT(*) AS total FROM products WHERE business_id=? AND status='published' AND is_archived=0").get(context.business.id)
      : await db.prepare("SELECT COUNT(*) AS total FROM catalogue_products cp JOIN products p ON p.id=cp.product_id WHERE cp.catalogue_id=? AND p.status='published' AND p.is_archived=0").get(catalogue.id);
    if (Number(itemCount?.total || 0) === 0) throw makeProductError(400, 'CONTENT_INVALID', 'Publish at least one product before linking this catalogue.');
    const now = nowIso();
    const nextVersion = currentVersion + 1;
    const content = JSON.stringify({ catalogue_id: catalogue.id });
    await withImmediateTransaction(db, async () => {
      await db.prepare(`UPDATE qr_contents SET content_type='product_list',destination='',description=?,content_version=?,content_json=?,expires_at='',fallback_mode='business_page',updated_at=? WHERE qr_id=?`)
        .run(catalogue.description, nextVersion, content, now, qrId);
      await db.prepare(`INSERT INTO qr_content_history (id,qr_id,title,content_type,destination,description,content_version,content_json,expires_at,fallback_mode,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
        .run(newId(), qrId, catalogue.name, 'product_list', '', catalogue.description, nextVersion, content, '', 'business_page', now);
      await db.prepare('UPDATE qr_codes SET title=?,updated_at=? WHERE id=?').run(catalogue.name, now, qrId);
      await db.prepare("UPDATE catalogues SET qr_code_id=?,status='published',version=version+1,updated_at=? WHERE id=? AND business_id=?")
        .run(qrId, now, catalogue.id, context.business.id);
      await db.prepare('INSERT INTO qr_activity_logs (id,qr_id,user_id,action,metadata_json,created_at) VALUES (?,?,?,?,?,?)')
        .run(newId(), qrId, req.userId, 'catalogue_linked', JSON.stringify({ catalogue_id: catalogue.id, content_version: nextVersion }), now);
      await addProductActivity(db, context.business.id, req.userId, 'catalogue_qr_linked', null, { catalogue_id: catalogue.id, qr_id: qrId, qr_url_changed: false });
    });
    return res.json({ success: true, message: 'Catalogue linked to the existing permanent QR.', data: { catalogue_id: catalogue.id, qr_id: qrId, public_id: qr.slug, permanent_url: getPublicQrUrl(qr.slug), content_version: nextVersion, qr_url_changed: false, additional_qr_quota_consumed: false } });
  } catch (error) { return sendProductError(res, error); }
};

async function createQrForCatalogue(db, userId, context, catalogue, title) {
  await db.prepare(`SELECT id FROM business_profiles WHERE id = ? ${db.isPostgres ? 'FOR UPDATE' : ''}`).get(context.business.id);
  const eligibility = await checkQrEligibility(db, userId);
  if (!eligibility.allowed) throw makeProductError(403, eligibility.reason || 'QR_LIMIT_REACHED', eligibility.message || 'QR limit reached. Upgrade your subscription.', { show_upgrade_modal: true });
  const now = nowIso();
  const qrId = newId();
  const slug = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'products'}-${randomUUID().slice(0, 8)}`;
  const content = JSON.stringify({ catalogue_id: catalogue.id });
  await db.prepare('INSERT INTO qr_codes (id,business_id,title,slug,status,created_at) VALUES (?,?,?,?,?,?)').run(qrId, context.business.id, title, slug, 'active', now);
  await db.prepare(`INSERT INTO qr_contents (qr_id,content_type,destination,description,is_dynamic,content_version,content_json,expires_at,fallback_mode,updated_at) VALUES (?,?,?,?,1,1,?,'','business_page',?)`)
    .run(qrId, 'product_list', '', catalogue.description, content, now);
  await db.prepare('INSERT INTO qr_designs (qr_id,foreground_color,background_color,logo_url,frame_text,size,updated_at) VALUES (?,?,?,?,?,?,?)')
    .run(qrId, '#111827', '#FFFFFF', '', 'View Catalogue', 1024, now);
  await db.prepare(`INSERT INTO qr_content_history (id,qr_id,title,content_type,destination,description,content_version,content_json,expires_at,fallback_mode,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
    .run(newId(), qrId, title, 'product_list', '', catalogue.description, 1, content, '', 'business_page', now);
  await db.prepare("UPDATE catalogues SET qr_code_id=?,status='published',version=version+1,updated_at=? WHERE id=?")
    .run(qrId, now, catalogue.id);
  await addProductActivity(db, context.business.id, userId, 'catalogue_qr_created', null, { catalogue_id: catalogue.id, qr_id: qrId, qr_url_changed: false });
  return { qrId, slug, permanentUrl: getPublicQrUrl(slug), contentVersion: 1 };
}

export const createCatalogueQr = async (req, res, _next, db) => {
  try {
    const context = await getMerchantContext(db, req.userId);
    if (!context) return res.status(404).json({ success: false, code: 'BUSINESS_NOT_FOUND', error: 'Business profile not found.' });
    const catalogue = await getCatalogueRow(db, context.business.id, req.params.id);
    if (!catalogue || catalogue.status === 'archived') return res.status(404).json({ success: false, code: 'CATALOGUE_NOT_FOUND', error: 'Catalogue not found.' });
    if (catalogue.qrCodeId) return res.json({ success: true, data: { qr_id: catalogue.qrCodeId, permanent_url: catalogue.qrSlug ? getPublicQrUrl(catalogue.qrSlug) : null, new_qr_created: false, additional_qr_quota_consumed: false } });
    const itemCount = catalogue.selectionMode === 'all_products'
      ? await db.prepare("SELECT COUNT(*) AS total FROM products WHERE business_id=? AND status='published' AND is_archived=0").get(context.business.id)
      : await db.prepare("SELECT COUNT(*) AS total FROM catalogue_products cp JOIN products p ON p.id=cp.product_id WHERE cp.catalogue_id=? AND p.business_id=? AND p.status='published' AND p.is_archived=0").get(catalogue.id, context.business.id);
    if (Number(itemCount?.total || 0) === 0) throw makeProductError(400, 'CONTENT_INVALID', 'Publish at least one product before generating its catalogue QR.');
    const now = nowIso();
    const result = await withImmediateTransaction(db, () => createQrForCatalogue(db, req.userId, context, catalogue, cleanText(req.body?.title, 100) || catalogue.name));
    const eligibility = await getMerchantContext(db, req.userId);
    return res.status(201).json({ success: true, data: { qr_id: result.qrId, public_id: result.slug, permanent_url: result.permanentUrl, content_version: result.contentVersion, new_qr_created: true, additional_qr_quota_consumed: true, remaining_qr_quota: eligibility?.eligibility?.qr_remaining ?? null } });
  } catch (error) { return sendProductError(res, error); }
};

export const createProductQr = async (req, res, _next, db) => {
  try {
    const context = await getMerchantContext(db, req.userId);
    if (!context) return res.status(404).json({ success: false, code: 'BUSINESS_NOT_FOUND', error: 'Business profile not found.' });
    const product = await db.prepare("SELECT id,name,status,is_archived AS isArchived FROM products WHERE id=? AND business_id=?").get(req.params.id, context.business.id);
    if (!product || product.isArchived || product.status !== 'published') return res.status(404).json({ success: false, code: 'PRODUCT_NOT_FOUND', error: 'Publish the product before creating its QR.' });
    const count = await db.prepare("SELECT COUNT(*) AS total FROM catalogues WHERE business_id=? AND status<>'archived'").get(context.business.id);
    if (Number(count?.total || 0) >= context.plan.productCatalogueLimit) throw makeProductError(403, 'CATALOGUE_LIMIT_REACHED', `Your ${context.plan.name} plan allows ${context.plan.productCatalogueLimit} catalogues.`, { show_upgrade_modal: true });
    const now = nowIso();
    const catalogueId = newId();
    const slug = randomUUID().replace(/-/g, '').slice(0, 16);
    const title = cleanText(req.body?.title, 100) || `${product.name} Catalogue`;
    const settings = { show_prices: true, show_out_of_stock: true, enable_whatsapp_enquiry: true, theme: 'classic' };
    const catalogue = { id: catalogueId, description: '', selectionMode: 'manual', businessId: context.business.id };
    const qr = await withImmediateTransaction(db, async () => {
      const latestCount = await db.prepare("SELECT COUNT(*) AS total FROM catalogues WHERE business_id=? AND status<>'archived'").get(context.business.id);
      if (Number(latestCount?.total || 0) >= context.plan.productCatalogueLimit) throw makeProductError(403, 'CATALOGUE_LIMIT_REACHED', `Your ${context.plan.name} plan allows ${context.plan.productCatalogueLimit} catalogues.`, { show_upgrade_modal: true });
      await db.prepare(`INSERT INTO catalogues (id,business_id,name,slug,description,selection_mode,settings_json,status,version,created_at,updated_at) VALUES (?,?,?,?,?,'manual',?,'draft',1,?,?)`)
        .run(catalogueId, context.business.id, title, slug, '', JSON.stringify(settings), now, now);
      await db.prepare('INSERT INTO catalogue_products (id,catalogue_id,product_id,sort_order,created_at) VALUES (?,?,?,?,?)').run(newId(), catalogueId, product.id, 0, now);
      return createQrForCatalogue(db, req.userId, context, catalogue, title);
    });
    return res.status(201).json({ success: true, data: { catalogue_id: catalogueId, qr_id: qr.qrId, public_id: qr.slug, permanent_url: qr.permanentUrl, new_qr_created: true, additional_qr_quota_consumed: true } });
  } catch (error) { return sendProductError(res, error); }
};

export const archiveCatalogue = async (req, res, _next, db) => {
  try {
    const context = await getMerchantContext(db, req.userId);
    if (!context) return res.status(404).json({ success: false, code: 'BUSINESS_NOT_FOUND', error: 'Business profile not found.' });
    const result = await db.prepare("UPDATE catalogues SET status='archived',version=version+1,updated_at=? WHERE id=? AND business_id=? AND status<>'archived'")
      .run(nowIso(), req.params.id, context.business.id);
    if (!result.changes) return res.status(404).json({ success: false, code: 'CATALOGUE_NOT_FOUND', error: 'Catalogue not found.' });
    await addProductActivity(db, context.business.id, req.userId, 'catalogue_archived', null, { catalogue_id: req.params.id });
    return res.json({ success: true, message: 'Catalogue archived. Its QR URL is retained.' });
  } catch (error) { return sendProductError(res, error); }
};

export const restoreCatalogue = async (req, res, _next, db) => {
  try {
    const context = await getMerchantContext(db, req.userId);
    if (!context) return res.status(404).json({ success: false, code: 'BUSINESS_NOT_FOUND', error: 'Business profile not found.' });
    const row = await db.prepare("SELECT id,qr_code_id AS qrCodeId FROM catalogues WHERE id=? AND business_id=? AND status='archived'").get(req.params.id, context.business.id);
    if (!row) return res.status(404).json({ success: false, code: 'CATALOGUE_NOT_FOUND', error: 'Archived catalogue not found.' });
    await db.prepare("UPDATE catalogues SET status=?,version=version+1,updated_at=? WHERE id=? AND business_id=?")
      .run(row.qrCodeId ? 'published' : 'draft', nowIso(), row.id, context.business.id);
    return res.json({ success: true, message: 'Catalogue restored.' });
  } catch (error) { return sendProductError(res, error); }
};
