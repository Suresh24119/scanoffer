import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { cleanString, parseBoolean } from '../../utils/helpers.js';
import { checkQrEligibility } from '../../service/subscription/index.js';
import { getUserUploadFiles, removeUserUploadFiles } from '../../utils/removeUserUploads.js';

function hashPin(pin) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(String(pin), salt, 32).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPinHash(pin, stored) {
  const [salt, expected] = String(stored || '').split(':');
  if (!salt || !expected) return false;
  const actual = scryptSync(String(pin), salt, 32).toString('hex');
  try {
    return timingSafeEqual(Buffer.from(actual, 'hex'), Buffer.from(expected, 'hex'));
  } catch {
    return false;
  }
}

export const getMerchantProfile = async (req, res, _next, db) => {
  const user = await db.prepare(`
    SELECT id, name, full_name AS fullName, email, phone, profile_image_url AS profileImageUrl,
           active_business_id AS activeBusinessId
    FROM users WHERE id = ?
  `).get(req.userId);
  if (!user) return res.status(404).json({ success: false, error: 'User not found.' });

  const biz = user.activeBusinessId
    ? await db.prepare('SELECT id, business_name AS name FROM business_profiles WHERE id = ? AND user_id = ?').get(user.activeBusinessId, req.userId)
    : await db.prepare('SELECT id, business_name AS name FROM business_profiles WHERE user_id = ? ORDER BY created_at ASC LIMIT 1').get(req.userId);

  const sec = await db.prepare('SELECT pin_hash AS pinHash FROM user_security WHERE user_id = ?').get(req.userId);
  const prefs = await db.prepare('SELECT language, theme, timezone, haptic_feedback AS hapticFeedback, auto_lock_seconds AS autoLockSeconds FROM user_preferences WHERE user_id = ?').get(req.userId);

  return res.json({
    success: true,
    data: {
      id: user.id,
      full_name: user.fullName || user.name || 'Merchant Owner',
      email: user.email,
      mobile_number: user.phone,
      profile_image_url: user.profileImageUrl || null,
      role: 'owner',
      active_business_id: biz?.id || null,
      active_business_name: biz?.name || null,
      security_pin_enabled: Boolean(sec?.pinHash),
      preferences: {
        language: prefs?.language || 'en',
        theme: prefs?.theme || 'system',
        timezone: prefs?.timezone || 'Asia/Kolkata',
        haptic_feedback: prefs ? Boolean(prefs.hapticFeedback) : true,
        auto_lock_seconds: prefs?.autoLockSeconds ?? 60,
      },
    },
  });
};

export const updateMerchantProfile = async (req, res, _next, db) => {
  const fullName = cleanString(req.body?.full_name || req.body?.fullName, 120);
  const imageUrl = cleanString(req.body?.profile_image_url || req.body?.profileImageUrl, 400);
  if (!fullName) {
    return res.status(400).json({ success: false, error: 'Full name is required.' });
  }
  await db.prepare('UPDATE users SET name = ?, full_name = ?, profile_image_url = COALESCE(NULLIF(?, \'\'), profile_image_url) WHERE id = ?')
    .run(fullName, fullName, imageUrl, req.userId);

  return res.json({ success: true, message: 'Profile updated successfully' });
};

export const listBusinesses = async (req, res, _next, db) => {
  const user = await db.prepare('SELECT active_business_id AS activeBusinessId FROM users WHERE id = ?').get(req.userId);
  const rows = await db.prepare(`
    SELECT b.id, b.business_name AS name, b.category, b.location, b.phone, b.created_at AS createdAt,
           (SELECT COUNT(*) FROM qr_codes q WHERE q.business_id = b.id AND q.is_archived = 0) AS qrCount
    FROM business_profiles b
    WHERE b.user_id = ?
    ORDER BY b.created_at ASC
  `).all(req.userId);

  const eligibility = await checkQrEligibility(db, req.userId).catch(() => ({ plan_id: 'free' }));
  const planId = eligibility?.plan_id || 'free';
  const shopLimit = planId === 'business' ? 5 : planId === 'enterprise' ? 25 : 1;
  const activeId = user?.activeBusinessId || rows[0]?.id || null;

  return res.json({
    success: true,
    data: {
      active_business_id: activeId,
      shop_limit: shopLimit,
      shops_used: rows.length,
      businesses: rows.map((r) => ({ ...r, qrCount: Number(r.qrCount || 0), isSelected: r.id === activeId })),
    },
  });
};

export const createBusiness = async (req, res, _next, db) => {
  const name = cleanString(req.body?.name || req.body?.business_name, 140);
  const category = cleanString(req.body?.category || 'retail', 80);
  const location = cleanString(req.body?.location || req.body?.city || '', 180);
  const phone = cleanString(req.body?.phone || '', 40);
  if (!name) return res.status(400).json({ success: false, error: 'Business name is required.' });

  const eligibility = await checkQrEligibility(db, req.userId).catch(() => ({ plan_id: 'free' }));
  const planId = eligibility?.plan_id || 'free';
  const shopLimit = planId === 'business' ? 5 : planId === 'enterprise' ? 25 : 1;

  const existingCountRow = await db.prepare('SELECT COUNT(*) AS count FROM business_profiles WHERE user_id = ?').get(req.userId);
  const used = Number(existingCountRow?.count || 0);
  if (used >= shopLimit) {
    return res.status(403).json({
      success: false,
      code: 'SHOP_LIMIT_REACHED',
      error: `Your current plan supports up to ${shopLimit} shop(s). Upgrade to add more branches.`,
    });
  }

  const id = randomUUID();
  const now = new Date().toISOString();
  await db.prepare(`
    INSERT INTO business_profiles (id, user_id, business_name, category, location, phone, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, req.userId, name, category, location, phone, now);

  return res.status(201).json({
    success: true,
    message: 'Business created successfully',
    data: {
      id,
      name,
      shop_limit: shopLimit,
      shops_used: used + 1,
      shops_remaining: Math.max(0, shopLimit - (used + 1)),
    },
  });
};

export const switchActiveBusiness = async (req, res, _next, db) => {
  const biz = await db.prepare('SELECT id, business_name AS name FROM business_profiles WHERE id = ? AND user_id = ?').get(req.params.id, req.userId);
  if (!biz) return res.status(404).json({ success: false, error: 'Business not found.' });
  await db.prepare('UPDATE users SET active_business_id = ? WHERE id = ?').run(biz.id, req.userId);
  return res.json({
    success: true,
    data: { active_business_id: biz.id, business_name: biz.name },
  });
};

export const getSettingsPreferences = async (req, res, _next, db) => {
  const row = await db.prepare('SELECT * FROM user_preferences WHERE user_id = ?').get(req.userId);
  return res.json({
    success: true,
    data: {
      language: row?.language || 'en',
      theme: row?.theme || 'system',
      timezone: row?.timezone || 'Asia/Kolkata',
      haptic_feedback: row ? Boolean(row.haptic_feedback) : true,
      auto_lock_seconds: row?.auto_lock_seconds ?? 60,
    },
  });
};

export const updateSettingsPreferences = async (req, res, _next, db) => {
  const existing = await db.prepare('SELECT * FROM user_preferences WHERE user_id = ?').get(req.userId);
  const language = ['en', 'hi', 'gu', 'mr'].includes(req.body?.language) ? req.body.language : (existing?.language || 'en');
  const theme = ['light', 'dark', 'system'].includes(req.body?.theme) ? req.body.theme : (existing?.theme || 'system');
  const timezone = cleanString(req.body?.timezone || existing?.timezone || 'Asia/Kolkata', 80);
  const hapticFeedback = req.body?.haptic_feedback !== undefined ? parseBoolean(req.body.haptic_feedback, existing ? Boolean(existing.haptic_feedback) : true) : (existing ? Boolean(existing.haptic_feedback) : true);
  const autoLockSeconds = Number.isFinite(Number(req.body?.auto_lock_seconds)) ? Math.max(0, Math.min(3600, Number(req.body.auto_lock_seconds))) : (existing?.auto_lock_seconds ?? 60);
  const updatedAt = new Date().toISOString();

  await db.prepare(`
    INSERT INTO user_preferences (user_id, language, theme, timezone, haptic_feedback, auto_lock_seconds, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      language = excluded.language,
      theme = excluded.theme,
      timezone = excluded.timezone,
      haptic_feedback = excluded.haptic_feedback,
      auto_lock_seconds = excluded.auto_lock_seconds,
      updated_at = excluded.updated_at
  `).run(req.userId, language, theme, timezone, hapticFeedback ? 1 : 0, autoLockSeconds, updatedAt);

  return res.json({
    success: true,
    data: { language, theme, timezone, haptic_feedback: hapticFeedback, auto_lock_seconds: autoLockSeconds },
  });
};

export const getSecurityPinStatus = async (req, res, _next, db) => {
  const sec = await db.prepare('SELECT pin_hash AS pinHash FROM user_security WHERE user_id = ?').get(req.userId);
  const pinExists = Boolean(sec?.pinHash);
  return res.json({
    success: true,
    data: { pin_exists: pinExists, pin_length: 4, verification_required: pinExists },
  });
};

export const setSecurityPin = async (req, res, _next, db) => {
  const pin = String(req.body?.pin || '').trim();
  if (!/^\d{4}$/.test(pin)) {
    return res.status(400).json({ success: false, error: 'Security PIN must be exactly 4 digits.' });
  }
  await db.exec('BEGIN IMMEDIATE');
  try {
    const existing = await db.prepare(`SELECT * FROM user_security WHERE user_id = ? ${db.isPostgres ? 'FOR UPDATE' : ''}`).get(req.userId);
    if (existing?.pin_hash) {
      if (existing.locked_until && Date.parse(existing.locked_until) > Date.now()) {
        await db.exec('COMMIT');
        return res.status(429).json({ success: false, error: 'Too many failed attempts. Try again later.' });
      }
      const currentPin = String(req.body?.current_pin || '').trim();
      if (!/^\d{4}$/.test(currentPin) || !verifyPinHash(currentPin, existing.pin_hash)) {
        const attempts = Number(existing.failed_attempts || 0) + 1;
        const lockedUntil = attempts >= 5 ? new Date(Date.now() + 5 * 60_000).toISOString() : '';
        await db.prepare('UPDATE user_security SET failed_attempts = ?, locked_until = ?, updated_at = ? WHERE user_id = ?')
          .run(attempts, lockedUntil, new Date().toISOString(), req.userId);
        await db.exec('COMMIT');
        return res.status(attempts >= 5 ? 429 : 401).json({ success: false, error: attempts >= 5 ? 'Too many failed attempts. Try again later.' : 'Current PIN is required to change your security PIN.' });
      }
    }
    const now = new Date().toISOString();
    await db.prepare(`
      INSERT INTO user_security (user_id, pin_hash, failed_attempts, locked_until, pin_updated_at, updated_at)
      VALUES (?, ?, 0, '', ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        pin_hash = excluded.pin_hash,
        failed_attempts = 0,
        locked_until = '',
        pin_updated_at = excluded.pin_updated_at,
        updated_at = excluded.updated_at
    `).run(req.userId, hashPin(pin), now, now);
    await db.exec('COMMIT');
    return res.json({ success: true, message: 'Security PIN configured.' });
  } catch (error) {
    await db.exec('ROLLBACK').catch(() => {});
    throw error;
  }
};

export const verifySecurityPin = async (req, res, _next, db) => {
  const pin = String(req.body?.pin || '').trim();
  if (!/^\d{4}$/.test(pin)) {
    return res.status(400).json({ success: false, error: 'Enter a valid 4-digit PIN.' });
  }
  await db.exec('BEGIN IMMEDIATE');
  try {
    const sec = await db.prepare(`SELECT * FROM user_security WHERE user_id = ? ${db.isPostgres ? 'FOR UPDATE' : ''}`).get(req.userId);
    if (!sec || !sec.pin_hash) {
      await db.exec('COMMIT');
      return res.status(404).json({ success: false, error: 'Security PIN is not set.' });
    }
    if (sec.locked_until && Date.parse(sec.locked_until) > Date.now()) {
      await db.exec('COMMIT');
      return res.status(429).json({ success: false, error: 'Too many failed attempts. Try again later.' });
    }
    const ok = verifyPinHash(pin, sec.pin_hash);
    if (!ok) {
      const attempts = Number(sec.failed_attempts || 0) + 1;
      const lockedUntil = attempts >= 5 ? new Date(Date.now() + 5 * 60_000).toISOString() : '';
      await db.prepare('UPDATE user_security SET failed_attempts = ?, locked_until = ?, updated_at = ? WHERE user_id = ?')
        .run(attempts, lockedUntil, new Date().toISOString(), req.userId);
      await db.exec('COMMIT');
      return res.status(attempts >= 5 ? 429 : 401).json({ success: false, error: attempts >= 5 ? 'Too many failed attempts. Try again later.' : 'Incorrect PIN.' });
    }
    await db.prepare("UPDATE user_security SET failed_attempts = 0, locked_until = '', updated_at = ? WHERE user_id = ?")
      .run(new Date().toISOString(), req.userId);
    await db.exec('COMMIT');
    return res.json({ success: true, verified: true });
  } catch (error) {
    await db.exec('ROLLBACK').catch(() => {});
    throw error;
  }
};

export const listSupportTickets = async (req, res, _next, db) => {
  const rows = await db.prepare('SELECT id, subject, message, status, created_at AS createdAt FROM support_tickets WHERE user_id = ? ORDER BY created_at DESC LIMIT 30').all(req.userId);
  return res.json({ success: true, data: rows });
};

export const createSupportTicket = async (req, res, _next, db) => {
  const subject = cleanString(req.body?.subject, 160);
  const message = cleanString(req.body?.message, 1000);
  if (!subject || !message) {
    return res.status(400).json({ success: false, error: 'Subject and message are required.' });
  }
  const id = randomUUID();
  const createdAt = new Date().toISOString();
  await db.prepare('INSERT INTO support_tickets (id, user_id, subject, message, status, created_at) VALUES (?, ?, ?, ?, \'open\', ?)')
    .run(id, req.userId, subject, message, createdAt);
  return res.status(201).json({ success: true, data: { id, subject, status: 'open', createdAt } });
};

export const requestAccountDeletion = async (req, res, _next, db) => {
  const reason = cleanString(req.body?.reason, 400);
  const id = randomUUID();
  await db.prepare("INSERT INTO account_deletion_requests (id, user_id, reason, status, requested_at) VALUES (?, ?, ?, 'pending', ?)")
    .run(id, req.userId, reason, new Date().toISOString());
  return res.status(201).json({
    success: true,
    data: { request_id: id, status: 'pending' },
    message: 'Deletion request created. Confirm to revoke sessions and deactivate your account.',
  });
};

export const confirmAccountDeletion = async (req, res, _next, db) => {
  const now = new Date().toISOString();
  let uploadFiles = [];
  await db.exec('BEGIN IMMEDIATE');
  try {
    const request = await db.prepare(`SELECT id FROM account_deletion_requests WHERE user_id = ? AND status = 'pending' ORDER BY requested_at DESC LIMIT 1 ${db.isPostgres ? 'FOR UPDATE' : ''}`)
      .get(req.userId);
    if (!request) {
      await db.exec('COMMIT');
      return res.status(404).json({ success: false, code: 'DELETION_REQUEST_NOT_FOUND', error: 'Create an account deletion request before confirming it.' });
    }
    await db.prepare("UPDATE account_deletion_requests SET status = 'confirmed', confirmed_at = ? WHERE id = ?")
      .run(now, request.id);
    await db.prepare(`SELECT id FROM business_profiles WHERE user_id = ? ${db.isPostgres ? 'FOR UPDATE' : ''}`)
      .get(req.userId);
    uploadFiles = await getUserUploadFiles(db, req.userId);
    const result = await db.prepare('DELETE FROM users WHERE id = ?').run(req.userId);
    if (!result.changes) {
      await db.exec('ROLLBACK');
      return res.status(404).json({ success: false, code: 'ACCOUNT_NOT_FOUND', error: 'Account not found.' });
    }
    await db.exec('COMMIT');
  } catch (error) {
    await db.exec('ROLLBACK').catch(() => {});
    throw error;
  }

  const cleanupPending = await removeUserUploadFiles(uploadFiles);
  return res.json({
    success: true,
    message: 'Account and associated business data were deleted.',
    ...(cleanupPending ? { upload_cleanup_pending: cleanupPending } : {}),
  });
};
