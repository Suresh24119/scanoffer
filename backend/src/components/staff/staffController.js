import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { cleanString } from '../../utils/helpers.js';
import { checkQrEligibility } from '../../service/subscription/index.js';

const SYSTEM_ROLES = {
  owner: {
    name: 'Business Owner',
    permissions: ['dashboard.view', 'qr.view', 'qr.create', 'qr.edit', 'qr.archive', 'offers.create', 'products.view', 'products.create', 'inventory.adjust', 'customers.create', 'coupons.verify', 'coupons.redeem', 'loyalty.earn', 'analytics.view', 'staff.manage', 'billing.manage'],
  },
  manager: {
    name: 'Manager',
    permissions: ['dashboard.view', 'qr.view', 'qr.create', 'qr.edit', 'offers.create', 'products.view', 'products.create', 'inventory.adjust', 'customers.create', 'coupons.verify', 'coupons.redeem', 'loyalty.earn', 'analytics.view'],
  },
  cashier: {
    name: 'Cashier',
    permissions: ['dashboard.view', 'products.view', 'customers.create', 'coupons.verify', 'coupons.redeem', 'loyalty.earn'],
  },
  inventory_manager: {
    name: 'Inventory Manager',
    permissions: ['dashboard.view', 'products.view', 'products.create', 'inventory.adjust'],
  },
  marketing_manager: {
    name: 'Marketing Manager',
    permissions: ['dashboard.view', 'qr.view', 'qr.create', 'qr.edit', 'offers.create', 'products.view', 'analytics.view'],
  },
  staff: {
    name: 'Staff',
    permissions: ['dashboard.view', 'qr.view', 'products.view', 'customers.create'],
  },
};

const PERMISSION_CATALOGUE = [
  'dashboard.view', 'qr.view', 'qr.create', 'qr.edit',
  'offers.create', 'products.view', 'products.create', 'inventory.adjust',
  'customers.create', 'coupons.verify', 'coupons.redeem', 'loyalty.earn', 'analytics.view',
];

const OWNER_ONLY_PERMISSIONS = new Set(['qr.archive', 'staff.manage', 'billing.manage', 'business.delete']);

function getStaffLimit(planId) {
  if (planId === 'business') return 5;
  if (planId === 'enterprise') return 50;
  return 0;
}

function hashToken(raw) {
  return createHash('sha256').update(String(raw)).digest('hex');
}

export const getStaffDashboard = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id, business_name AS name FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });

  const eligibility = await checkQrEligibility(db, req.userId).catch(() => ({ plan_id: 'free' }));
  const staffLimit = getStaffLimit(eligibility?.plan_id || 'free');
  const activeCountRow = await db.prepare("SELECT COUNT(*) AS count FROM business_members WHERE business_id = ? AND membership_status = 'active'").get(business.id);
  const invitedRow = await db.prepare("SELECT COUNT(*) AS count FROM staff_invitations WHERE business_id = ? AND status = 'pending'").get(business.id);

  const activeCount = Number(activeCountRow?.count || 0);
  const invitedCount = Number(invitedRow?.count || 0);

  return res.json({
    success: true,
    data: {
      business_name: business.name,
      total_staff: activeCount + invitedCount,
      active_staff: activeCount,
      pending_invitations: invitedCount,
      staff_limit: staffLimit,
      staff_slots_used: activeCount + invitedCount,
    },
  });
};

export const listStaff = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });

  const rows = await db.prepare(`
    SELECT m.id, m.user_id AS userId, COALESCE(NULLIF(u.full_name, ''), u.name) AS fullName, u.email, u.phone,
           m.role_key AS role, m.membership_status AS status, m.permission_version AS permissionVersion, m.created_at AS createdAt
    FROM business_members m
    JOIN users u ON u.id = m.user_id
    WHERE m.business_id = ?
    ORDER BY m.created_at DESC
  `).all(business.id);
  return res.json({ success: true, data: rows });
};

export const inviteStaff = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });

  const eligibility = await checkQrEligibility(db, req.userId).catch(() => ({ plan_id: 'free' }));
  const staffLimit = getStaffLimit(eligibility?.plan_id || 'free');
  const activeCount = Number((await db.prepare("SELECT COUNT(*) AS count FROM business_members WHERE business_id = ? AND membership_status = 'active'").get(business.id))?.count || 0);
  const pendingCount = Number((await db.prepare("SELECT COUNT(*) AS count FROM staff_invitations WHERE business_id = ? AND status = 'pending'").get(business.id))?.count || 0);

  if (activeCount + pendingCount >= staffLimit) {
    return res.status(403).json({
      success: false,
      code: 'STAFF_LIMIT_REACHED',
      error: staffLimit === 0
        ? 'Staff accounts require a Business or Enterprise plan.'
        : `Staff limit (${staffLimit}) reached. Upgrade to invite more employees.`,
    });
  }

  const fullName = cleanString(req.body?.full_name || req.body?.fullName, 140);
  const contact = cleanString(req.body?.mobile_number || req.body?.email || req.body?.contact, 160);
  const roleKey = cleanString(req.body?.role_key || req.body?.role || 'staff', 60);
  if (!fullName || !contact) {
    return res.status(400).json({ success: false, error: 'Full name and mobile/email contact are required.' });
  }

  const rawToken = randomBytes(24).toString('base64url');
  const id = randomUUID();
  const expiresAt = new Date(Date.now() + 48 * 3600_000).toISOString();
  const now = new Date().toISOString();

  await db.prepare(`
    INSERT INTO staff_invitations (id, business_id, invited_by, full_name, contact, role_key, token_hash, status, expires_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)
  `).run(id, business.id, req.userId, fullName, contact, roleKey, hashToken(rawToken), expiresAt, now);

  await db.prepare(`
    INSERT INTO staff_activity_logs (id, business_id, actor_user_id, action, resource_type, resource_id, created_at)
    VALUES (?, ?, ?, 'staff.invited', 'staff_invitation', ?, ?)
  `).run(randomUUID(), business.id, req.userId, id, now);

  return res.status(201).json({
    success: true,
    message: 'Staff invitation created',
    data: {
      invitation_id: id,
      invitation_token: rawToken,
      status: 'pending',
      expires_at: expiresAt,
      staff_limit: staffLimit,
      staff_slots_used: activeCount + pendingCount + 1,
    },
  });
};

export const listInvitations = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });
  const rows = await db.prepare(`
    SELECT id, full_name AS fullName, contact, role_key AS role, status, expires_at AS expiresAt, created_at AS createdAt
    FROM staff_invitations WHERE business_id = ? ORDER BY created_at DESC LIMIT 50
  `).all(business.id);
  return res.json({ success: true, data: rows });
};

export const cancelInvitation = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });
  await db.prepare("UPDATE staff_invitations SET status = 'cancelled' WHERE id = ? AND business_id = ? AND status = 'pending'")
    .run(req.params.id, business.id);
  return res.json({ success: true, message: 'Invitation cancelled.' });
};

export const acceptInvitation = async (req, res, _next, db) => {
  const token = cleanString(req.body?.invitation_token || req.body?.token, 200);
  if (!token) return res.status(400).json({ success: false, error: 'Invitation token is required.' });

  const inv = await db.prepare('SELECT * FROM staff_invitations WHERE token_hash = ?').get(hashToken(token));
  if (!inv) return res.status(404).json({ success: false, code: 'INVITATION_NOT_FOUND', error: 'Invalid invitation token.' });
  if (inv.status !== 'pending') return res.status(409).json({ success: false, code: 'INVITATION_ALREADY_USED', error: 'This invitation is no longer active.' });
  if (Date.parse(inv.expires_at) <= Date.now()) {
    await db.prepare("UPDATE staff_invitations SET status = 'expired' WHERE id = ?").run(inv.id);
    return res.status(410).json({ success: false, code: 'INVITATION_EXPIRED', error: 'Invitation has expired.' });
  }

  const now = new Date().toISOString();
  const memberId = randomUUID();
  await db.exec('BEGIN IMMEDIATE');
  try {
    await db.prepare(`
      INSERT INTO business_members (id, business_id, user_id, role_key, membership_status, permission_version, invited_by, created_at, updated_at)
      VALUES (?, ?, ?, ?, 'active', 1, ?, ?, ?)
      ON CONFLICT(business_id, user_id) DO UPDATE SET role_key = excluded.role_key, membership_status = 'active', updated_at = excluded.updated_at
    `).run(memberId, inv.business_id, req.userId, inv.role_key, inv.invited_by, now, now);

    await db.prepare("UPDATE staff_invitations SET status = 'accepted', accepted_by = ? WHERE id = ?").run(req.userId, inv.id);
    await db.exec('COMMIT');
  } catch (err) {
    await db.exec('ROLLBACK');
    throw err;
  }

  return res.json({ success: true, message: 'Invitation accepted', data: { business_id: inv.business_id, role: inv.role_key, status: 'active' } });
};

export const updateStaffStatus = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });
  const status = req.body?.status === 'suspended' ? 'suspended' : 'active';
  await db.prepare('UPDATE business_members SET membership_status = ?, permission_version = permission_version + 1, updated_at = ? WHERE id = ? AND business_id = ?')
    .run(status, new Date().toISOString(), req.params.id, business.id);
  return res.json({ success: true, data: { staff_id: req.params.id, status } });
};

export const listRoles = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  const custom = business
    ? await db.prepare('SELECT id, name, role_key AS roleKey, description, permissions_json AS permissionsJson FROM roles WHERE business_id = ? AND is_active = 1').all(business.id)
    : [];
  return res.json({
    success: true,
    data: [
      ...Object.entries(SYSTEM_ROLES).map(([key, val]) => ({ id: `system:${key}`, roleKey: key, name: val.name, isSystemRole: true, permissions: val.permissions })),
      ...custom.map((r) => ({ ...r, isSystemRole: false, permissions: JSON.parse(r.permissionsJson || '[]') })),
    ],
  });
};

export const createCustomRole = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });
  const name = cleanString(req.body?.name, 80);
  if (!name) return res.status(400).json({ success: false, error: 'Role name is required.' });
  const perms = Array.isArray(req.body?.permissions)
    ? req.body.permissions.filter((p) => PERMISSION_CATALOGUE.includes(p) && !OWNER_ONLY_PERMISSIONS.has(p))
    : ['dashboard.view'];
  const id = randomUUID();
  const roleKey = name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  await db.prepare('INSERT INTO roles (id, business_id, name, role_key, description, is_system_role, permissions_json, is_active, created_at) VALUES (?, ?, ?, ?, ?, 0, ?, 1, ?)')
    .run(id, business.id, name, roleKey, cleanString(req.body?.description, 200), JSON.stringify(perms), new Date().toISOString());
  return res.status(201).json({ success: true, data: { id, name, roleKey, permissions: perms } });
};

export const listPermissions = async (_req, res) => {
  return res.json({ success: true, data: PERMISSION_CATALOGUE });
};

export const getMyPermissions = async (req, res, _next, db) => {
  const owned = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ? LIMIT 1').get(req.userId);
  if (owned) {
    return res.json({
      success: true,
      data: { user_id: req.userId, business_id: owned.id, role: 'owner', membership_status: 'active', permissions: SYSTEM_ROLES.owner.permissions },
    });
  }
  const member = await db.prepare("SELECT business_id, role_key, membership_status, permission_version FROM business_members WHERE user_id = ? AND membership_status = 'active' LIMIT 1").get(req.userId);
  if (!member) {
    return res.json({ success: true, data: { user_id: req.userId, role: 'none', permissions: [] } });
  }
  const perms = SYSTEM_ROLES[member.role_key]?.permissions || SYSTEM_ROLES.staff.permissions;
  return res.json({
    success: true,
    data: {
      user_id: req.userId,
      business_id: member.business_id,
      role: member.role_key,
      membership_status: member.membership_status,
      permission_version: Number(member.permission_version || 1),
      permissions: perms,
    },
  });
};

export const getStaffActivity = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });
  const rows = await db.prepare('SELECT id, action, resource_type AS resourceType, resource_id AS resourceId, created_at AS createdAt FROM staff_activity_logs WHERE business_id = ? ORDER BY created_at DESC LIMIT 50').all(business.id);
  return res.json({ success: true, data: rows });
};
