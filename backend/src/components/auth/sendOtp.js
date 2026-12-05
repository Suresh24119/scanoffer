import { randomInt, randomUUID } from 'node:crypto';
import { isEmailConfigured, sendOtpEmail } from '../../service/mail/index.js';
import { cleanString } from '../../utils/helpers.js';

export const controller = async (req, res, _next, db) => {
  const rawEmail = cleanString(req.body?.email, 254).toLowerCase();
  const type = req.body?.type === 'signup' ? 'signup' : 'login';

  if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
    return res.status(400).json({ error: 'Enter a valid email address to receive your OTP.' });
  }

  const existingUser = await db.prepare('SELECT id, full_name AS fullName FROM users WHERE email = ?').get(rawEmail);

  if (!isEmailConfigured()) {
    return res.status(503).json({ success: false, code: 'EMAIL_PROVIDER_NOT_CONFIGURED', error: 'Email verification is not configured on this server.' });
  }
  if (type === 'login' && !existingUser) {
    return res.status(404).json({ success: false, code: 'ACCOUNT_NOT_FOUND', error: 'No account was found for that email address.' });
  }
  if (type === 'signup' && existingUser) {
    return res.status(409).json({ error: 'An account with this email already exists. Please log in.' });
  }

  const code = randomInt(100000, 1000000).toString();
  const otpId = randomUUID();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 10 * 60 * 1000).toISOString();

  await db.prepare('DELETE FROM otps WHERE email = ? AND type = ?').run(rawEmail, type);
  await db.prepare('INSERT INTO otps (id, email, code, type, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(otpId, rawEmail, code, type, expiresAt, now.toISOString());

  try {
    await sendOtpEmail(rawEmail, code, type, existingUser?.fullName || '');
  } catch {
    return res.status(503).json({ success: false, code: 'EMAIL_DELIVERY_FAILED', error: 'Verification email could not be delivered. Please try again.' });
  }

  return res.json({
    success: true,
    message: `Verification code sent to ${rawEmail}.`,
  });
};
