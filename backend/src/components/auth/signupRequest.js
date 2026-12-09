import bcrypt from 'bcryptjs';
import { randomInt, randomUUID } from 'node:crypto';
import { isEmailConfigured, sendOtpEmail } from '../../service/mail/index.js';
import { cleanString, normalizePhone } from '../../utils/helpers.js';
import { hashOtp, purgeExpiredOtps } from '../../utils/otp.js';

export const controller = async (req, res, _next, db) => {
  await purgeExpiredOtps(db);
  const fullName = cleanString(req.body?.fullName, 100);
  const rawPhone = cleanString(req.body?.phone, 32);
  const rawEmail = cleanString(req.body?.email, 254).toLowerCase();
  const businessName = cleanString(req.body?.businessName, 120);
  const category = cleanString(req.body?.category, 80) || 'Retail';
  const location = cleanString(req.body?.location, 160) || '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const phone = normalizePhone(rawPhone);

  if (
    !fullName || !businessName || !phone || password.length < 8 || Buffer.byteLength(password, 'utf8') > 72
    || !rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)
  ) {
    return res.status(400).json({ error: 'Enter your name, valid phone and email, business name, and a password of 8–72 bytes.' });
  }
  if (!isEmailConfigured()) {
    return res.status(503).json({ success: false, code: 'EMAIL_PROVIDER_NOT_CONFIGURED', error: 'Email verification is not configured on this server.' });
  }

  const existingUser = await db.prepare('SELECT id FROM users WHERE email = ?').get(rawEmail);
  if (existingUser) {
    return res.status(409).json({ error: 'An account with this email already exists. Please log in.' });
  }
  const existingPhone = await db.prepare('SELECT id FROM users WHERE phone = ?').get(phone);
  if (existingPhone) {
    return res.status(409).json({ error: 'An account with this phone number already exists. Please log in.' });
  }

  const previousOtp = await db.prepare('SELECT created_at FROM otps WHERE email = ? AND type = ?').get(rawEmail, 'signup');
  const previousSentAt = Date.parse(previousOtp?.created_at || '');
  if (Number.isFinite(previousSentAt) && Date.now() - previousSentAt < 60_000) {
    return res.status(429).json({ success: false, code: 'OTP_COOLDOWN', error: 'Wait one minute before requesting another verification code.' });
  }

  const code = randomInt(100000, 1000000).toString();
  const passwordHash = await bcrypt.hash(password, 12);
  const pendingId = randomUUID();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 10 * 60 * 1000).toISOString();
  const codeHash = hashOtp(code);
  const otpId = randomUUID();

  await db.exec('BEGIN IMMEDIATE');
  try {
    if (db.isPostgres) {
      await db.prepare('SELECT pg_advisory_xact_lock(hashtext(?))').get(`otp:signup:${rawEmail}`);
      await db.prepare('SELECT pg_advisory_xact_lock(hashtext(?))').get(`signup:phone:${phone}`);
    }
    const account = await db.prepare('SELECT id FROM users WHERE email = ? OR phone = ?').get(rawEmail, phone);
    if (account) {
      await db.exec('ROLLBACK');
      return res.status(409).json({ success: false, code: 'ACCOUNT_ALREADY_EXISTS', error: 'An account with this email or phone number already exists.' });
    }
    const currentOtp = await db.prepare(`SELECT created_at FROM otps WHERE email = ? AND type = ? ${db.isPostgres ? 'FOR UPDATE' : ''}`).get(rawEmail, 'signup');
    const currentSentAt = Date.parse(currentOtp?.created_at || '');
    if (Number.isFinite(currentSentAt) && Date.now() - currentSentAt < 60_000) {
      await db.exec('COMMIT');
      return res.status(429).json({ success: false, code: 'OTP_COOLDOWN', error: 'Wait one minute before requesting another verification code.' });
    }

    await db.prepare('DELETE FROM pending_signups WHERE email = ?').run(rawEmail);
    await db.prepare(`
      INSERT INTO pending_signups (id, email, full_name, phone, password_hash, business_name, category, location, otp_code, expires_at, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(pendingId, rawEmail, fullName, phone, passwordHash, businessName, category, location, codeHash, expiresAt, now.toISOString());

    await db.prepare('DELETE FROM otps WHERE email = ? AND type = ?').run(rawEmail, 'signup');
    await db.prepare('INSERT INTO otps (id, email, code, type, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(otpId, rawEmail, codeHash, 'signup', expiresAt, now.toISOString());
    await db.exec('COMMIT');
  } catch (error) {
    await db.exec('ROLLBACK').catch(() => {});
    throw error;
  }

  try {
    await sendOtpEmail(rawEmail, code, 'signup', fullName);
  } catch {
    await db.exec('BEGIN IMMEDIATE');
    try {
      await db.prepare('DELETE FROM otps WHERE id = ?').run(otpId);
      await db.prepare('DELETE FROM pending_signups WHERE id = ?').run(pendingId);
      await db.exec('COMMIT');
    } catch (error) {
      await db.exec('ROLLBACK').catch(() => {});
      throw error;
    }
    return res.status(503).json({ success: false, code: 'EMAIL_DELIVERY_FAILED', error: 'Verification email could not be delivered. Please try again.' });
  }

  return res.json({
    success: true,
    message: `Verification code sent to ${rawEmail}.`,
  });
};
