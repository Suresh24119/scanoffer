import { randomUUID } from 'node:crypto';
import { cleanString } from '../../utils/helpers.js';
import { getPublicQrUrl } from '../../utils/publicQrUrl.js';

const DISCOUNT_TYPES = [
  { id: 'percentage', label: 'Percentage', example: '20% OFF' },
  { id: 'fixed', label: 'Fixed Amount', example: '₹500 OFF' },
  { id: 'bogo', label: 'Buy 1 Get 1', example: 'BUY 1 GET 1' },
  { id: 'custom', label: 'Custom Offer', example: 'Special Deal' },
];

const OFFER_TEMPLATES = [
  {
    id: 'tpl_weekend',
    badge: 'WEEKEND SALE',
    headline: '50% OFF',
    category: 'Fashion & Clothing',
    title: 'Weekend Special Sale',
    description: 'Flat 50% discount on selected fashion & lifestyle products.',
    discountType: 'percentage',
    discountValue: 50,
    minimumPurchase: 499,
    terms: 'Valid on selected products only. Cannot be combined with other offers.',
    theme: { background_color: '#111827', text_color: '#FFFFFF', accent_color: '#BEF264' },
  },
  {
    id: 'tpl_festival',
    badge: 'FESTIVAL SPECIAL',
    headline: '30% OFF',
    category: 'Festival Campaign',
    title: 'Festival Mega Offer',
    description: 'Celebrate with 30% off across our festive collection.',
    discountType: 'percentage',
    discountValue: 30,
    minimumPurchase: 999,
    terms: 'Valid during festival week. Store terms apply.',
    theme: { background_color: '#065F46', text_color: '#FFFFFF', accent_color: '#A7F3D0' },
  },
  {
    id: 'tpl_food',
    badge: 'FOOD SPECIAL',
    headline: 'BUY 1 GET 1',
    category: 'Restaurant & Cafe',
    title: 'Buy 1 Get 1 Free',
    description: 'Order any main dish or beverage and get the second one free.',
    discountType: 'bogo',
    discountValue: 1,
    minimumPurchase: 299,
    terms: 'Valid for dine-in and takeaway between 12 PM - 6 PM.',
    theme: { background_color: '#9F1239', text_color: '#FFFFFF', accent_color: '#FECDD3' },
  },
  {
    id: 'tpl_flash',
    badge: 'FLASH DEAL',
    headline: '₹500 OFF',
    category: 'Limited Time Offer',
    title: 'Flash ₹500 Instant Off',
    description: 'Instant ₹500 discount on billing above ₹1,999 today only.',
    discountType: 'fixed',
    discountValue: 500,
    minimumPurchase: 1999,
    terms: 'Limited time flash offer. One redemption per customer.',
    theme: { background_color: '#1D4ED8', text_color: '#FFFFFF', accent_color: '#BFDBFE' },
  },
];

function safeJsonParse(str, fallback = {}) {
  try {
    return str ? JSON.parse(str) : fallback;
  } catch {
    return fallback;
  }
}

function mapOfferRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    status: row.status,
    description: row.description || '',
    discountType: row.discountType || 'percentage',
    discountValue: Number(row.discountValue || 0),
    minimumPurchase: Number(row.minimumPurchase || 0),
    maximumDiscount: Number(row.maximumDiscount || 0),
    bannerUrl: row.bannerUrl || '',
    terms: row.terms || '',
    couponCode: row.couponCode || '',
    usageLimit: Number(row.usageLimit || 0),
    startDate: row.startDate || '',
    endDate: row.endDate || '',
    qrCodeId: row.qrCodeId || '',
    theme: safeJsonParse(row.themeJson, { background_color: '#111827', text_color: '#FFFFFF', accent_color: '#BEF264' }),
    contact: safeJsonParse(row.contactJson, { show_whatsapp: true, show_call_button: true }),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt || row.createdAt,
  };
}

function normalizeDiscountType(val) {
  if (val === 'flat' || val === 'fixed') return 'fixed';
  if (val === 'bogo' || val === 'custom') return val;
  return 'percentage';
}

export const getOfferTypes = async (_req, res) => {
  return res.json({ success: true, types: DISCOUNT_TYPES });
};

export const getOfferTemplates = async (_req, res) => {
  return res.json({ success: true, templates: OFFER_TEMPLATES });
};

export const listOffers = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const rows = await db
    .prepare(`
      SELECT id, title, status, created_at AS createdAt,
             COALESCE(description, '') AS description,
             COALESCE(discount_type, 'percentage') AS discountType,
             COALESCE(discount_value, 0) AS discountValue,
             COALESCE(minimum_purchase, 0) AS minimumPurchase,
             COALESCE(maximum_discount, 0) AS maximumDiscount,
             COALESCE(banner_url, '') AS bannerUrl,
             COALESCE(terms, '') AS terms,
             COALESCE(coupon_code, '') AS couponCode,
             COALESCE(usage_limit, 0) AS usageLimit,
             COALESCE(start_date, '') AS startDate,
             COALESCE(end_date, '') AS endDate,
             COALESCE(qr_code_id, '') AS qrCodeId,
             COALESCE(theme_json, '{}') AS themeJson,
             COALESCE(contact_json, '{}') AS contactJson,
             COALESCE(updated_at, created_at) AS updatedAt
      FROM offers
      WHERE business_id = ? AND status != 'archived'
      ORDER BY created_at DESC
    `)
    .all(business.id);

  return res.json({ success: true, data: rows.map(mapOfferRow) });
};

export const getOfferById = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const row = await db
    .prepare(`
      SELECT id, title, status, created_at AS createdAt,
             COALESCE(description, '') AS description,
             COALESCE(discount_type, 'percentage') AS discountType,
             COALESCE(discount_value, 0) AS discountValue,
             COALESCE(minimum_purchase, 0) AS minimumPurchase,
             COALESCE(maximum_discount, 0) AS maximumDiscount,
             COALESCE(banner_url, '') AS bannerUrl,
             COALESCE(terms, '') AS terms,
             COALESCE(coupon_code, '') AS couponCode,
             COALESCE(usage_limit, 0) AS usageLimit,
             COALESCE(start_date, '') AS startDate,
             COALESCE(end_date, '') AS endDate,
             COALESCE(qr_code_id, '') AS qrCodeId,
             COALESCE(theme_json, '{}') AS themeJson,
             COALESCE(contact_json, '{}') AS contactJson,
             COALESCE(updated_at, created_at) AS updatedAt
      FROM offers
      WHERE id = ? AND business_id = ?
    `)
    .get(req.params.id, business.id);

  if (!row) return res.status(404).json({ error: 'Offer not found.' });
  return res.json({ success: true, data: mapOfferRow(row) });
};

export const createOffer = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const body = req.body || {};
  const title = cleanString(body.title, 150);
  if (!title) return res.status(400).json({ error: 'Offer title is required.' });

  const description = cleanString(body.description, 500);
  const discountType = normalizeDiscountType(body.discountType || body.discount_type);
  const discountValue = Number(body.discountValue ?? body.discount_value ?? 0);

  if (discountType === 'percentage' && (discountValue <= 0 || discountValue > 100)) {
    return res.status(400).json({ error: 'Percentage discount must be between 1 and 100.' });
  }

  const minimumPurchase = Math.max(0, Number(body.minimumPurchase ?? body.minimum_purchase ?? 0));
  const maximumDiscount = Math.max(0, Number(body.maximumDiscount ?? body.maximum_discount ?? 0));
  const bannerUrl = cleanString(body.bannerUrl || body.banner_url, 500);
  const terms = cleanString(body.terms, 600);
  const couponCode = cleanString(body.couponCode || body.coupon_code, 40).toUpperCase();
  const usageLimit = Math.max(0, Number(body.usageLimit ?? body.usage_limit ?? 0));
  const startDate = cleanString(body.startDate || body.starts_at, 40);
  const endDate = cleanString(body.endDate || body.expires_at, 40);
  const qrCodeId = cleanString(body.qrCodeId || body.qr_code_id, 80);

  if (startDate && endDate && new Date(endDate) <= new Date(startDate)) {
    return res.status(400).json({ error: 'End date must be after start date.' });
  }

  const allowedStatuses = new Set(['draft', 'scheduled', 'active', 'paused']);
  const status = allowedStatuses.has(body.status) ? body.status : 'active';
  const themeJson = JSON.stringify(body.theme || { background_color: '#111827', text_color: '#FFFFFF', accent_color: '#BEF264' });
  const contactJson = JSON.stringify(body.contact || { show_whatsapp: true, show_call_button: true });

  const id = randomUUID();
  const nowIso = new Date().toISOString();

  await db
    .prepare(`
      INSERT INTO offers (
        id, business_id, title, status, created_at, updated_at, description,
        discount_type, discount_value, minimum_purchase, maximum_discount,
        banner_url, terms, coupon_code, usage_limit, start_date, end_date,
        qr_code_id, theme_json, contact_json
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      id,
      business.id,
      title,
      status,
      nowIso,
      nowIso,
      description,
      discountType,
      discountValue,
      minimumPurchase,
      maximumDiscount,
      bannerUrl,
      terms,
      couponCode,
      usageLimit,
      startDate,
      endDate,
      qrCodeId,
      themeJson,
      contactJson
    );

  return res.status(201).json({
    success: true,
    message: status === 'draft' ? 'Offer draft created successfully.' : 'Offer created successfully.',
    data: {
      id,
      title,
      status,
      description,
      discountType,
      discountValue,
      minimumPurchase,
      maximumDiscount,
      bannerUrl,
      terms,
      couponCode,
      usageLimit,
      startDate,
      endDate,
      qrCodeId,
      theme: safeJsonParse(themeJson),
      contact: safeJsonParse(contactJson),
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  });
};

export const updateOffer = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const existing = await db.prepare('SELECT id FROM offers WHERE id = ? AND business_id = ?').get(req.params.id, business.id);
  if (!existing) return res.status(404).json({ error: 'Offer not found.' });

  const body = req.body || {};
  const title = cleanString(body.title, 150);
  if (!title) return res.status(400).json({ error: 'Offer title is required.' });

  const description = cleanString(body.description, 500);
  const discountType = normalizeDiscountType(body.discountType || body.discount_type);
  const discountValue = Number(body.discountValue ?? body.discount_value ?? 0);
  const minimumPurchase = Math.max(0, Number(body.minimumPurchase ?? body.minimum_purchase ?? 0));
  const maximumDiscount = Math.max(0, Number(body.maximumDiscount ?? body.maximum_discount ?? 0));
  const bannerUrl = cleanString(body.bannerUrl || body.banner_url, 500);
  const terms = cleanString(body.terms, 600);
  const couponCode = cleanString(body.couponCode || body.coupon_code, 40).toUpperCase();
  const usageLimit = Math.max(0, Number(body.usageLimit ?? body.usage_limit ?? 0));
  const startDate = cleanString(body.startDate || body.starts_at, 40);
  const endDate = cleanString(body.endDate || body.expires_at, 40);
  const themeJson = JSON.stringify(body.theme || { background_color: '#111827', text_color: '#FFFFFF', accent_color: '#BEF264' });
  const contactJson = JSON.stringify(body.contact || { show_whatsapp: true, show_call_button: true });
  const nowIso = new Date().toISOString();

  await db
    .prepare(`
      UPDATE offers
      SET title = ?, description = ?, discount_type = ?, discount_value = ?,
          minimum_purchase = ?, maximum_discount = ?, banner_url = ?, terms = ?,
          coupon_code = ?, usage_limit = ?, start_date = ?, end_date = ?,
          theme_json = ?, contact_json = ?, updated_at = ?
      WHERE id = ? AND business_id = ?
    `)
    .run(
      title,
      description,
      discountType,
      discountValue,
      minimumPurchase,
      maximumDiscount,
      bannerUrl,
      terms,
      couponCode,
      usageLimit,
      startDate,
      endDate,
      themeJson,
      contactJson,
      nowIso,
      req.params.id,
      business.id
    );

  return res.json({ success: true, message: 'Offer updated successfully.' });
};

export const publishOffer = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const offer = await db.prepare('SELECT * FROM offers WHERE id = ? AND business_id = ?').get(req.params.id, business.id);
  if (!offer) return res.status(404).json({ error: 'Offer not found.' });

  const qrCodeId = cleanString(req.body?.qrCodeId || req.body?.qr_code_id || offer.qr_code_id, 80);
  if (!qrCodeId) return res.status(400).json({ error: 'Select a permanent QR code to publish this offer.' });

  const qr = await db.prepare('SELECT id, title, slug FROM qr_codes WHERE id = ? AND business_id = ?').get(qrCodeId, business.id);
  if (!qr) return res.status(404).json({ error: 'Target QR code not found.' });

  const publishMode = req.body?.publish_mode === 'scheduled' ? 'scheduled' : 'immediate';
  const nextStatus = publishMode === 'scheduled' ? 'scheduled' : 'active';
  const nowIso = new Date().toISOString();

  const discountLabel =
    offer.discount_type === 'percentage'
      ? `${offer.discount_value}% OFF`
      : offer.discount_type === 'fixed'
        ? `₹${offer.discount_value} OFF`
        : offer.discount_type === 'bogo'
          ? 'BUY 1 GET 1 FREE'
          : offer.title;

  const summaryDesc = [discountLabel, offer.description, offer.end_date ? `Valid till ${offer.end_date}` : '']
    .filter(Boolean)
    .join(' • ')
    .slice(0, 400);

  await db.exec('BEGIN IMMEDIATE');
  try {
    const prevContent = await db
      .prepare('SELECT content_type, destination, description FROM qr_contents WHERE qr_id = ?')
      .get(qr.id);

    if (prevContent) {
      await db
        .prepare('INSERT INTO qr_content_history (id, qr_id, content_type, destination, description, created_at) VALUES (?, ?, ?, ?, ?, ?)')
        .run(randomUUID(), qr.id, prevContent.content_type, prevContent.destination, prevContent.description, nowIso);
    }

    await db
      .prepare('UPDATE qr_contents SET content_type = ?, destination = ?, description = ?, updated_at = ? WHERE qr_id = ?')
      .run('offer', offer.banner_url || offer.title, summaryDesc, nowIso, qr.id);

    await db
      .prepare('UPDATE offers SET status = ?, qr_code_id = ?, updated_at = ? WHERE id = ? AND business_id = ?')
      .run(nextStatus, qr.id, nowIso, offer.id, business.id);

    await db.exec('COMMIT');
  } catch (err) {
    await db.exec('ROLLBACK');
    throw err;
  }

  return res.json({
    success: true,
    message: 'Offer published successfully on permanent QR.',
    data: {
      offer_id: offer.id,
      qr_code_id: qr.id,
      slug: qr.slug,
      permanent_url: getPublicQrUrl(qr.slug),
      qr_changed: false,
      status: nextStatus,
    },
  });
};

export const duplicateOffer = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const source = await db.prepare('SELECT * FROM offers WHERE id = ? AND business_id = ?').get(req.params.id, business.id);
  if (!source) return res.status(404).json({ error: 'Offer not found.' });

  const newId = randomUUID();
  const nowIso = new Date().toISOString();

  await db
    .prepare(`
      INSERT INTO offers (
        id, business_id, title, status, created_at, updated_at, description,
        discount_type, discount_value, minimum_purchase, maximum_discount,
        banner_url, terms, coupon_code, usage_limit, start_date, end_date,
        qr_code_id, theme_json, contact_json
      )
      VALUES (?, ?, ?, 'draft', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?)
    `)
    .run(
      newId,
      business.id,
      `${source.title} (Copy)`,
      nowIso,
      nowIso,
      source.description || '',
      source.discount_type || 'percentage',
      source.discount_value || 0,
      source.minimum_purchase || 0,
      source.maximum_discount || 0,
      source.banner_url || '',
      source.terms || '',
      source.coupon_code || '',
      source.usage_limit || 0,
      source.start_date || '',
      source.end_date || '',
      source.theme_json || '{}',
      source.contact_json || '{}'
    );

  return res.status(201).json({ success: true, message: 'Offer duplicated as draft.', id: newId });
};

export const toggleOfferStatus = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const allowed = new Set(['active', 'paused', 'draft', 'scheduled', 'archived']);
  const status = allowed.has(req.body?.status) ? req.body.status : 'active';
  const result = await db
    .prepare('UPDATE offers SET status = ?, updated_at = ? WHERE id = ? AND business_id = ?')
    .run(status, new Date().toISOString(), req.params.id, business.id);
  if (!result.changes) return res.status(404).json({ error: 'Offer not found.' });

  return res.json({ success: true, status });
};

export const deleteOffer = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const result = await db
    .prepare('DELETE FROM offers WHERE id = ? AND business_id = ?')
    .run(req.params.id, business.id);
  if (!result.changes) return res.status(404).json({ error: 'Offer not found.' });

  return res.json({ success: true, message: 'Offer deleted.' });
};
