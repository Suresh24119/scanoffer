import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { authPayload, cleanString, normalizePhone } from '../../utils/helpers.js';
import { purgeExpiredOtps, verifyOtp } from '../../utils/otp.js';

const MAX_OTP_ATTEMPTS = 5;

function invalidCode(res, attemptsLeft) {
  return res.status(attemptsLeft > 0 ? 400 : 429).json({
    success: false,
    code: attemptsLeft > 0 ? 'OTP_INVALID' : 'OTP_ATTEMPTS_EXCEEDED',
    error: attemptsLeft > 0
      ? 'Invalid verification code. Please check and try again.'
      : 'Too many incorrect codes. Request a new verification code.',
  });
}

export const controller = async (req, res, _next, db) => {
  const rawEmail = cleanString(req.body?.email, 254).toLowerCase();
  const code = cleanString(req.body?.otp, 10).trim();
  const type = req.body?.type === 'signup' ? 'signup' : 'login';

  if (!rawEmail || !/^\d{6}$/.test(code) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
    return res.status(400).json({ error: 'Enter a valid email and 6-digit verification code.' });
  }

  await purgeExpiredOtps(db);
  await db.exec('BEGIN IMMEDIATE');
  try {
    if (db.isPostgres) {
      await db.prepare('SELECT pg_advisory_xact_lock(hashtext(?))').get(`otp:${type}:${rawEmail}`);
    }
    if (type === 'login') {
      const record = await db.prepare(`SELECT * FROM otps WHERE email = ? AND type = ? ${db.isPostgres ? 'FOR UPDATE' : ''}`)
        .get(rawEmail, 'login');
      if (!record) {
        await db.exec('COMMIT');
        return invalidCode(res, 1);
      }
      if (new Date(record.expires_at).getTime() < Date.now()) {
        await db.prepare('DELETE FROM otps WHERE id = ?').run(record.id);
        await db.exec('COMMIT');
        return res.status(400).json({ error: 'Verification code has expired. Request a new code.' });
      }
      if (Number(record.attempts || 0) >= MAX_OTP_ATTEMPTS) {
        await db.prepare('DELETE FROM otps WHERE id = ?').run(record.id);
        await db.exec('COMMIT');
        return invalidCode(res, 0);
      }
      if (!verifyOtp(code, record.code)) {
        const attempts = Number(record.attempts || 0) + 1;
        await db.prepare('UPDATE otps SET attempts = ? WHERE id = ?').run(attempts, record.id);
        if (attempts >= MAX_OTP_ATTEMPTS) await db.prepare('DELETE FROM otps WHERE id = ?').run(record.id);
        await db.exec('COMMIT');
        return invalidCode(res, MAX_OTP_ATTEMPTS - attempts);
      }

      await db.prepare('DELETE FROM otps WHERE id = ?').run(record.id);
      const user = await db.prepare('SELECT * FROM users WHERE email = ?').get(rawEmail);
      if (!user) {
        await db.exec('COMMIT');
        return res.status(404).json({ error: 'No account was found for that email address.' });
      }
      if (user.status !== 'active') {
        await db.exec('COMMIT');
        return res.status(403).json({ error: 'This account is inactive. Contact support for help.' });
      }
      const business = await db.prepare('SELECT * FROM business_profiles WHERE user_id = ?').get(user.id);
      await db.exec('COMMIT');
      return res.json(authPayload(user, business));
    }

    const pending = await db.prepare(`SELECT * FROM pending_signups WHERE email = ? ${db.isPostgres ? 'FOR UPDATE' : ''}`).get(rawEmail);
    let fullName;
    let phone;
    let businessName;
    let category;
    let location;
    let passwordHash;

    if (pending) {
      if (new Date(pending.expires_at).getTime() < Date.now()) {
        await db.prepare('DELETE FROM pending_signups WHERE id = ?').run(pending.id);
        await db.prepare('DELETE FROM otps WHERE email = ? AND type = ?').run(rawEmail, 'signup');
        await db.exec('COMMIT');
        return res.status(400).json({ error: 'Verification code has expired. Please sign up again.' });
      }
      if (Number(pending.otp_attempts || 0) >= MAX_OTP_ATTEMPTS) {
        await db.prepare('DELETE FROM pending_signups WHERE id = ?').run(pending.id);
        await db.prepare('DELETE FROM otps WHERE email = ? AND type = ?').run(rawEmail, 'signup');
        await db.exec('COMMIT');
        return invalidCode(res, 0);
      }
      if (!verifyOtp(code, pending.otp_code)) {
        const attempts = Number(pending.otp_attempts || 0) + 1;
        await db.prepare('UPDATE pending_signups SET otp_attempts = ? WHERE id = ?').run(attempts, pending.id);
        if (attempts >= MAX_OTP_ATTEMPTS) {
          await db.prepare('DELETE FROM pending_signups WHERE id = ?').run(pending.id);
          await db.prepare('DELETE FROM otps WHERE email = ? AND type = ?').run(rawEmail, 'signup');
        }
        await db.exec('COMMIT');
        return invalidCode(res, MAX_OTP_ATTEMPTS - attempts);
      }

      fullName = pending.full_name;
      phone = pending.phone;
      businessName = pending.business_name;
      category = pending.category;
      location = pending.location;
      passwordHash = pending.password_hash;
    } else {
      const record = await db.prepare(`SELECT * FROM otps WHERE email = ? AND type = ? ${db.isPostgres ? 'FOR UPDATE' : ''}`).get(rawEmail, 'signup');
      if (!record) {
        await db.exec('COMMIT');
        return invalidCode(res, 1);
      }
      if (new Date(record.expires_at).getTime() < Date.now()) {
        await db.prepare('DELETE FROM otps WHERE id = ?').run(record.id);
        await db.exec('COMMIT');
        return res.status(400).json({ error: 'Verification code has expired. Request a new code.' });
      }
      if (Number(record.attempts || 0) >= MAX_OTP_ATTEMPTS) {
        await db.prepare('DELETE FROM otps WHERE id = ?').run(record.id);
        await db.exec('COMMIT');
        return invalidCode(res, 0);
      }
      if (!verifyOtp(code, record.code)) {
        const attempts = Number(record.attempts || 0) + 1;
        await db.prepare('UPDATE otps SET attempts = ? WHERE id = ?').run(attempts, record.id);
        if (attempts >= MAX_OTP_ATTEMPTS) await db.prepare('DELETE FROM otps WHERE id = ?').run(record.id);
        await db.exec('COMMIT');
        return invalidCode(res, MAX_OTP_ATTEMPTS - attempts);
      }

      const signupData = req.body?.signupData || {};
      fullName = cleanString(signupData.fullName, 100);
      const rawPhone = cleanString(signupData.phone, 32);
      phone = normalizePhone(rawPhone);
      businessName = cleanString(signupData.businessName, 120);
      category = cleanString(signupData.category, 80) || 'Retail';
      location = cleanString(signupData.location, 160) || '';
      const password = typeof signupData.password === 'string' ? signupData.password : '';
      if (
        !fullName || !businessName || !phone || password.length < 8
        || Buffer.byteLength(password, 'utf8') > 72
      ) {
        await db.exec('COMMIT');
        return res.status(400).json({ error: 'Complete signup details and a password of 8–72 bytes are required.' });
      }
      passwordHash = await bcrypt.hash(password, 12);
      await db.prepare('DELETE FROM otps WHERE id = ?').run(record.id);
    }

    if (!fullName || !businessName || !phone || !passwordHash) {
      await db.exec('COMMIT');
      return res.status(400).json({ error: 'Incomplete registration details. Please sign up again.' });
    }

    if (db.isPostgres) {
      await db.prepare('SELECT pg_advisory_xact_lock(hashtext(?))').get(`signup:phone:${phone}`);
    }
    const existingAccount = await db.prepare('SELECT id FROM users WHERE email = ? OR phone = ?').get(rawEmail, phone);
    if (existingAccount) {
      await db.exec('ROLLBACK');
      return res.status(409).json({ success: false, code: 'ACCOUNT_ALREADY_EXISTS', error: 'An account with this email or phone number already exists.' });
    }

    const userId = randomUUID();
    const businessId = randomUUID();
    const createdAt = new Date().toISOString();
    await db.prepare(`INSERT INTO users (id, full_name, phone, email, password_hash, created_at)
      VALUES (?, ?, ?, ?, ?, ?)`).run(userId, fullName, phone, rawEmail, passwordHash, createdAt);
    await db.prepare(`INSERT INTO business_profiles (id, user_id, business_name, category, location, created_at)
      VALUES (?, ?, ?, ?, ?, ?)`).run(businessId, userId, businessName, category, location, createdAt);
    await db.prepare('DELETE FROM pending_signups WHERE email = ?').run(rawEmail);
    await db.prepare('DELETE FROM otps WHERE email = ? AND type = ?').run(rawEmail, 'signup');
    const user = await db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    const business = await db.prepare('SELECT * FROM business_profiles WHERE id = ?').get(businessId);
    await db.exec('COMMIT');
    return res.status(201).json(authPayload(user, business));
  } catch (error) {
    await db.exec('ROLLBACK').catch(() => {});
    throw error;
  }
};
