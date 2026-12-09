import { randomUUID } from 'node:crypto';
import { cleanString } from '../../utils/helpers.js';

export const getNearbyOffers = async (_req, res, _next, db) => {
  const today = new Date().toISOString().slice(0, 10);
  const rows = await db.prepare(`
    SELECT o.id AS offerId, o.title, o.description,
           COALESCE(o.discount_type, 'percentage') AS discountType,
           COALESCE(o.discount_value, 0) AS discountValue,
           b.id AS businessId, b.business_name AS businessName,
           b.category, b.location, COALESCE(b.logo_url, '') AS bannerUrl
    FROM offers o
    JOIN business_profiles b ON b.id = o.business_id
    WHERE o.status = 'active' AND b.status = 'active'
      AND (o.start_date IS NULL OR o.start_date = '' OR substr(o.start_date, 1, 10) <= ?)
      AND (o.end_date IS NULL OR o.end_date = '' OR substr(o.end_date, 1, 10) >= ?)
    ORDER BY o.created_at DESC
    LIMIT 30
  `).all(today, today);

  return res.json({ success: true, data: rows });
};

export const getNearbyOffer = async (req, res, _next, db) => {
  const offerId = cleanString(req.params.offerId, 80);
  if (!offerId) return res.status(404).json({ error: 'Offer not found.' });
  const today = new Date().toISOString().slice(0, 10);

  const row = await db.prepare(`
    SELECT o.id AS offerId, o.title,
           COALESCE(o.description, '') AS description,
           COALESCE(o.discount_type, 'percentage') AS discountType,
           COALESCE(o.discount_value, 0) AS discountValue,
           COALESCE(o.minimum_purchase, 0) AS minimumPurchase,
           COALESCE(o.maximum_discount, 0) AS maximumDiscount,
           COALESCE(o.banner_url, '') AS bannerUrl,
           COALESCE(o.terms, '') AS terms,
           COALESCE(o.start_date, '') AS startDate,
           COALESCE(o.end_date, '') AS endDate,
           b.id AS businessId, b.business_name AS businessName,
           b.category, b.location,
           COALESCE(q.slug, '') AS qrSlug
    FROM offers o
    JOIN business_profiles b ON b.id = o.business_id
    LEFT JOIN qr_codes q ON q.id = o.qr_code_id AND q.business_id = o.business_id
      AND q.status = 'active' AND q.is_archived = 0
    WHERE o.id = ? AND o.status = 'active' AND b.status = 'active'
      AND (o.start_date IS NULL OR o.start_date = '' OR substr(o.start_date, 1, 10) <= ?)
      AND (o.end_date IS NULL OR o.end_date = '' OR substr(o.end_date, 1, 10) >= ?)
  `).get(offerId, today, today);

  if (!row) return res.status(404).json({ error: 'This offer is no longer available.' });
  res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
  return res.json({ success: true, data: row });
};

export const createEnquiry = async (req, res, _next, db) => {
  const businessId = cleanString(req.body?.businessId || req.body?.business_id, 80);
  const customerName = cleanString(req.body?.customerName, 100);
  const customerPhone = cleanString(req.body?.customerPhone, 32);
  const message = cleanString(req.body?.message, 500);

  if (!businessId || !customerName || message.length < 10) {
    return res.status(400).json({ error: 'Business, your name, and a message of at least 10 characters are required.' });
  }
  if (req.body?.customerPhone != null && typeof req.body.customerPhone !== 'string') {
    return res.status(400).json({ error: 'Phone number must be text or left blank.' });
  }
  if (typeof req.body?.customerPhone === 'string' && req.body.customerPhone.trim()) {
    const digitCount = customerPhone.replace(/\D/g, '').length;
    if (digitCount < 7 || !/^[+()\d .-]+$/.test(customerPhone)) {
      return res.status(400).json({ error: 'Enter a valid phone number or leave it blank.' });
    }
  }

  const business = await db.prepare(`
    SELECT id FROM business_profiles WHERE id = ? AND status = 'active'
  `).get(businessId);
  if (!business) return res.status(404).json({ error: 'This business is not currently available.' });

  const id = randomUUID();
  const createdAt = new Date().toISOString();

  await db.prepare(`
    INSERT INTO enquiries (id, business_id, customer_name, customer_phone, message, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, businessId, customerName, customerPhone, message, createdAt);

  res.setHeader('Cache-Control', 'no-store');
  return res.status(201).json({
    success: true,
    message: 'Enquiry sent to store.',
    data: { id, businessId, customerName, customerPhone, message, createdAt },
  });
};

export const listBusinessEnquiries = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const search = cleanString(req.query?.q, 80);
  const page = Number(req.query?.page ?? 1);
  const limit = Number(req.query?.limit ?? 20);
  if (!Number.isInteger(page) || page < 1 || page > 100_000) {
    return res.status(400).json({ error: 'Page must be a positive integer.' });
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    return res.status(400).json({ error: 'Limit must be between 1 and 100.' });
  }

  const searchClause = search
    ? db.isPostgres
      ? 'AND (POSITION(LOWER(?) IN LOWER(customer_name)) > 0 OR POSITION(LOWER(?) IN LOWER(customer_phone)) > 0 OR POSITION(LOWER(?) IN LOWER(message)) > 0)'
      : 'AND (instr(lower(customer_name), lower(?)) > 0 OR instr(lower(customer_phone), lower(?)) > 0 OR instr(lower(message), lower(?)) > 0)'
    : '';
  const searchParams = search ? [search, search, search] : [];
  const count = await db.prepare(`
    SELECT COUNT(*) AS total FROM enquiries WHERE business_id = ? ${searchClause}
  `).get(business.id, ...searchParams);
  const rows = await db.prepare(`
    SELECT id, customer_name AS customerName, customer_phone AS customerPhone, message, created_at AS createdAt
    FROM enquiries
    WHERE business_id = ? ${searchClause}
    ORDER BY created_at DESC
    LIMIT ? OFFSET ?
  `).all(business.id, ...searchParams, limit, (page - 1) * limit);

  res.setHeader('Cache-Control', 'no-store');
  return res.json({
    success: true,
    data: rows,
    pagination: {
      page,
      limit,
      total: Number(count?.total || 0),
      totalPages: Math.ceil(Number(count?.total || 0) / limit),
    },
  });
};
