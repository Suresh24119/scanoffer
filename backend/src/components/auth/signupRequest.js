import bcrypt from 'bcryptjs';
import { randomInt, randomUUID } from 'node:crypto';
import { isEmailConfigured, sendOtpEmail } from '../../service/mail/index.js';
import { cleanString, normalizePhone } from '../../utils/helpers.js';

export const controller = async (req, res, _next, db) => {
  const fullName = cleanString(req.body?.fullName, 100);
  const rawPhone = cleanString(req.body?.phone, 32);
  const rawEmail = cleanString(req.body?.email, 254).toLowerCase();
  const businessName = cleanString(req.body?.businessName, 120);
  const category = cleanString(req.body?.category, 80) || 'Retail';
  const location = cleanString(req.body?.location, 160) || '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const phone = normalizePhone(rawPhone);

  if (!fullName || !businessName || !phone || password.length < 8 || !rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
    return res.status(400).json({ error: 'Enter your name, valid phone and email, business name, and a password of at least 8 characters.' });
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

  const code = randomInt(100000, 1000000).toString();
  const passwordHash = await bcrypt.hash(password, 12);
  const pendingId = randomUUID();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 10 * 60 * 1000).toISOString();

  await db.prepare('DELETE FROM pending_signups WHERE email = ?').run(rawEmail);
  await db.prepare(`
    INSERT INTO pending_signups (id, email, full_name, phone, password_hash, business_name, category, location, otp_code, expires_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(pendingId, rawEmail, fullName, phone, passwordHash, businessName, category, location, code, expiresAt, now.toISOString());

  // Mirror into otps table for backup verification
  const otpId = randomUUID();
  await db.prepare('DELETE FROM otps WHERE email = ? AND type = ?').run(rawEmail, 'signup');
  await db.prepare('INSERT INTO otps (id, email, code, type, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(otpId, rawEmail, code, 'signup', expiresAt, now.toISOString());

  try {
    await sendOtpEmail(rawEmail, code, 'signup', fullName);
  } catch {
    return res.status(503).json({ success: false, code: 'EMAIL_DELIVERY_FAILED', error: 'Verification email could not be delivered. Please try again.' });
  }

  return res.json({
    success: true,
    message: `Verification code sent to ${rawEmail}.`,
  });
};
