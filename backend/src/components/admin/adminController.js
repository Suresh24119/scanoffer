import { randomUUID, timingSafeEqual } from 'node:crypto';
import env from '../../config/env.js';
import { cleanString, parseBoolean } from '../../utils/helpers.js';
import { PLANS } from '../../config/plans.js';
import { hashAdminPassword, signAdminToken, verifyAdminPassword } from './adminAuth.js';
import { sendInvoiceEmail } from '../../service/mail/index.js';
import { sendExpoPushNotification } from '../../service/pushNotification/index.js';
import { lockBusinessNamespace } from '../../utils/databaseLocks.js';

async function notifyUserWithPush(db, userId, { title, body, data = {} }) {
  if (!userId) return;
  const nowIso = new Date().toISOString();
  const notificationId = randomUUID();
  await db.prepare(`
    INSERT INTO notifications (id, user_id, title, body, data, is_read, sent_at)
    VALUES (?, ?, ?, ?, ?, 0, ?)
  `).run(notificationId, userId, title, body, JSON.stringify({ ...data, sentAt: nowIso }), nowIso).catch(() => {});

  try {
    const tokenRows = await db.prepare('SELECT expo_push_token FROM push_tokens WHERE user_id = ?').all(userId);
    const tokens = tokenRows.map((r) => r.expo_push_token).filter(Boolean);
    if (tokens.length > 0) {
      await sendExpoPushNotification(tokens, {
        title,
        body,
        data: { ...data, notificationId, sentAt: nowIso },
      });
    }
  } catch {
    // Non-blocking push delivery
  }
}

const DEFAULT_FEATURE_FLAGS = [
  { key: 'dynamic_qr', label: 'Dynamic QR Creation', enabled: true },
  { key: 'coupons', label: 'Coupon Management', enabled: true },
  { key: 'loyalty', label: 'Loyalty & Rewards', enabled: true },
  { key: 'product_catalogue', label: 'Product Catalogue', enabled: true },
  { key: 'customer_crm', label: 'Customer CRM', enabled: true },
  { key: 'staff_management', label: 'Staff Management', enabled: true },
  { key: 'advanced_analytics', label: 'Advanced Analytics', enabled: true },
  { key: 'bulk_product_import', label: 'Bulk Product Import', enabled: true },
];

function constantTimeStringMatches(provided, expected) {
  const providedBytes = Buffer.from(String(provided || ''), 'utf8');
  const expectedBytes = Buffer.from(String(expected || ''), 'utf8');
  return expectedBytes.length > 0 && providedBytes.length === expectedBytes.length && timingSafeEqual(providedBytes, expectedBytes);
}

async function recordAudit(db, adminId, action, resourceType, resourceId, reason = '') {
  await db.prepare(`
    INSERT INTO admin_audit_logs (id, admin_id, action, resource_type, resource_id, reason, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(randomUUID(), adminId, action, resourceType, String(resourceId || ''), cleanString(reason, 300), new Date().toISOString());
}

async function ensureDefaultFlags(db) {
  const row = await db.prepare('SELECT COUNT(*) AS count FROM platform_feature_flags').get();
  if (Number(row?.count || 0) > 0) return;
  const now = new Date().toISOString();
  for (const f of DEFAULT_FEATURE_FLAGS) {
    await db.prepare(`
      INSERT INTO platform_feature_flags (id, feature_key, label, is_enabled, version, updated_by, updated_at)
      VALUES (?, ?, ?, ?, 1, 'system', ?)
    `).run(randomUUID(), f.key, f.label, f.enabled ? 1 : 0, now);
  }
}

async function ensureDefaultAdminFromEnv(db) {
  const email = cleanString(env.adminEmail, 160).toLowerCase();
  const password = String(env.adminPassword || '');
  if (!email || !password) return;

  const existing = await db.prepare('SELECT id FROM admin_users WHERE LOWER(email) = ?').get(email);
  if (existing) return;

  const fullName = cleanString(env.adminUsername || 'Super Admin', 120) || 'Super Admin';
  const now = new Date().toISOString();
  await db.prepare(`
    INSERT INTO admin_users (id, full_name, email, password_hash, role_key, status, last_login_at, created_at, updated_at)
    VALUES (?, ?, ?, ?, 'super_admin', 'active', '', ?, ?)
  `).run(randomUUID(), fullName, email, hashAdminPassword(password), now, now);
}

export const getAdminAuthStatus = async (_req, res, _next, db) => {
  await ensureDefaultAdminFromEnv(db);
  const row = await db.prepare('SELECT COUNT(*) AS count FROM admin_users').get();
  return res.json({ success: true, data: { needs_setup: Number(row?.count || 0) === 0 } });
};

export const setupInitialAdmin = async (req, res, _next, db) => {
  await ensureDefaultAdminFromEnv(db);
  if (env.nodeEnv === 'production') {
    if (!env.adminSetupToken) {
      return res.status(503).json({ success: false, code: 'ADMIN_SETUP_DISABLED', error: 'Set ADMIN_SETUP_TOKEN before using initial admin setup in production.' });
    }
    if (!constantTimeStringMatches(req.get('x-admin-setup-token'), env.adminSetupToken)) {
      return res.status(403).json({ success: false, code: 'ADMIN_SETUP_TOKEN_INVALID', error: 'A valid setup token is required.' });
    }
  }
  const fullName = cleanString(req.body?.full_name || 'Super Admin', 120);
  const email = cleanString(req.body?.email, 160).toLowerCase();
  const password = String(req.body?.password || '');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8 || Buffer.byteLength(password, 'utf8') > 1024) {
    return res.status(400).json({ success: false, error: 'Valid email and password (8–1024 bytes) are required.' });
  }
  const id = randomUUID();
  const now = new Date().toISOString();
  await db.exec('BEGIN IMMEDIATE');
  try {
    if (db.isPostgres) await db.exec('LOCK TABLE admin_users IN EXCLUSIVE MODE');
    const row = await db.prepare('SELECT COUNT(*) AS count FROM admin_users').get();
    if (Number(row?.count || 0) > 0) {
      await db.exec('ROLLBACK');
      return res.status(409).json({ success: false, error: 'Super Admin account already exists. Please log in.' });
    }
    await db.prepare(`
      INSERT INTO admin_users (id, full_name, email, password_hash, role_key, status, last_login_at, created_at, updated_at)
      VALUES (?, ?, ?, ?, 'super_admin', 'active', ?, ?, ?)
    `).run(id, fullName, email, hashAdminPassword(password), now, now, now);
    await db.exec('COMMIT');
  } catch (error) {
    await db.exec('ROLLBACK');
    throw error;
  }

  const token = signAdminToken({ id, role_key: 'super_admin' });
  return res.status(201).json({
    success: true,
    token,
    admin: { id, full_name: fullName, email, role_key: 'super_admin' },
  });
};

export const adminLogin = async (req, res, _next, db) => {
  await ensureDefaultAdminFromEnv(db);

  const rawIdentifier = cleanString(
    req.body?.email || req.body?.username || req.body?.identifier,
    160,
  ).toLowerCase();
  const password = String(req.body?.password || '');
  if (!rawIdentifier || !password || Buffer.byteLength(password, 'utf8') > 1024) {
    return res.status(400).json({ success: false, error: 'Email or username and password are required.' });
  }

  const envUsername = cleanString(env.adminUsername, 120).toLowerCase();
  const envEmail = cleanString(env.adminEmail, 160).toLowerCase();
  const lookupEmail = envUsername && envEmail && rawIdentifier === envUsername ? envEmail : rawIdentifier;

  const admin = await db.prepare('SELECT * FROM admin_users WHERE LOWER(email) = ?').get(lookupEmail);
  const matchesEnvRoot = Boolean(
    envEmail &&
    env.adminPassword &&
    lookupEmail === envEmail &&
    constantTimeStringMatches(password, env.adminPassword),
  );

  if (!admin) {
    return res.status(401).json({ success: false, error: 'Invalid admin credentials.' });
  }

  let passwordValid = verifyAdminPassword(password, admin.password_hash);
  if (!passwordValid && matchesEnvRoot) {
    // Keep the .env root admin account usable even if an older hash was stored in admin_users.
    await db
      .prepare('UPDATE admin_users SET password_hash = ?, updated_at = ? WHERE id = ?')
      .run(hashAdminPassword(password), new Date().toISOString(), admin.id);
    passwordValid = true;
  }

  if (!passwordValid) {
    return res.status(401).json({ success: false, error: 'Invalid admin credentials.' });
  }
  if (admin.status !== 'active') {
    return res.status(403).json({ success: false, error: 'This administrator account is suspended.' });
  }
  const now = new Date().toISOString();
  await db.prepare('UPDATE admin_users SET last_login_at = ?, updated_at = ? WHERE id = ?').run(now, now, admin.id);
  const token = signAdminToken(admin);
  return res.json({
    success: true,
    token,
    admin: {
      id: admin.id,
      full_name: admin.full_name,
      email: admin.email,
      role_key: admin.role_key,
      is_root: admin.role_key === 'super_admin',
    },
  });
};

export const getAdminMe = async (req, res, _next, db) => {
  const admin = await db.prepare('SELECT id, full_name, email, role_key, status, last_login_at FROM admin_users WHERE id = ?').get(req.adminId);
  if (!admin || admin.status !== 'active') return res.status(403).json({ success: false, error: 'Admin account unavailable.' });
  return res.json({
    success: true,
    data: { ...admin, is_root: admin.role_key === 'super_admin' },
  });
};

export const getDashboard = async (_req, res, _next, db) => {
  const merchantsRow = await db.prepare(`
    SELECT
      COUNT(*) AS totalMerchants,
      SUM(CASE WHEN COALESCE(status, 'active') = 'active' THEN 1 ELSE 0 END) AS activeMerchants,
      SUM(CASE WHEN status = 'suspended' THEN 1 ELSE 0 END) AS suspendedMerchants
    FROM users
  `).get();
  const bizRow = await db.prepare('SELECT COUNT(*) AS totalBusinesses FROM business_profiles').get();
  const qrRow = await db.prepare(`
    SELECT
      COUNT(*) AS totalQrCodes,
      SUM(CASE WHEN status = 'active' AND is_archived = 0 AND COALESCE(moderation_status, 'active') = 'active' THEN 1 ELSE 0 END) AS activeQrCodes,
      SUM(CASE WHEN moderation_status = 'blocked' THEN 1 ELSE 0 END) AS blockedQrCodes
    FROM qr_codes
  `).get();
  const scansRow = await db.prepare('SELECT COUNT(*) AS totalScans FROM scan_events').get();
  const subsRow = await db.prepare("SELECT COUNT(*) AS paidSubscribers FROM subscriptions WHERE status = 'active' AND plan_id != 'free'").get().catch(() => ({ paidSubscribers: 0 }));
  const paymentsRow = await db.prepare("SELECT COALESCE(SUM(amount_paise), 0) AS grossPaise FROM payments WHERE status = 'paid'").get().catch(() => ({ grossPaise: 0 }));
  const ticketsRow = await db.prepare("SELECT COUNT(*) AS openTickets FROM support_tickets WHERE status = 'open'").get().catch(() => ({ openTickets: 0 }));
  const menusRow = await db.prepare('SELECT COUNT(*) AS totalMenus FROM menus').get().catch(() => ({ totalMenus: 0 }));
  const productsRow = await db.prepare('SELECT COUNT(*) AS totalProducts FROM products').get().catch(() => ({ totalProducts: 0 }));
  const customersRow = await db.prepare('SELECT COUNT(*) AS totalCustomers FROM customers').get().catch(() => ({ totalCustomers: 0 }));

  const subDist = await db.prepare(`
    SELECT COALESCE(plan_id, 'free') AS plan, COUNT(*) AS count
    FROM subscriptions
    WHERE status = 'active'
    GROUP BY COALESCE(plan_id, 'free')
  `).all().catch(() => []);

  const recentMerchants = await db.prepare(`
    SELECT u.id, u.full_name AS fullName, u.email, COALESCE(u.status, 'active') AS status,
           COALESCE(s.plan_id, 'free') AS plan,
           (SELECT b.business_name FROM business_profiles b WHERE b.user_id = u.id LIMIT 1) AS businessName,
           u.created_at AS createdAt
    FROM users u
    LEFT JOIN subscriptions s ON s.user_id = u.id AND s.status = 'active'
    ORDER BY u.created_at DESC
    LIMIT 6
  `).all();

  const recentQrs = await db.prepare(`
    SELECT q.id, q.slug AS publicId, q.title, q.status, COALESCE(q.moderation_status, 'active') AS moderationStatus,
           COALESCE(c.content_type, 'offer') AS contentType, b.business_name AS businessName,
           u.email AS ownerEmail, u.full_name AS ownerName,
           (SELECT COUNT(*) FROM scan_events s WHERE s.qr_code_id = q.id) AS totalScans,
           q.created_at AS createdAt
    FROM qr_codes q
    JOIN business_profiles b ON b.id = q.business_id
    LEFT JOIN users u ON u.id = b.user_id
    LEFT JOIN qr_contents c ON c.qr_id = q.id
    ORDER BY q.created_at DESC
    LIMIT 10
  `).all();

  return res.json({
    success: true,
    data: {
      total_merchants: Number(merchantsRow?.totalMerchants ?? merchantsRow?.totalmerchants ?? 0),
      active_merchants: Number(merchantsRow?.activeMerchants ?? merchantsRow?.activemerchants ?? 0),
      suspended_merchants: Number(merchantsRow?.suspendedMerchants ?? merchantsRow?.suspendedmerchants ?? 0),
      paid_subscribers: Number(subsRow?.paidSubscribers ?? subsRow?.paidsubscribers ?? 0),
      total_businesses: Number(bizRow?.totalBusinesses ?? bizRow?.totalbusinesses ?? 0),
      total_qr_codes: Number(qrRow?.totalQrCodes ?? qrRow?.totalqrcodes ?? 0),
      total_menus: Number(menusRow?.totalMenus ?? menusRow?.totalmenus ?? 0),
      total_products: Number(productsRow?.totalProducts ?? productsRow?.totalproducts ?? 0),
      total_customers: Number(customersRow?.totalCustomers ?? customersRow?.totalcustomers ?? 0),
      active_qr_codes: Number(qrRow?.activeQrCodes ?? qrRow?.activeqrcodes ?? 0),
      blocked_qr_codes: Number(qrRow?.blockedQrCodes ?? qrRow?.blockedqrcodes ?? 0),
      period_qr_visits: Number(scansRow?.totalScans ?? scansRow?.totalscans ?? 0),
      finance: {
        currency: 'INR',
        gross_collections: Math.round(Number(paymentsRow?.grossPaise ?? paymentsRow?.grosspaise ?? 0) / 100),
      },
      open_support_tickets: Number(ticketsRow?.openTickets ?? ticketsRow?.opentickets ?? 0),
      subscription_distribution: subDist,
      recent_merchants: recentMerchants,
      recent_qrs: recentQrs,
    },
  });
};

export const listMerchants = async (req, res, _next, db) => {
  const search = cleanString(req.query?.search, 100).toLowerCase();
  const where = search ? "WHERE LOWER(u.full_name) LIKE ? OR LOWER(u.email) LIKE ? OR LOWER(u.phone) LIKE ?" : '';
  const params = search ? [`%${search}%`, `%${search}%`, `%${search}%`] : [];
  const rows = await db.prepare(`
    SELECT u.id, u.full_name AS fullName, u.email, u.phone,
           COALESCE(u.status, 'active') AS status, COALESCE(s.plan_id, 'free') AS plan,
           (SELECT COUNT(*) FROM business_profiles b WHERE b.user_id = u.id) AS businessCount,
           (SELECT COUNT(*) FROM qr_codes q JOIN business_profiles b ON b.id = q.business_id WHERE b.user_id = u.id AND q.is_archived = 0) AS qrCount,
           u.created_at AS createdAt
    FROM users u
    LEFT JOIN subscriptions s ON s.user_id = u.id AND s.status = 'active'
    ${where}
    ORDER BY u.created_at DESC
    LIMIT 100
  `).all(...params);
  return res.json({ success: true, data: rows });
};

export const updateMerchantStatus = async (req, res, _next, db) => {
  const status = req.body?.status === 'suspended' ? 'suspended' : 'active';
  const reason = cleanString(req.body?.reason || `Admin set status to ${status}`, 300);
  const user = await db.prepare('SELECT id FROM users WHERE id = ?').get(req.params.id);
  if (!user) return res.status(404).json({ success: false, error: 'Merchant not found.' });

  await db.prepare('UPDATE users SET status = ? WHERE id = ?').run(status, user.id);
  await recordAudit(db, req.adminId, `merchant.${status}`, 'user', user.id, reason);

  return res.json({
    success: true,
    data: { merchant_id: user.id, status, public_qr_status_changed: false },
  });
};

export const listPlatformQrs = async (_req, res, _next, db) => {
  const rows = await db.prepare(`
    SELECT q.id, q.slug AS publicId, q.title, q.status, COALESCE(q.moderation_status, 'active') AS moderationStatus,
           COALESCE(c.content_type, 'offer') AS contentType,
           COALESCE(c.destination, '') AS destination,
           COALESCE(c.description, '') AS description,
           b.business_name AS businessName,
           u.email AS ownerEmail, u.full_name AS ownerName,
           (SELECT COUNT(*) FROM scan_events s WHERE s.qr_code_id = q.id) AS totalScans,
           q.created_at AS createdAt
    FROM qr_codes q
    JOIN business_profiles b ON b.id = q.business_id
    LEFT JOIN users u ON u.id = b.user_id
    LEFT JOIN qr_contents c ON c.qr_id = q.id
    ORDER BY q.created_at DESC
    LIMIT 100
  `).all();
  return res.json({ success: true, data: rows });
};

export const blockQr = async (req, res, _next, db) => {
  const reason = cleanString(req.body?.reason || 'Blocked by admin. Please update your plan or contact support.', 300);
  const qr = await db.prepare(`
    SELECT q.id, q.title, b.user_id AS userId
    FROM qr_codes q
    JOIN business_profiles b ON b.id = q.business_id
    WHERE q.id = ?
  `).get(req.params.id);
  if (!qr) return res.status(404).json({ success: false, error: 'QR code not found.' });

  const now = new Date().toISOString();
  await db.prepare("UPDATE qr_codes SET moderation_status = 'blocked' WHERE id = ?").run(qr.id);
  await db.prepare(`
    INSERT INTO qr_moderation_cases (id, qr_code_id, reason_code, description, status, reviewed_by, created_at, resolved_at)
    VALUES (?, ?, 'policy_violation', ?, 'resolved', ?, ?, ?)
  `).run(randomUUID(), qr.id, reason, req.adminId, now, now);

  if (qr.userId) {
    await notifyUserWithPush(db, qr.userId, {
      title: 'QR Code Blocked — Action Required',
      body: `Your QR code "${qr.title}" was blocked: ${reason}. Please update your plan to restore it.`,
      data: { qrId: qr.id, type: 'qr_blocked' },
    });
  }

  await recordAudit(db, req.adminId, 'qr.blocked', 'qr_code', qr.id, reason);

  return res.json({ success: true, data: { qr_id: qr.id, moderation_status: 'blocked' } });
};

export const unblockQr = async (req, res, _next, db) => {
  const qr = await db.prepare('SELECT id FROM qr_codes WHERE id = ?').get(req.params.id);
  if (!qr) return res.status(404).json({ success: false, error: 'QR code not found.' });

  await db.prepare("UPDATE qr_codes SET moderation_status = 'active' WHERE id = ?").run(qr.id);
  await recordAudit(db, req.adminId, 'qr.unblocked', 'qr_code', qr.id, 'Restored by admin');
  return res.json({ success: true, data: { qr_id: qr.id, moderation_status: 'active' } });
};

export const createPlatformQr = async (req, res, _next, db) => {
  const businessId = cleanString(req.body?.businessId || req.body?.business_id, 80);
  const title = cleanString(req.body?.title, 150);
  const contentType = cleanString(req.body?.contentType || req.body?.content_type || 'offer', 40) || 'offer';
  const destination = cleanString(req.body?.destination || '', 500);
  const description = cleanString(req.body?.description || '', 400);

  if (!businessId || !title) {
    return res.status(400).json({ success: false, error: 'Business and QR title are required.' });
  }
  const biz = await db.prepare('SELECT id FROM business_profiles WHERE id = ?').get(businessId);
  if (!biz) return res.status(404).json({ success: false, error: 'Business not found.' });

  const id = randomUUID();
  const slug = `qr-${randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();

  await db.prepare(`
    INSERT INTO qr_codes (id, business_id, title, slug, status, is_archived, moderation_status, created_at)
    VALUES (?, ?, ?, ?, 'active', 0, 'active', ?)
  `).run(id, businessId, title, slug, now);

  await db.prepare(`
    INSERT INTO qr_contents (qr_id, content_type, destination, description, is_dynamic, content_version, content_json, updated_at)
    VALUES (?, ?, ?, ?, 1, 1, '{}', ?)
  `).run(id, contentType, destination, description, now);

  await recordAudit(db, req.adminId, 'qr.created', 'qr_code', id, title);
  return res.status(201).json({ success: true, data: { id, publicId: slug, title, contentType } });
};

export const updatePlatformQr = async (req, res, _next, db) => {
  const qr = await db.prepare('SELECT id FROM qr_codes WHERE id = ?').get(req.params.id);
  if (!qr) return res.status(404).json({ success: false, error: 'QR code not found.' });

  const title = cleanString(req.body?.title, 150);
  const contentType = cleanString(req.body?.contentType || 'offer', 40) || 'offer';
  const destination = cleanString(req.body?.destination || '', 500);
  const description = cleanString(req.body?.description || '', 400);
  if (!title) return res.status(400).json({ success: false, error: 'QR title is required.' });

  const now = new Date().toISOString();
  await db.prepare('UPDATE qr_codes SET title = ? WHERE id = ?').run(title, qr.id);
  await db.prepare('UPDATE qr_contents SET content_type = ?, destination = ?, description = ?, updated_at = ? WHERE qr_id = ?').run(
    contentType,
    destination,
    description,
    now,
    qr.id,
  );
  await recordAudit(db, req.adminId, 'qr.updated', 'qr_code', qr.id, title);
  return res.json({ success: true, data: { id: qr.id, title, contentType, destination, description } });
};

export const deletePlatformQr = async (req, res, _next, db) => {
  const qr = await db.prepare('SELECT id, title FROM qr_codes WHERE id = ?').get(req.params.id);
  if (!qr) return res.status(404).json({ success: false, error: 'QR code not found.' });
  await db.prepare('DELETE FROM qr_codes WHERE id = ?').run(qr.id);
  await recordAudit(db, req.adminId, 'qr.deleted', 'qr_code', qr.id, qr.title);
  return res.json({ success: true });
};

export const listPlatformMenus = async (req, res, _next, db) => {
  const search = cleanString(req.query?.search, 100).toLowerCase();
  const where = search
    ? 'WHERE LOWER(m.name) LIKE ? OR LOWER(b.business_name) LIKE ? OR LOWER(u.email) LIKE ?'
    : '';
  const params = search ? [`%${search}%`, `%${search}%`, `%${search}%`] : [];
  const rows = await db.prepare(`
    SELECT m.id, m.name, m.description, m.currency, m.language, m.status, m.qr_code_id AS qrCodeId,
           b.business_name AS businessName, u.email AS ownerEmail,
           (SELECT COUNT(*) FROM menu_categories mc WHERE mc.menu_id = m.id) AS categoryCount,
           (SELECT COUNT(*) FROM menu_items mi WHERE mi.menu_id = m.id) AS itemCount,
           m.created_at AS createdAt
    FROM menus m
    JOIN business_profiles b ON b.id = m.business_id
    LEFT JOIN users u ON u.id = b.user_id
    ${where}
    ORDER BY m.created_at DESC
    LIMIT 100
  `).all(...params).catch(() => []);
  return res.json({ success: true, data: rows });
};

export const updateMenuStatus = async (req, res, _next, db) => {
  const status = req.body?.status === 'inactive' ? 'inactive' : 'active';
  const menu = await db.prepare('SELECT id FROM menus WHERE id = ?').get(req.params.id);
  if (!menu) return res.status(404).json({ success: false, error: 'Menu not found.' });
  await db.prepare('UPDATE menus SET status = ?, updated_at = ? WHERE id = ?').run(status, new Date().toISOString(), menu.id);
  await recordAudit(db, req.adminId, `menu.${status}`, 'menu', menu.id);
  return res.json({ success: true, data: { id: menu.id, status } });
};

export const createPlatformMenu = async (req, res, _next, db) => {
  const businessId = cleanString(req.body?.businessId || req.body?.business_id, 80);
  const name = cleanString(req.body?.name, 140);
  const description = cleanString(req.body?.description || '', 400);
  const currency = cleanString(req.body?.currency || 'INR', 10).toUpperCase() || 'INR';

  if (!businessId || !name) {
    return res.status(400).json({ success: false, error: 'Business and menu name are required.' });
  }
  const biz = await db.prepare('SELECT id FROM business_profiles WHERE id = ?').get(businessId);
  if (!biz) return res.status(404).json({ success: false, error: 'Business not found.' });

  const id = randomUUID();
  const now = new Date().toISOString();
  await db.prepare(`
    INSERT INTO menus (id, business_id, name, description, currency, language, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, 'en', 'active', ?, ?)
  `).run(id, businessId, name, description, currency, now, now);

  await db.prepare(`
    INSERT INTO menu_categories (id, menu_id, name, description, sort_order, is_active, created_at)
    VALUES (?, ?, 'Popular', 'Recommended dishes', 1, 1, ?)
  `).run(randomUUID(), id, now);

  await recordAudit(db, req.adminId, 'menu.created', 'menu', id, name);
  return res.status(201).json({ success: true, data: { id, name, businessId } });
};

export const listMenuItemsForAdmin = async (req, res, _next, db) => {
  const menu = await db.prepare('SELECT id, name, currency FROM menus WHERE id = ?').get(req.params.id);
  if (!menu) return res.status(404).json({ success: false, error: 'Menu not found.' });
  const categories = await db.prepare('SELECT id, name FROM menu_categories WHERE menu_id = ? ORDER BY sort_order ASC').all(menu.id);
  const items = await db.prepare(`
    SELECT i.id, i.name, i.description, i.price, i.sale_price AS salePrice, i.food_type AS foodType,
           i.is_available AS isAvailable, c.name AS categoryName
    FROM menu_items i
    LEFT JOIN menu_categories c ON c.id = i.category_id
    WHERE i.menu_id = ?
    ORDER BY i.sort_order ASC, i.created_at DESC
  `).all(menu.id);
  return res.json({ success: true, data: { menu, categories, items } });
};

export const addMenuItemForAdmin = async (req, res, _next, db) => {
  const menu = await db.prepare('SELECT id FROM menus WHERE id = ?').get(req.params.id);
  if (!menu) return res.status(404).json({ success: false, error: 'Menu not found.' });

  const name = cleanString(req.body?.name, 150);
  const price = Number(req.body?.price ?? 0);
  const salePriceRaw = req.body?.salePrice ?? req.body?.sale_price;
  const salePrice = salePriceRaw !== undefined && salePriceRaw !== null && salePriceRaw !== '' ? Number(salePriceRaw) : null;
  const foodType = ['veg', 'non_veg', 'vegan', 'egg'].includes(req.body?.foodType) ? req.body.foodType : 'veg';
  const categoryName = cleanString(req.body?.categoryName || 'Popular', 80) || 'Popular';
  const description = cleanString(req.body?.description || '', 400);

  if (!name || !Number.isFinite(price) || price < 0) {
    return res.status(400).json({ success: false, error: 'Valid item name and price are required.' });
  }

  let category = await db.prepare('SELECT id FROM menu_categories WHERE menu_id = ? AND LOWER(name) = ?').get(menu.id, categoryName.toLowerCase());
  const now = new Date().toISOString();
  if (!category) {
    const catId = randomUUID();
    await db.prepare('INSERT INTO menu_categories (id, menu_id, name, description, sort_order, is_active, created_at) VALUES (?, ?, ?, ?, 1, 1, ?)').run(catId, menu.id, categoryName, '', now);
    category = { id: catId };
  }

  const itemId = randomUUID();
  await db.prepare(`
    INSERT INTO menu_items (
      id, menu_id, category_id, name, description, price, sale_price, food_type,
      image_url, is_available, is_bestseller, variants_json, addons_json, sort_order, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, '', 1, 0, '[]', '[]', 1, ?, ?)
  `).run(itemId, menu.id, category.id, name, description, price, salePrice, foodType, now, now);

  await recordAudit(db, req.adminId, 'menu_item.created', 'menu_item', itemId, name);
  return res.status(201).json({ success: true, data: { id: itemId, name, price, foodType } });
};

export const listPlatformProducts = async (req, res, _next, db) => {
  const search = cleanString(req.query?.search, 100).toLowerCase();
  const where = search
    ? 'WHERE LOWER(p.name) LIKE ? OR LOWER(p.category) LIKE ? OR LOWER(b.business_name) LIKE ?'
    : '';
  const params = search ? [`%${search}%`, `%${search}%`, `%${search}%`] : [];
  const rows = await db.prepare(`
    SELECT p.id, p.name, p.description, p.price, p.sale_price AS salePrice, p.category, p.stock,
           p.is_available AS isAvailable, b.business_name AS businessName, u.email AS ownerEmail,
           p.created_at AS createdAt
    FROM products p
    JOIN business_profiles b ON b.id = p.business_id
    LEFT JOIN users u ON u.id = b.user_id
    ${where}
    ORDER BY p.created_at DESC
    LIMIT 100
  `).all(...params).catch(() => []);
  return res.json({
    success: true,
    data: rows.map((r) => ({ ...r, isAvailable: Boolean(r.isAvailable ?? r.isavailable) })),
  });
};

export const toggleProductAvailability = async (req, res, _next, db) => {
  const product = await db.prepare('SELECT id, is_available FROM products WHERE id = ?').get(req.params.id);
  if (!product) return res.status(404).json({ success: false, error: 'Product not found.' });
  const nextVal = req.body?.is_available !== undefined
    ? parseBoolean(req.body.is_available, Boolean(product.is_available))
    : !Boolean(product.is_available);
  await db.prepare('UPDATE products SET is_available = ? WHERE id = ?').run(nextVal ? 1 : 0, product.id);
  await recordAudit(db, req.adminId, nextVal ? 'product.enabled' : 'product.disabled', 'product', product.id);
  return res.json({ success: true, data: { id: product.id, isAvailable: nextVal } });
};

export const createPlatformProduct = async (req, res, _next, db) => {
  const businessId = cleanString(req.body?.businessId || req.body?.business_id, 80);
  const name = cleanString(req.body?.name, 160);
  const category = cleanString(req.body?.category || 'General', 80) || 'General';
  const description = cleanString(req.body?.description || '', 500);
  const price = Number(req.body?.price ?? 0);
  const salePriceRaw = req.body?.salePrice ?? req.body?.sale_price;
  const salePrice = salePriceRaw !== undefined && salePriceRaw !== null && salePriceRaw !== '' ? Number(salePriceRaw) : price;
  const stock = Math.max(0, Math.trunc(Number(req.body?.stock ?? 0)));
  const sku = cleanString(req.body?.sku || `SKU-${randomUUID().slice(0, 6).toUpperCase()}`, 80).toUpperCase();

  if (!businessId || !name || !Number.isFinite(price) || price < 0) {
    return res.status(400).json({ success: false, error: 'Business, product name, and valid price are required.' });
  }
  const biz = await db.prepare('SELECT id FROM business_profiles WHERE id = ?').get(businessId);
  if (!biz) return res.status(404).json({ success: false, error: 'Business not found.' });

  const id = randomUUID();
  const now = new Date().toISOString();
  const mrpMinor = Math.round(price * 100);
  const sellingMinor = Math.round(salePrice * 100);
  let duplicateSku = false;
  await db.exec('BEGIN IMMEDIATE');
  try {
    await lockBusinessNamespace(db, businessId, 'catalogue-identifiers');
    duplicateSku = Boolean(await db.prepare(`
      SELECT id FROM products WHERE business_id=? AND LOWER(sku)=LOWER(?) AND is_archived=0
      UNION ALL SELECT v.id FROM product_variants v JOIN products p ON p.id=v.product_id
        WHERE p.business_id=? AND p.is_archived=0 AND v.is_active=1 AND LOWER(v.sku)=LOWER(?)
      LIMIT 1
    `).get(businessId, sku, businessId, sku));
    if (duplicateSku) {
      await db.exec('ROLLBACK');
      return res.status(409).json({ success: false, code: 'DUPLICATE_SKU', error: 'A product with this SKU already exists.' });
    }
    await db.prepare(`
      INSERT INTO products (
        id, business_id, name, sku, description, price, sale_price, category,
        stock, image_url, is_available, mrp_minor, selling_price_minor, currency,
        status, version, is_archived, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '', 1, ?, ?, 'INR', 'published', 1, 0, ?, ?)
    `).run(id, businessId, name, sku, description, price, salePrice, category, stock, mrpMinor, sellingMinor, now, now);

    await recordAudit(db, req.adminId, 'product.created', 'product', id, name);
    await db.exec('COMMIT');
  } catch (error) {
    await db.exec('ROLLBACK').catch(() => {});
    throw error;
  }
  return res.status(201).json({ success: true, data: { id, name, sku, price, salePrice } });
};

export const listPlatformCustomers = async (req, res, _next, db) => {
  const search = cleanString(req.query?.search, 100).toLowerCase();
  const where = search
    ? 'WHERE LOWER(c.full_name) LIKE ? OR LOWER(c.mobile_e164) LIKE ? OR LOWER(c.email) LIKE ? OR LOWER(b.business_name) LIKE ?'
    : '';
  const params = search ? [`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`] : [];
  const rows = await db.prepare(`
    SELECT c.id, c.customer_code AS customerCode, c.full_name AS fullName, c.mobile_e164 AS mobile,
           c.email, c.customer_group AS customerGroup, c.total_purchases AS totalPurchases,
           c.lifetime_order_value AS lifetimeValue, c.status,
           b.business_name AS businessName, u.email AS ownerEmail, c.created_at AS createdAt
    FROM customers c
    JOIN business_profiles b ON b.id = c.business_id
    LEFT JOIN users u ON u.id = b.user_id
    ${where}
    ORDER BY c.created_at DESC
    LIMIT 100
  `).all(...params).catch(() => []);
  return res.json({ success: true, data: rows });
};

export const updateCustomerStatus = async (req, res, _next, db) => {
  const status = req.body?.status === 'inactive' ? 'inactive' : 'active';
  const customer = await db.prepare('SELECT id FROM customers WHERE id = ?').get(req.params.id);
  if (!customer) return res.status(404).json({ success: false, error: 'Customer not found.' });
  await db.prepare('UPDATE customers SET status = ?, updated_at = ? WHERE id = ?').run(status, new Date().toISOString(), customer.id);
  await recordAudit(db, req.adminId, `customer.${status}`, 'customer', customer.id);
  return res.json({ success: true, data: { id: customer.id, status } });
};

export const listPlans = async (_req, res) => {
  return res.json({ success: true, data: Object.values(PLANS) });
};

export const listPayments = async (_req, res, _next, db) => {
  const rows = await db.prepare(`
    SELECT p.id, p.user_id AS userId, u.email AS merchantEmail, p.plan_id AS planId,
           ROUND(p.amount_paise / 100.0, 2) AS amount, p.currency, p.provider, p.status, p.paid_at AS createdAt
    FROM payments p
    LEFT JOIN users u ON u.id = p.user_id
    ORDER BY p.paid_at DESC
    LIMIT 100
  `).all().catch(() => []);
  return res.json({ success: true, data: rows });
};

export const listSupportTickets = async (_req, res, _next, db) => {
  const rows = await db.prepare(`
    SELECT t.id, t.user_id AS userId, u.email AS merchantEmail, t.subject, t.message, t.status, t.created_at AS createdAt
    FROM support_tickets t
    LEFT JOIN users u ON u.id = t.user_id
    ORDER BY t.created_at DESC
    LIMIT 100
  `).all().catch(() => []);
  return res.json({ success: true, data: rows });
};

export const updateSupportTicketStatus = async (req, res, _next, db) => {
  const status = ['open', 'in_progress', 'resolved', 'closed'].includes(req.body?.status) ? req.body.status : 'resolved';
  await db.prepare('UPDATE support_tickets SET status = ? WHERE id = ?').run(status, req.params.id);
  await recordAudit(db, req.adminId, `support.${status}`, 'support_ticket', req.params.id);
  return res.json({ success: true, data: { id: req.params.id, status } });
};

export const listFeatureFlags = async (_req, res, _next, db) => {
  await ensureDefaultFlags(db);
  const rows = await db.prepare('SELECT id, feature_key AS featureKey, label, is_enabled AS isEnabled, version, updated_at AS updatedAt FROM platform_feature_flags ORDER BY feature_key ASC').all();
  return res.json({ success: true, data: rows.map((r) => ({ ...r, isEnabled: Boolean(r.isEnabled) })) });
};

export const toggleFeatureFlag = async (req, res, _next, db) => {
  const flag = await db.prepare('SELECT * FROM platform_feature_flags WHERE id = ?').get(req.params.id);
  if (!flag) return res.status(404).json({ success: false, error: 'Feature flag not found.' });
  const nextEnabled = req.body?.is_enabled !== undefined
    ? parseBoolean(req.body.is_enabled, Boolean(flag.is_enabled))
    : !Boolean(flag.is_enabled);
  const nextVersion = Number(flag.version || 1) + 1;
  await db.prepare('UPDATE platform_feature_flags SET is_enabled = ?, version = ?, updated_by = ?, updated_at = ? WHERE id = ?')
    .run(nextEnabled ? 1 : 0, nextVersion, req.adminId, new Date().toISOString(), flag.id);
  await recordAudit(db, req.adminId, `feature_flag.${nextEnabled ? 'enabled' : 'disabled'}`, 'feature_flag', flag.feature_key);
  return res.json({ success: true, data: { id: flag.id, isEnabled: nextEnabled, version: nextVersion } });
};

export const listAuditLogs = async (_req, res, _next, db) => {
  const rows = await db.prepare(`
    SELECT l.id, l.action, l.resource_type AS resourceType, l.resource_id AS resourceId, l.reason, l.created_at AS createdAt,
           a.email AS adminEmail
    FROM admin_audit_logs l
    LEFT JOIN admin_users a ON a.id = l.admin_id
    ORDER BY l.created_at DESC
    LIMIT 100
  `).all();
  return res.json({ success: true, data: rows });
};

export const getSystemHealth = async (_req, res, _next, db) => {
  const started = Date.now();
  await db.prepare('SELECT 1 AS ok').get();
  const dbLatencyMs = Date.now() - started;
  return res.json({
    success: true,
    data: {
      status: 'operational',
      api_uptime_seconds: Math.round(process.uptime()),
      db_latency_ms: dbLatencyMs,
      timestamp: new Date().toISOString(),
    },
  });
};

export const getMerchantDetails = async (req, res, _next, db) => {
  const user = await db.prepare(`
    SELECT id, full_name AS fullName, email, phone,
           COALESCE(status, 'active') AS status, created_at AS createdAt
    FROM users WHERE id = ?
  `).get(req.params.id);
  if (!user) return res.status(404).json({ success: false, error: 'Merchant not found.' });

  const businesses = await db.prepare('SELECT id, business_name AS name, category, location, created_at AS createdAt FROM business_profiles WHERE user_id = ?').all(user.id);
  const sub = await db.prepare("SELECT plan_id AS plan, status, billing_cycle AS billingInterval, expires_at AS periodEnd FROM subscriptions WHERE user_id = ? ORDER BY updated_at DESC LIMIT 1").get(user.id).catch(() => null);
  const qrCodes = await db.prepare(`
    SELECT q.id, q.slug AS publicId, q.title, q.status, COALESCE(q.moderation_status, 'active') AS moderationStatus,
           b.business_name AS businessName,
           (SELECT COUNT(*) FROM scan_events s WHERE s.qr_code_id = q.id) AS totalScans
    FROM qr_codes q
    JOIN business_profiles b ON b.id = q.business_id
    WHERE b.user_id = ? AND q.is_archived = 0
    ORDER BY q.created_at DESC
    LIMIT 25
  `).all(user.id).catch(() => []);
  const menuCountRow = await db.prepare('SELECT COUNT(*) AS count FROM menus m JOIN business_profiles b ON b.id = m.business_id WHERE b.user_id = ?').get(user.id).catch(() => ({ count: 0 }));
  const productCountRow = await db.prepare('SELECT COUNT(*) AS count FROM products p JOIN business_profiles b ON b.id = p.business_id WHERE b.user_id = ?').get(user.id).catch(() => ({ count: 0 }));
  const customerCountRow = await db.prepare('SELECT COUNT(*) AS count FROM customers c JOIN business_profiles b ON b.id = c.business_id WHERE b.user_id = ?').get(user.id).catch(() => ({ count: 0 }));
  const menus = await db.prepare('SELECT m.id, m.name, m.currency, m.status, b.business_name AS businessName FROM menus m JOIN business_profiles b ON b.id = m.business_id WHERE b.user_id = ? ORDER BY m.created_at DESC LIMIT 20').all(user.id).catch(() => []);
  const products = await db.prepare('SELECT p.id, p.name, p.price, p.sale_price AS salePrice, p.stock, p.category, p.is_available AS isAvailable FROM products p JOIN business_profiles b ON b.id = p.business_id WHERE b.user_id = ? ORDER BY p.created_at DESC LIMIT 20').all(user.id).catch(() => []);
  const coupons = await db.prepare('SELECT c.id, c.code, c.discount_type AS discountType, c.discount_value AS discountValue, c.used_count AS usedCount, c.max_redemptions AS maxRedemptions, c.is_active AS isActive FROM coupons c JOIN business_profiles b ON b.id = c.business_id WHERE b.user_id = ? ORDER BY c.created_at DESC LIMIT 20').all(user.id).catch(() => []);
  const customers = await db.prepare('SELECT c.id, c.full_name AS fullName, c.mobile_e164 AS mobile, c.email, c.customer_group AS customerGroup, c.total_purchases AS totalPurchases FROM customers c JOIN business_profiles b ON b.id = c.business_id WHERE b.user_id = ? ORDER BY c.created_at DESC LIMIT 20').all(user.id).catch(() => []);
  const offers = await db.prepare('SELECT o.id, o.title, o.status, b.business_name AS businessName, o.created_at AS createdAt FROM offers o JOIN business_profiles b ON b.id = o.business_id WHERE b.user_id = ? ORDER BY o.created_at DESC LIMIT 20').all(user.id).catch(() => []);
  const loyaltyPrograms = await db.prepare('SELECT l.id, l.name, l.reward_type AS rewardType, l.required_stamps AS requiredStamps, l.is_active AS isActive FROM loyalty_programs l JOIN business_profiles b ON b.id = l.business_id WHERE b.user_id = ? ORDER BY l.created_at DESC LIMIT 20').all(user.id).catch(() => []);
  const staff = await db.prepare('SELECT bm.id, u2.full_name AS fullName, u2.email, bm.role_key AS roleKey, bm.membership_status AS status FROM business_members bm JOIN business_profiles b ON b.id = bm.business_id JOIN users u2 ON u2.id = bm.user_id WHERE b.user_id = ? ORDER BY bm.created_at DESC LIMIT 20').all(user.id).catch(() => []);
  const scanHistory = await db.prepare('SELECT id, qr_type AS qrType, public_id AS publicId, label, source, result_status AS resultStatus, scanned_at AS scannedAt FROM merchant_scan_history WHERE user_id = ? ORDER BY scanned_at DESC LIMIT 20').all(user.id).catch(() => []);
  const notifications = await db.prepare('SELECT id, title, body, is_read AS isRead, sent_at AS createdAt FROM notifications WHERE user_id = ? ORDER BY sent_at DESC LIMIT 20').all(user.id).catch(() => []);
  const payments = await db.prepare('SELECT id, plan_id AS planId, ROUND(amount_paise / 100.0, 2) AS amount, provider, status, paid_at AS paidAt FROM payments WHERE user_id = ? ORDER BY paid_at DESC LIMIT 20').all(user.id).catch(() => []);

  return res.json({
    success: true,
    data: {
      merchant_id: user.id,
      full_name: user.fullName,
      email: user.email,
      phone: user.phone,
      status: user.status,
      created_at: user.createdAt,
      subscription: sub || { plan: 'free', status: 'active', billingInterval: 'monthly' },
      businesses,
      qr_codes: qrCodes,
      qr_used: qrCodes.length,
      menu_count: Number(menuCountRow?.count || 0),
      product_count: Number(productCountRow?.count || 0),
      customer_count: Number(customerCountRow?.count || 0),
      menus,
      products,
      coupons,
      customers,
      offers,
      loyalty_programs: loyaltyPrograms,
      staff,
      scan_history: scanHistory,
      notifications,
      payments,
    },
  });
};

export const listBusinesses = async (_req, res, _next, db) => {
  const rows = await db.prepare(`
    SELECT b.id, b.business_name AS name, b.category, b.location, u.email AS ownerEmail,
           (SELECT COUNT(*) FROM qr_codes q WHERE q.business_id = b.id AND q.is_archived = 0) AS qrCount,
           b.created_at AS createdAt
    FROM business_profiles b
    JOIN users u ON u.id = b.user_id
    ORDER BY b.created_at DESC
    LIMIT 100
  `).all();
  return res.json({ success: true, data: rows });
};

export const getRevenueAnalytics = async (_req, res, _next, db) => {
  const activeSubs = await db.prepare(`
    SELECT COALESCE(plan_id, 'free') AS plan, COUNT(*) AS count
    FROM subscriptions WHERE status = 'active'
    GROUP BY COALESCE(plan_id, 'free')
  `).all().catch(() => []);

  let mrr = 0;
  let paidSubscribers = 0;
  for (const row of activeSubs) {
    const plan = PLANS.find((p) => p.id === row.plan);
    const count = Number(row.count || 0);
    const monthly = Number(plan?.monthlyPrice ?? plan?.priceMonthlyInr ?? 0);
    if (plan && monthly > 0) {
      mrr += monthly * count;
      paidSubscribers += count;
    }
  }
  const grossRow = await db.prepare("SELECT COALESCE(SUM(amount_paise), 0) AS totalPaise FROM payments WHERE status = 'paid'").get().catch(() => ({ totalPaise: 0 }));

  return res.json({
    success: true,
    data: {
      currency: 'INR',
      mrr,
      arr: mrr * 12,
      paid_subscribers: paidSubscribers,
      gross_collections: Math.round(Number(grossRow?.totalPaise ?? grossRow?.totalpaise ?? 0) / 100),
      by_plan: activeSubs,
    },
  });
};

export const getPlatformModulesOverview = async (_req, res, _next, db) => {
  const [offers, loyaltyPrograms, staffMembers, scanHistory, notifications] = await Promise.all([
    db.prepare(`
      SELECT o.id, o.title, o.status, b.business_name AS businessName, u.email AS ownerEmail, o.created_at AS createdAt
      FROM offers o
      JOIN business_profiles b ON b.id = o.business_id
      LEFT JOIN users u ON u.id = b.user_id
      ORDER BY o.created_at DESC
      LIMIT 100
    `).all().catch(() => []),
    db.prepare(`
      SELECT l.id, l.name, l.reward_type AS rewardType, l.required_stamps AS requiredStamps,
             l.is_active AS isActive, b.business_name AS businessName, u.email AS ownerEmail, l.created_at AS createdAt
      FROM loyalty_programs l
      JOIN business_profiles b ON b.id = l.business_id
      LEFT JOIN users u ON u.id = b.user_id
      ORDER BY l.created_at DESC
      LIMIT 100
    `).all().catch(() => []),
    db.prepare(`
      SELECT bm.id, u.full_name AS fullName, u.email, bm.role_key AS roleKey,
             bm.membership_status AS status, b.business_name AS businessName, bm.created_at AS createdAt
      FROM business_members bm
      JOIN business_profiles b ON b.id = bm.business_id
      JOIN users u ON u.id = bm.user_id
      ORDER BY bm.created_at DESC
      LIMIT 100
    `).all().catch(() => []),
    db.prepare(`
      SELECT s.id, s.qr_type AS qrType, s.public_id AS publicId, s.label, s.source, s.result_status AS resultStatus,
             u.email AS userEmail, b.business_name AS businessName, s.scanned_at AS scannedAt
      FROM merchant_scan_history s
      LEFT JOIN users u ON u.id = s.user_id
      LEFT JOIN business_profiles b ON b.id = s.business_id
      ORDER BY s.scanned_at DESC
      LIMIT 100
    `).all().catch(() => []),
    db.prepare(`
      SELECT n.id, n.title, n.body, n.is_read AS isRead, u.email AS userEmail, n.sent_at AS createdAt
      FROM notifications n
      LEFT JOIN users u ON u.id = n.user_id
      ORDER BY n.sent_at DESC
      LIMIT 100
    `).all().catch(() => []),
  ]);

  return res.json({
    success: true,
    data: {
      offers,
      loyalty_programs: loyaltyPrograms,
      staff_members: staffMembers,
      scan_history: scanHistory,
      notifications,
    },
  });
};

export const getPublicAppConfig = async (_req, res, _next, db) => {
  await ensureDefaultFlags(db);
  const flags = await db.prepare('SELECT feature_key AS key, is_enabled AS enabled FROM platform_feature_flags').all();
  const features = Object.fromEntries(flags.map((f) => [f.key, Boolean(f.enabled)]));
  return res.json({
    success: true,
    data: {
      latest_version: '1.0.0',
      minimum_supported_version: '1.0.0',
      force_update: false,
      maintenance_mode: false,
      registration_enabled: true,
      features,
    },
  });
};

export const updatePlatformMenu = async (req, res, _next, db) => {
  const menu = await db.prepare('SELECT id FROM menus WHERE id = ?').get(req.params.id);
  if (!menu) return res.status(404).json({ success: false, error: 'Menu not found.' });
  const name = cleanString(req.body?.name, 140);
  const description = cleanString(req.body?.description || '', 400);
  const currency = cleanString(req.body?.currency || 'INR', 10).toUpperCase() || 'INR';
  if (!name) return res.status(400).json({ success: false, error: 'Menu name is required.' });
  await db.prepare('UPDATE menus SET name = ?, description = ?, currency = ?, updated_at = ? WHERE id = ?').run(
    name,
    description,
    currency,
    new Date().toISOString(),
    menu.id,
  );
  await recordAudit(db, req.adminId, 'menu.updated', 'menu', menu.id, name);
  return res.json({ success: true, data: { id: menu.id, name, description, currency } });
};

export const deletePlatformMenu = async (req, res, _next, db) => {
  const menu = await db.prepare('SELECT id, name FROM menus WHERE id = ?').get(req.params.id);
  if (!menu) return res.status(404).json({ success: false, error: 'Menu not found.' });
  await db.prepare('DELETE FROM menus WHERE id = ?').run(menu.id);
  await recordAudit(db, req.adminId, 'menu.deleted', 'menu', menu.id, menu.name);
  return res.json({ success: true });
};

export const updateMenuItemForAdmin = async (req, res, _next, db) => {
  const item = await db.prepare('SELECT id FROM menu_items WHERE id = ? AND menu_id = ?').get(req.params.itemId, req.params.id);
  if (!item) return res.status(404).json({ success: false, error: 'Food item not found.' });
  const name = cleanString(req.body?.name, 150);
  const price = Number(req.body?.price ?? 0);
  const salePriceRaw = req.body?.salePrice ?? req.body?.sale_price;
  const salePrice = salePriceRaw !== undefined && salePriceRaw !== null && salePriceRaw !== '' ? Number(salePriceRaw) : null;
  const foodType = ['veg', 'non_veg', 'vegan', 'egg'].includes(req.body?.foodType) ? req.body.foodType : 'veg';
  const description = cleanString(req.body?.description || '', 400);
  const isAvailable = req.body?.isAvailable === false ? 0 : 1;
  if (!name || !Number.isFinite(price) || price < 0) {
    return res.status(400).json({ success: false, error: 'Valid item name and price are required.' });
  }
  await db.prepare(`
    UPDATE menu_items SET name = ?, description = ?, price = ?, sale_price = ?, food_type = ?, is_available = ?, updated_at = ?
    WHERE id = ? AND menu_id = ?
  `).run(name, description, price, salePrice, foodType, isAvailable, new Date().toISOString(), item.id, req.params.id);
  await recordAudit(db, req.adminId, 'menu_item.updated', 'menu_item', item.id, name);
  return res.json({ success: true });
};

export const deleteMenuItemForAdmin = async (req, res, _next, db) => {
  const item = await db.prepare('SELECT id, name FROM menu_items WHERE id = ? AND menu_id = ?').get(req.params.itemId, req.params.id);
  if (!item) return res.status(404).json({ success: false, error: 'Food item not found.' });
  await db.prepare('DELETE FROM menu_items WHERE id = ? AND menu_id = ?').run(item.id, req.params.id);
  await recordAudit(db, req.adminId, 'menu_item.deleted', 'menu_item', item.id, item.name);
  return res.json({ success: true });
};

export const updatePlatformProduct = async (req, res, _next, db) => {
  const product = await db.prepare('SELECT id FROM products WHERE id = ?').get(req.params.id);
  if (!product) return res.status(404).json({ success: false, error: 'Product not found.' });
  const name = cleanString(req.body?.name, 160);
  const category = cleanString(req.body?.category || 'General', 80) || 'General';
  const description = cleanString(req.body?.description || '', 500);
  const price = Number(req.body?.price ?? 0);
  const salePriceRaw = req.body?.salePrice ?? req.body?.sale_price;
  const salePrice = salePriceRaw !== undefined && salePriceRaw !== null && salePriceRaw !== '' ? Number(salePriceRaw) : price;
  const stock = Math.max(0, Math.trunc(Number(req.body?.stock ?? 0)));
  if (!name || !Number.isFinite(price) || price < 0) {
    return res.status(400).json({ success: false, error: 'Product name and valid price are required.' });
  }
  await db.prepare(`
    UPDATE products
    SET name = ?, category = ?, description = ?, price = ?, sale_price = ?, stock = ?,
        mrp_minor = ?, selling_price_minor = ?, updated_at = ?
    WHERE id = ?
  `).run(name, category, description, price, salePrice, stock, Math.round(price * 100), Math.round(salePrice * 100), new Date().toISOString(), product.id);
  await recordAudit(db, req.adminId, 'product.updated', 'product', product.id, name);
  return res.json({ success: true });
};

export const adjustProductStock = async (req, res, _next, db) => {
  const product = await db.prepare('SELECT id, stock FROM products WHERE id = ?').get(req.params.id);
  if (!product) return res.status(404).json({ success: false, error: 'Product not found.' });
  const delta = Math.trunc(Number(req.body?.delta ?? 0));
  const nextStock = Math.max(0, Number(product.stock || 0) + delta);
  await db.prepare('UPDATE products SET stock = ?, updated_at = ? WHERE id = ?').run(nextStock, new Date().toISOString(), product.id);
  await recordAudit(db, req.adminId, 'product.stock_adjusted', 'product', product.id, `stock=${nextStock}`);
  return res.json({ success: true, data: { id: product.id, stock: nextStock } });
};

export const deletePlatformProduct = async (req, res, _next, db) => {
  const product = await db.prepare('SELECT id, name FROM products WHERE id = ?').get(req.params.id);
  if (!product) return res.status(404).json({ success: false, error: 'Product not found.' });
  await db.prepare('DELETE FROM products WHERE id = ?').run(product.id);
  await recordAudit(db, req.adminId, 'product.deleted', 'product', product.id, product.name);
  return res.json({ success: true });
};

export const listPlatformCoupons = async (req, res, _next, db) => {
  const search = cleanString(req.query?.search, 100).toLowerCase();
  const where = search ? 'WHERE LOWER(c.code) LIKE ? OR LOWER(b.business_name) LIKE ?' : '';
  const params = search ? [`%${search}%`, `%${search}%`] : [];
  const rows = await db.prepare(`
    SELECT c.id, c.code, c.discount_type AS discountType, c.discount_value AS discountValue,
           c.max_redemptions AS maxRedemptions, c.used_count AS usedCount, c.expires_at AS expiresAt,
           c.is_active AS isActive, b.business_name AS businessName, u.email AS ownerEmail, c.created_at AS createdAt
    FROM coupons c
    JOIN business_profiles b ON b.id = c.business_id
    LEFT JOIN users u ON u.id = b.user_id
    ${where}
    ORDER BY c.created_at DESC
    LIMIT 100
  `).all(...params).catch(() => []);
  return res.json({
    success: true,
    data: rows.map((r) => ({ ...r, isActive: Boolean(r.isActive ?? r.isactive) })),
  });
};

export const createPlatformCoupon = async (req, res, _next, db) => {
  const businessId = cleanString(req.body?.businessId || req.body?.business_id, 80);
  const code = cleanString(req.body?.code, 40).toUpperCase();
  const discountType = req.body?.discountType === 'fixed' ? 'fixed' : 'percentage';
  const discountValue = Number(req.body?.discountValue ?? 10);
  const maxRedemptions = Math.max(1, Math.trunc(Number(req.body?.maxRedemptions ?? 100)));
  const expiresAt = cleanString(req.body?.expiresAt || '', 40);
  if (!businessId || !code || !Number.isFinite(discountValue) || discountValue <= 0) {
    return res.status(400).json({ success: false, error: 'Business, coupon code, and valid discount are required.' });
  }
  const biz = await db.prepare('SELECT id FROM business_profiles WHERE id = ?').get(businessId);
  if (!biz) return res.status(404).json({ success: false, error: 'Business not found.' });
  const id = randomUUID();
  const now = new Date().toISOString();
  await db.prepare(`
    INSERT INTO coupons (id, business_id, offer_id, code, discount_type, discount_value, max_redemptions, used_count, expires_at, is_active, created_at)
    VALUES (?, ?, '', ?, ?, ?, ?, 0, ?, 1, ?)
  `).run(id, businessId, code, discountType, discountValue, maxRedemptions, expiresAt, now);
  await recordAudit(db, req.adminId, 'coupon.created', 'coupon', id, code);
  return res.status(201).json({ success: true, data: { id, code } });
};

export const updatePlatformCoupon = async (req, res, _next, db) => {
  const coupon = await db.prepare('SELECT id FROM coupons WHERE id = ?').get(req.params.id);
  if (!coupon) return res.status(404).json({ success: false, error: 'Coupon not found.' });
  const code = cleanString(req.body?.code, 40).toUpperCase();
  const discountType = req.body?.discountType === 'fixed' ? 'fixed' : 'percentage';
  const discountValue = Number(req.body?.discountValue ?? 10);
  const maxRedemptions = Math.max(1, Math.trunc(Number(req.body?.maxRedemptions ?? 100)));
  const isActive = req.body?.isActive === false ? 0 : 1;
  if (!code || !Number.isFinite(discountValue) || discountValue <= 0) {
    return res.status(400).json({ success: false, error: 'Coupon code and valid discount are required.' });
  }
  await db.prepare(`
    UPDATE coupons SET code = ?, discount_type = ?, discount_value = ?, max_redemptions = ?, is_active = ? WHERE id = ?
  `).run(code, discountType, discountValue, maxRedemptions, isActive, coupon.id);
  await recordAudit(db, req.adminId, 'coupon.updated', 'coupon', coupon.id, code);
  return res.json({ success: true });
};

export const deletePlatformCoupon = async (req, res, _next, db) => {
  const coupon = await db.prepare('SELECT id, code FROM coupons WHERE id = ?').get(req.params.id);
  if (!coupon) return res.status(404).json({ success: false, error: 'Coupon not found.' });
  await db.prepare('DELETE FROM coupons WHERE id = ?').run(coupon.id);
  await recordAudit(db, req.adminId, 'coupon.deleted', 'coupon', coupon.id, coupon.code);
  return res.json({ success: true });
};

const DEFAULT_ROOT_TYPES = [
  { group_key: 'qr_type', type_key: 'offer', label: 'Dynamic Offer QR', description: 'Promotional discount and deal QR code' },
  { group_key: 'qr_type', type_key: 'menu', label: 'Digital Menu QR', description: 'Restaurant & cafe QR menu builder' },
  { group_key: 'qr_type', type_key: 'product', label: 'Product Catalogue QR', description: 'Shop product & inventory QR' },
  { group_key: 'qr_type', type_key: 'link', label: 'Smart Link QR', description: 'Direct URL or social link QR' },
  { group_key: 'qr_type', type_key: 'loyalty', label: 'Loyalty Card QR', description: 'Customer stamps & rewards QR' },
  { group_key: 'business_type', type_key: 'restaurant_cafe', label: 'Restaurant & Cafe', description: 'Food, dining, bakery, and beverage outlets' },
  { group_key: 'business_type', type_key: 'retail_grocery', label: 'Retail & Grocery', description: 'Supermarkets, kirana, and general stores' },
  { group_key: 'business_type', type_key: 'salon_spa', label: 'Salon & Spa', description: 'Beauty, grooming, and wellness studios' },
  { group_key: 'business_type', type_key: 'fashion_apparel', label: 'Fashion & Apparel', description: 'Clothing, footwear, and accessories' },
  { group_key: 'business_type', type_key: 'electronics', label: 'Electronics & Mobile', description: 'Gadgets, repairs, and accessories' },
  { group_key: 'more_type', type_key: 'bogo_deal', label: 'Buy 1 Get 1 Deal', description: 'Extra promotional offer format' },
  { group_key: 'more_type', type_key: 'flash_sale', label: 'Flash Sale Banner', description: 'Time-limited merchant campaign type' },
];

async function ensureDefaultRootTypes(db) {
  const row = await db.prepare('SELECT COUNT(*) AS count FROM root_platform_types').get().catch(() => ({ count: 0 }));
  if (Number(row?.count || 0) > 0) return;
  const now = new Date().toISOString();
  for (const item of DEFAULT_ROOT_TYPES) {
    await db.prepare(`
      INSERT INTO root_platform_types (id, group_key, type_key, label, description, is_active, created_by, created_at)
      VALUES (?, ?, ?, ?, ?, 1, 'system', ?)
    `).run(randomUUID(), item.group_key, item.type_key, item.label, item.description, now);
  }
}

export const listRootPlatformTypes = async (req, res, _next, db) => {
  if (req.adminRole !== 'super_admin') {
    return res.status(403).json({ success: false, error: 'Root Super Admin access required.' });
  }
  await ensureDefaultRootTypes(db);
  const rows = await db.prepare(`
    SELECT id, group_key AS groupKey, type_key AS typeKey, label, description, is_active AS isActive, created_at AS createdAt
    FROM root_platform_types
    ORDER BY group_key ASC, created_at DESC
  `).all();
  return res.json({
    success: true,
    data: rows.map((r) => ({ ...r, isActive: Boolean(r.isActive ?? r.isactive) })),
  });
};

export const createRootPlatformType = async (req, res, _next, db) => {
  if (req.adminRole !== 'super_admin') {
    return res.status(403).json({ success: false, error: 'Root Super Admin access required.' });
  }
  const groupKey = ['qr_type', 'business_type', 'more_type'].includes(req.body?.groupKey) ? req.body.groupKey : 'qr_type';
  const label = cleanString(req.body?.label, 120);
  const rawKey = cleanString(req.body?.typeKey || label, 60)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const description = cleanString(req.body?.description || '', 300);

  if (!label || !rawKey) {
    return res.status(400).json({ success: false, error: 'Label and valid type key are required.' });
  }

  const existing = await db
    .prepare('SELECT id FROM root_platform_types WHERE group_key = ? AND type_key = ?')
    .get(groupKey, rawKey);
  if (existing) {
    return res.status(409).json({ success: false, error: 'This type key already exists in this group.' });
  }

  const id = randomUUID();
  const now = new Date().toISOString();
  await db.prepare(`
    INSERT INTO root_platform_types (id, group_key, type_key, label, description, is_active, created_by, created_at)
    VALUES (?, ?, ?, ?, ?, 1, ?, ?)
  `).run(id, groupKey, rawKey, label, description, req.adminId, now);

  await recordAudit(db, req.adminId, 'root_type.created', 'root_platform_type', id, `${groupKey}:${rawKey}`);
  return res.status(201).json({
    success: true,
    data: { id, groupKey, typeKey: rawKey, label, description, isActive: true, createdAt: now },
  });
};

export const toggleRootPlatformType = async (req, res, _next, db) => {
  if (req.adminRole !== 'super_admin') {
    return res.status(403).json({ success: false, error: 'Root Super Admin access required.' });
  }
  const item = await db.prepare('SELECT id, is_active FROM root_platform_types WHERE id = ?').get(req.params.id);
  if (!item) return res.status(404).json({ success: false, error: 'Platform type not found.' });
  const nextActive = req.body?.isActive !== undefined
    ? parseBoolean(req.body.isActive, Boolean(item.is_active))
    : !Boolean(item.is_active);
  await db.prepare('UPDATE root_platform_types SET is_active = ? WHERE id = ?').run(nextActive ? 1 : 0, item.id);
  await recordAudit(db, req.adminId, 'root_type.toggled', 'root_platform_type', item.id, `active=${nextActive}`);
  return res.json({ success: true, data: { id: item.id, isActive: nextActive } });
};

export const deleteRootPlatformType = async (req, res, _next, db) => {
  if (req.adminRole !== 'super_admin') {
    return res.status(403).json({ success: false, error: 'Root Super Admin access required.' });
  }
  const item = await db.prepare('SELECT id, type_key FROM root_platform_types WHERE id = ?').get(req.params.id);
  if (!item) return res.status(404).json({ success: false, error: 'Platform type not found.' });
  await db.prepare('DELETE FROM root_platform_types WHERE id = ?').run(item.id);
  await recordAudit(db, req.adminId, 'root_type.deleted', 'root_platform_type', item.id, item.type_key);
  return res.json({ success: true });
};

const TEN_DAYS_MS = 10 * 24 * 60 * 60 * 1000;

async function autoBlockExpiredPlanQrs(db, actorId = 'system') {
  const subs = await db.prepare(`
    SELECT user_id AS userId, plan_id AS planId, status, expires_at AS currentPeriodEnd
    FROM subscriptions
    WHERE plan_id != 'free' AND expires_at != ''
  `).all().catch(() => []);

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  let blockedCount = 0;

  for (const sub of subs) {
    const endMs = Date.parse(sub.currentPeriodEnd);
    if (!Number.isFinite(endMs)) continue;
    if (nowMs - endMs < TEN_DAYS_MS) continue;

    const qrs = await db.prepare(`
      SELECT q.id, q.title
      FROM qr_codes q
      JOIN business_profiles b ON b.id = q.business_id
      WHERE b.user_id = ? AND q.is_archived = 0 AND COALESCE(q.moderation_status, 'active') != 'blocked'
    `).all(sub.userId).catch(() => []);

    if (qrs.length === 0) continue;

    const reason = 'Auto-blocked: your subscription plan expired over 10 days ago. Please update your plan to restore your QR codes.';
    for (const qr of qrs) {
      await db.prepare("UPDATE qr_codes SET moderation_status = 'blocked' WHERE id = ?").run(qr.id);
      await db.prepare(`
        INSERT INTO qr_moderation_cases (id, qr_code_id, reason_code, description, status, reviewed_by, created_at, resolved_at)
        VALUES (?, ?, 'plan_expired_10_days', ?, 'resolved', ?, ?, ?)
      `).run(randomUUID(), qr.id, reason, actorId, nowIso, nowIso);
      blockedCount += 1;
    }

    await notifyUserWithPush(db, sub.userId, {
      title: 'Plan Expired — QR Codes Auto-Blocked',
      body: `Your ${sub.planId} plan expired over 10 days ago, so ${qrs.length} QR code(s) were automatically blocked. Upgrade your plan to reactivate them.`,
      data: { type: 'plan_expired_auto_block', count: qrs.length },
    });
  }

  return blockedCount;
}

export const getRootUsersOverview = async (req, res, _next, db) => {
  if (req.adminRole !== 'super_admin') {
    return res.status(403).json({ success: false, error: 'Root Super Admin access required.' });
  }

  const autoBlockedNow = await autoBlockExpiredPlanQrs(db, req.adminId);
  const users = await db.prepare(`
    SELECT u.id, u.full_name AS fullName, u.email, u.phone, COALESCE(u.status, 'active') AS status, u.created_at AS createdAt,
           COALESCE(s.plan_id, 'free') AS planId,
           COALESCE(s.status, 'active') AS planStatus,
           COALESCE(s.expires_at, '') AS currentPeriodEnd,
           (SELECT COUNT(*) FROM business_profiles b WHERE b.user_id = u.id) AS businessCount,
           (SELECT COUNT(*) FROM qr_codes q JOIN business_profiles b ON b.id = q.business_id WHERE b.user_id = u.id AND q.is_archived = 0) AS qrCount,
           (SELECT COUNT(*) FROM qr_codes q JOIN business_profiles b ON b.id = q.business_id WHERE b.user_id = u.id AND q.is_archived = 0 AND COALESCE(q.moderation_status, 'active') = 'blocked') AS blockedQrCount,
           (SELECT COUNT(*) FROM scan_events se JOIN qr_codes q ON q.id = se.qr_code_id JOIN business_profiles b ON b.id = q.business_id WHERE b.user_id = u.id) AS totalScans,
           (SELECT COUNT(*) FROM menus m JOIN business_profiles b ON b.id = m.business_id WHERE b.user_id = u.id) AS menuCount,
           (SELECT COUNT(*) FROM products p JOIN business_profiles b ON b.id = p.business_id WHERE b.user_id = u.id) AS productCount,
           (SELECT COUNT(*) FROM customers c JOIN business_profiles b ON b.id = c.business_id WHERE b.user_id = u.id) AS customerCount
    FROM users u
    LEFT JOIN subscriptions s ON s.user_id = u.id
    ORDER BY u.created_at DESC
    LIMIT 100
  `).all();

  const nowMs = Date.now();
  const enriched = [];
  for (const u of users) {
    const qrs = await db.prepare(`
      SELECT q.id, q.title, q.slug AS publicId, COALESCE(q.moderation_status, 'active') AS moderationStatus,
             (SELECT COUNT(*) FROM scan_events se WHERE se.qr_code_id = q.id) AS totalScans
      FROM qr_codes q
      JOIN business_profiles b ON b.id = q.business_id
      WHERE b.user_id = ? AND q.is_archived = 0
      ORDER BY q.created_at DESC
      LIMIT 15
    `).all(u.id).catch(() => []);

    const endMs = u.currentPeriodEnd ? Date.parse(u.currentPeriodEnd) : NaN;
    const isPlanExpired = Number.isFinite(endMs) && endMs < nowMs && u.planId !== 'free';
    const daysOverdue = isPlanExpired ? Math.floor((nowMs - endMs) / (24 * 60 * 60 * 1000)) : 0;

    enriched.push({
      ...u,
      isPlanExpired,
      daysOverdue,
      qrCodes: qrs,
    });
  }

  return res.json({
    success: true,
    data: {
      autoBlockedNow,
      users: enriched,
    },
  });
};

export const triggerAutoBlockExpired = async (req, res, _next, db) => {
  if (req.adminRole !== 'super_admin') {
    return res.status(403).json({ success: false, error: 'Root Super Admin access required.' });
  }
  const blockedCount = await autoBlockExpiredPlanQrs(db, req.adminId);
  await recordAudit(db, req.adminId, 'root.auto_block_expired', 'qr_code', 'batch', `blocked=${blockedCount}`);
  return res.json({ success: true, data: { blockedCount } });
};

export const demoActivatePlan = async (req, res, _next, db) => {
  if (env.nodeEnv === 'production') {
    return res.status(404).json({ success: false, code: 'DEMO_FEATURE_DISABLED', error: 'Demo plan activation is disabled in production.' });
  }
  if (req.adminRole !== 'super_admin') {
    return res.status(403).json({ success: false, error: 'Root Super Admin access required.' });
  }
  const userId = cleanString(req.body?.userId, 80);
  const customerEmail = cleanString(req.body?.customerEmail, 160).toLowerCase();
  const planId = cleanString(req.body?.planId, 40).toLowerCase();
  const billingCycle = req.body?.billingCycle === 'yearly' ? 'yearly' : 'monthly';
  const paymentMethod = ['card', 'upi', 'netbanking'].includes(req.body?.paymentMethod)
    ? req.body.paymentMethod
    : 'card';
  const providerName = `demo_${paymentMethod}`;

  const plan = PLANS.find((p) => p.id === planId);
  if ((!userId && !customerEmail) || !plan) {
    return res.status(400).json({ success: false, error: 'Valid merchant user (or email) and plan are required.' });
  }

  let user = userId
    ? await db.prepare('SELECT id, email, full_name FROM users WHERE id = ?').get(userId)
    : await db.prepare('SELECT id, email, full_name FROM users WHERE LOWER(email) = ?').get(customerEmail);

  if (!user && customerEmail) {
    const newUserId = randomUUID();
    const nowIso = new Date().toISOString();
    const fallbackName = customerEmail.split('@')[0] || 'Demo Merchant';
    const placeholderPhone = `+9199${String(Date.now()).slice(-8)}`;
    await db.prepare(`
      INSERT INTO users (id, full_name, phone, email, password_hash, status, created_at)
      VALUES (?, ?, ?, ?, ?, 'active', ?)
    `).run(newUserId, fallbackName, placeholderPhone, customerEmail, hashAdminPassword(randomUUID()), nowIso);
    user = { id: newUserId, email: customerEmail, full_name: fallbackName };
  }

  if (!user) return res.status(404).json({ success: false, error: 'Merchant user not found.' });

  const now = new Date();
  const nowIso = now.toISOString();
  const durationDays = billingCycle === 'yearly' ? 365 : 30;
  const expiresIso = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000).toISOString();
  const amountInr = billingCycle === 'yearly' ? Number(plan.yearlyPrice ?? 0) : Number(plan.monthlyPrice ?? 0);
  const amountPaise = Math.round(amountInr * 100);

  const existingSub = await db.prepare('SELECT id FROM subscriptions WHERE user_id = ?').get(user.id);
  if (existingSub) {
    await db.prepare(`
      UPDATE subscriptions
      SET plan_id = ?, provider = 'demo_admin', status = 'active', billing_cycle = ?,
          starts_at = ?, expires_at = ?, updated_at = ?
      WHERE user_id = ?
    `).run(plan.id, billingCycle, nowIso, expiresIso, nowIso, user.id);
  } else {
    await db.prepare(`
      INSERT INTO subscriptions (id, user_id, plan_id, provider, provider_subscription_id, status, billing_cycle, starts_at, expires_at, auto_renew, created_at, updated_at)
      VALUES (?, ?, ?, 'demo_admin', ?, 'active', ?, ?, ?, 1, ?, ?)
    `).run(randomUUID(), user.id, plan.id, `demo_sub_${randomUUID().slice(0, 8)}`, billingCycle, nowIso, expiresIso, nowIso, nowIso);
  }

  const paymentId = randomUUID();
  const invoiceId = `inv_${randomUUID().slice(0, 12)}`;
  const invoiceNumber = `SO-${Date.now().toString().slice(-6)}`;
  const providerPaymentId = `demo_pay_${randomUUID().slice(0, 10)}`;
  await db.prepare(`
    INSERT INTO payments (id, user_id, checkout_id, plan_id, provider, provider_payment_id, amount_paise, currency, status, paid_at)
    VALUES (?, ?, '', ?, ?, ?, ?, 'INR', 'paid', ?)
  `).run(paymentId, user.id, plan.id, providerName, providerPaymentId, amountPaise, nowIso);

  await db.prepare(`
    INSERT INTO invoices (id, user_id, payment_id, invoice_number, plan_name, amount_paise, currency, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 'INR', ?)
  `).run(invoiceId, user.id, paymentId, invoiceNumber, plan.name, amountPaise, nowIso);

  const emailResult = await sendInvoiceEmail({
    to: user.email,
    userName: user.full_name,
    invoiceNumber,
    planName: plan.name,
    billingCycle,
    amountInr,
    paidAt: nowIso,
    paymentId: providerPaymentId,
  }).catch(() => ({ sent: false }));

  await notifyUserWithPush(db, user.id, {
    title: `${plan.name} Plan Activated`,
    body: `Your ${plan.name} (${billingCycle}) plan is now active until ${new Date(expiresIso).toLocaleDateString()}. Invoice #${invoiceNumber}.`,
    data: { type: 'plan_activated', planId: plan.id, paymentId, invoiceNumber },
  });

  await recordAudit(db, req.adminId, 'plan.demo_activated', 'subscription', user.id, `${plan.id} (${billingCycle}) ₹${amountInr}`);

  return res.status(201).json({
    success: true,
    data: {
      paymentId,
      providerPaymentId,
      paymentMethod,
      invoiceNumber,
      invoiceEmailed: Boolean(emailResult?.sent),
      userId: user.id,
      userEmail: user.email,
      planId: plan.id,
      planName: plan.name,
      billingCycle,
      amountInr,
      expiresAt: expiresIso,
    },
  });
};
