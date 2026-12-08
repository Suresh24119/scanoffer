import { randomUUID } from 'node:crypto';
import { cleanString } from '../../utils/helpers.js';
import { checkQrEligibility } from '../../service/subscription/index.js';

function maskPhone(phone) {
  const s = String(phone || '');
  if (s.length < 6) return s;
  return `${s.slice(0, 5)}XXXX${s.slice(-2)}`;
}

function getCustomerLimit(planId) {
  if (planId === 'starter') return 500;
  if (planId === 'business') return 5000;
  if (planId === 'enterprise') return 50000;
  return 50;
}

export const getCrmDashboard = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id, business_name AS name FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });

  const counts = await db.prepare(`
    SELECT
      COUNT(*) AS totalCustomers,
      SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS activeCustomers,
      SUM(CASE WHEN customer_group = 'vip' AND status != 'archived' THEN 1 ELSE 0 END) AS vipCustomers,
      SUM(CASE WHEN total_purchases >= 2 AND status != 'archived' THEN 1 ELSE 0 END) AS repeatCustomers,
      SUM(CASE WHEN customer_group = 'new' AND status != 'archived' THEN 1 ELSE 0 END) AS newCustomers
    FROM customers WHERE business_id = ? AND status != 'archived'
  `).get(business.id);

  const followupsRow = await db.prepare("SELECT COUNT(*) AS count FROM customer_followups WHERE business_id = ? AND status = 'pending'").get(business.id);

  return res.json({
    success: true,
    data: {
      business_name: business.name,
      total_customers: Number(counts?.totalCustomers ?? counts?.totalcustomers ?? 0),
      active_customers: Number(counts?.activeCustomers ?? counts?.activecustomers ?? 0),
      vip_customers: Number(counts?.vipCustomers ?? counts?.vipcustomers ?? 0),
      repeat_customers: Number(counts?.repeatCustomers ?? counts?.repeatcustomers ?? 0),
      new_customers: Number(counts?.newCustomers ?? counts?.newcustomers ?? 0),
      pending_followups: Number(followupsRow?.count || 0),
    },
  });
};

export const listCustomers = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });

  const group = cleanString(req.query?.group || 'all', 30).toLowerCase();
  const search = cleanString(req.query?.search, 100).toLowerCase();
  const page = Number(req.query?.page ?? 1);
  const limit = Number(req.query?.limit ?? 20);
  if (!Number.isSafeInteger(page) || page < 1 || page > 100_000) {
    return res.status(400).json({ success: false, code: 'INVALID_PAGE', error: 'Page must be a positive integer.' });
  }
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 50) {
    return res.status(400).json({ success: false, code: 'INVALID_LIMIT', error: 'Limit must be between 1 and 50.' });
  }
  const offset = (page - 1) * limit;

  const conditions = ['business_id = ?', "status != 'archived'"];
  const params = [business.id];
  if (group === 'inactive') {
    conditions.push("status = 'inactive'");
  } else if (group && group !== 'all') {
    conditions.push('LOWER(customer_group) = ?');
    params.push(group);
  }
  if (search) {
    conditions.push('(LOWER(full_name) LIKE ? OR LOWER(mobile_e164) LIKE ? OR LOWER(customer_code) LIKE ?)');
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }

  const where = conditions.join(' AND ');
  const totalRow = await db.prepare(`SELECT COUNT(*) AS total FROM customers WHERE ${where}`).get(...params);
  const rows = await db.prepare(`
    SELECT id, customer_code AS customerCode, full_name AS fullName, mobile_e164 AS mobileE164,
           email, customer_group AS customerGroup, total_purchases AS totalPurchases,
           lifetime_order_value AS lifetimeOrderValue, last_purchase_at AS lastPurchaseAt,
           status, version, created_at AS createdAt
    FROM customers WHERE ${where}
    ORDER BY created_at DESC
    LIMIT ? OFFSET ?
  `).all(...params, limit, offset);

  return res.json({
    success: true,
    data: {
      customers: rows.map((r) => ({ ...r, mobile_number_masked: maskPhone(r.mobileE164) })),
      pagination: { page, limit, total: Number(totalRow?.total || 0) },
    },
  });
};

export const createCustomer = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });

  const eligibility = await checkQrEligibility(db, req.userId).catch(() => ({ plan_id: 'free' }));
  const maxCustomers = getCustomerLimit(eligibility?.plan_id || 'free');
  const countRow = await db.prepare("SELECT COUNT(*) AS count FROM customers WHERE business_id = ? AND status != 'archived'").get(business.id);
  if (Number(countRow?.count || 0) >= maxCustomers) {
    return res.status(403).json({
      success: false,
      code: 'CUSTOMER_LIMIT_REACHED',
      error: `Your plan supports up to ${maxCustomers} customers. Upgrade to add more.`,
    });
  }

  const fullName = cleanString(req.body?.full_name || req.body?.fullName, 140);
  const countryCode = cleanString(req.body?.country_code || '+91', 8);
  const rawPhone = cleanString(req.body?.mobile_number || req.body?.mobileNumber, 24).replace(/\s+/g, '');
  const mobileE164 = rawPhone.startsWith('+') ? rawPhone : `${countryCode}${rawPhone}`;
  if (!fullName || rawPhone.replace(/\D/g, '').length < 8) {
    return res.status(400).json({ success: false, code: 'INVALID_MOBILE_NUMBER', error: 'Customer name and valid mobile number are required.' });
  }

  const existing = await db.prepare('SELECT id FROM customers WHERE business_id = ? AND mobile_e164 = ?').get(business.id, mobileE164);
  if (existing) {
    return res.status(409).json({ success: false, code: 'CUSTOMER_ALREADY_EXISTS', error: 'A customer with this mobile number already exists.', data: { id: existing.id } });
  }

  const id = randomUUID();
  const code = `CUS-${String(Number(countRow?.count || 0) + 1).padStart(3, '0')}-${randomUUID().slice(0, 3).toUpperCase()}`;
  const group = ['new', 'regular', 'vip'].includes(req.body?.customer_group) ? req.body.customer_group : 'new';
  const email = cleanString(req.body?.email || '', 160);
  const lang = cleanString(req.body?.preferred_language || 'en', 10);
  const source = cleanString(req.body?.source || 'manual', 30);
  const now = new Date().toISOString();

  await db.prepare(`
    INSERT INTO customers (id, business_id, customer_code, full_name, mobile_e164, email, preferred_language, source, customer_group, status, version, created_by, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', 1, ?, ?, ?)
  `).run(id, business.id, code, fullName, mobileE164, email, lang, source, group, req.userId, now, now);

  const consent = req.body?.marketing_consent || {};
  for (const channel of ['whatsapp', 'sms', 'email']) {
    await db.prepare('INSERT INTO customer_consents (id, customer_id, channel, purpose, is_granted, recorded_at) VALUES (?, ?, ?, \'marketing\', ?, ?)')
      .run(randomUUID(), id, channel, consent[channel] ? 1 : 0, now);
  }

  return res.status(201).json({
    success: true,
    message: 'Customer created successfully',
    data: { id, customer_code: code, full_name: fullName, mobile_verified: false, customer_group: group, status: 'active' },
  });
};

export const getCustomerDetails = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });

  const customer = await db.prepare('SELECT * FROM customers WHERE id = ? AND business_id = ?').get(req.params.id, business.id);
  if (!customer) return res.status(404).json({ success: false, code: 'CUSTOMER_NOT_FOUND', error: 'Customer not found.' });

  const notes = await db.prepare("SELECT id, note, created_at AS createdAt FROM customer_notes WHERE customer_id = ? AND (deleted_at IS NULL OR deleted_at = '') ORDER BY created_at DESC LIMIT 20").all(customer.id);
  const followups = await db.prepare('SELECT id, title, reminder_at AS reminderAt, priority, status FROM customer_followups WHERE customer_id = ? ORDER BY reminder_at ASC LIMIT 20').all(customer.id);
  const consents = await db.prepare('SELECT channel, is_granted AS isGranted FROM customer_consents WHERE customer_id = ? ORDER BY recorded_at DESC').all(customer.id);

  return res.json({
    success: true,
    data: {
      ...customer,
      notes,
      followups,
      consents: consents.map((c) => ({ channel: c.channel, isGranted: Boolean(c.isGranted) })),
    },
  });
};

export const updateCustomer = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });
  const existing = await db.prepare('SELECT * FROM customers WHERE id = ? AND business_id = ?').get(req.params.id, business.id);
  if (!existing) return res.status(404).json({ success: false, error: 'Customer not found.' });

  const fullName = cleanString(req.body?.full_name || existing.full_name, 140);
  const email = cleanString(req.body?.email ?? existing.email, 160);
  const group = ['new', 'regular', 'vip'].includes(req.body?.customer_group) ? req.body.customer_group : existing.customer_group;
  const status = ['active', 'inactive', 'archived'].includes(req.body?.status) ? req.body.status : existing.status;

  await db.prepare('UPDATE customers SET full_name = ?, email = ?, customer_group = ?, status = ?, version = version + 1, updated_at = ? WHERE id = ?')
    .run(fullName, email, group, status, new Date().toISOString(), existing.id);

  return res.json({ success: true, message: 'Customer updated.' });
};

export const addCustomerNote = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });
  const customer = await db.prepare('SELECT id FROM customers WHERE id = ? AND business_id = ?').get(req.params.id, business.id);
  if (!customer) return res.status(404).json({ success: false, error: 'Customer not found.' });

  const note = cleanString(req.body?.note, 600);
  if (!note) return res.status(400).json({ success: false, error: 'Note text is required.' });
  const id = randomUUID();
  const now = new Date().toISOString();
  await db.prepare('INSERT INTO customer_notes (id, customer_id, note, created_by, created_at) VALUES (?, ?, ?, ?, ?)').run(id, customer.id, note, req.userId, now);
  return res.status(201).json({ success: true, data: { id, note, createdAt: now } });
};

export const listFollowups = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });
  const rows = await db.prepare(`
    SELECT f.id, f.customer_id AS customerId, c.full_name AS customerName, f.title, f.description,
           f.reminder_at AS reminderAt, f.priority, f.status
    FROM customer_followups f
    JOIN customers c ON c.id = f.customer_id
    WHERE f.business_id = ?
    ORDER BY f.reminder_at ASC LIMIT 50
  `).all(business.id);
  return res.json({ success: true, data: rows });
};

export const createFollowup = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });
  const customerId = cleanString(req.body?.customer_id || req.body?.customerId, 80);
  const title = cleanString(req.body?.title, 180);
  const reminderAt = cleanString(req.body?.reminder_at || req.body?.reminderAt || new Date(Date.now() + 86_400_000).toISOString(), 40);
  if (!customerId || !title) return res.status(400).json({ success: false, error: 'Customer ID and title are required.' });

  const id = randomUUID();
  await db.prepare(`
    INSERT INTO customer_followups (id, business_id, customer_id, title, description, reminder_at, priority, status, created_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)
  `).run(id, business.id, customerId, title, cleanString(req.body?.description, 400), reminderAt, cleanString(req.body?.priority || 'normal', 20), req.userId, new Date().toISOString());

  return res.status(201).json({ success: true, data: { followup_id: id, status: 'pending', reminder_at: reminderAt } });
};

export const updateFollowupStatus = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });
  const status = ['pending', 'completed', 'cancelled'].includes(req.body?.status) ? req.body.status : 'completed';
  await db.prepare('UPDATE customer_followups SET status = ?, completed_at = ? WHERE id = ? AND business_id = ?')
    .run(status, status === 'completed' ? new Date().toISOString() : '', req.params.id, business.id);
  return res.json({ success: true, data: { id: req.params.id, status } });
};

export const listCustomerGroups = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });
  const rows = await db.prepare('SELECT id, name, group_type AS groupType, color, created_at AS createdAt FROM customer_groups WHERE business_id = ? AND is_active = 1 ORDER BY created_at DESC').all(business.id);
  return res.json({ success: true, data: rows });
};

export const createCustomerGroup = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });
  const name = cleanString(req.body?.name, 80);
  if (!name) return res.status(400).json({ success: false, error: 'Group name is required.' });
  const id = randomUUID();
  await db.prepare('INSERT INTO customer_groups (id, business_id, name, group_type, color, is_active, created_at) VALUES (?, ?, ?, \'manual\', ?, 1, ?)')
    .run(id, business.id, name, cleanString(req.body?.color || '#BEF264', 20), new Date().toISOString());
  return res.status(201).json({ success: true, data: { id, name } });
};

export const exportCustomersCsv = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });
  const rows = await db.prepare("SELECT customer_code, full_name, mobile_e164, customer_group, total_purchases, lifetime_order_value, status FROM customers WHERE business_id = ? AND status != 'archived' ORDER BY created_at DESC").all(business.id);
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [
    ['Code', 'Name', 'Mobile', 'Group', 'Purchases', 'Order Value', 'Status'].join(','),
    ...rows.map((r) => [r.customer_code, r.full_name, maskPhone(r.mobile_e164), r.customer_group, r.total_purchases, r.lifetime_order_value, r.status].map(esc).join(',')),
  ].join('\n');
  return res.json({ success: true, data: { filename: 'scanoffer-customers.csv', csv } });
};
