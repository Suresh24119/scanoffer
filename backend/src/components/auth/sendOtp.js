import { randomInt, randomUUID } from 'node:crypto';
import { isEmailConfigured, sendOtpEmail } from '../../service/mail/index.js';
import { cleanString } from '../../utils/helpers.js';
import { hashOtp, purgeExpiredOtps } from '../../utils/otp.js';

export const controller = async (req, res, _next, db) => {
  await purgeExpiredOtps(db);
  const rawEmail = cleanString(req.body?.email, 254).toLowerCase();
  const type = req.body?.type === 'signup' ? 'signup' : 'login';

  if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
    return res.status(400).json({ error: 'Enter a valid email address to receive your OTP.' });
  }

  const existingUser = await db.prepare('SELECT id, full_name AS fullName FROM users WHERE email = ?').get(rawEmail);
  let pendingSignup = null;

  if (!isEmailConfigured()) {
    return res.status(503).json({ success: false, code: 'EMAIL_PROVIDER_NOT_CONFIGURED', error: 'Email verification is not configured on this server.' });
  }
  if (type === 'login' && !existingUser) {
    return res.status(404).json({ success: false, code: 'ACCOUNT_NOT_FOUND', error: 'No account was found for that email address.' });
  }
  if (type === 'signup' && existingUser) {
    return res.status(409).json({ error: 'An account with this email already exists. Please log in.' });
  }

  const previousOtp = await db.prepare('SELECT created_at FROM otps WHERE email = ? AND type = ?').get(rawEmail, type);
  const previousSentAt = Date.parse(previousOtp?.created_at || '');
  if (Number.isFinite(previousSentAt) && Date.now() - previousSentAt < 60_000) {
    return res.status(429).json({ success: false, code: 'OTP_COOLDOWN', error: 'Wait one minute before requesting another verification code.' });
  }

  const code = randomInt(100000, 1000000).toString();
  const otpId = randomUUID();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 10 * 60 * 1000).toISOString();

  const codeHash = hashOtp(code);
  await db.exec('BEGIN IMMEDIATE');
  try {
    if (db.isPostgres) {
      await db.prepare('SELECT pg_advisory_xact_lock(hashtext(?))').get(`otp:${type}:${rawEmail}`);
    }
    if (type === 'signup') {
      const account = await db.prepare('SELECT id FROM users WHERE email = ?').get(rawEmail);
      if (account) {
        await db.exec('ROLLBACK');
        return res.status(409).json({ success: false, error: 'An account with this email already exists. Please log in.' });
      }
      pendingSignup = await db.prepare(`SELECT id, otp_code, expires_at FROM pending_signups WHERE email = ? ${db.isPostgres ? 'FOR UPDATE' : ''}`).get(rawEmail);
    }
    const currentOtp = await db.prepare(`SELECT created_at FROM otps WHERE email = ? AND type = ? ${db.isPostgres ? 'FOR UPDATE' : ''}`).get(rawEmail, type);
    const currentSentAt = Date.parse(currentOtp?.created_at || '');
    if (Number.isFinite(currentSentAt) && Date.now() - currentSentAt < 60_000) {
      await db.exec('COMMIT');
      return res.status(429).json({ success: false, code: 'OTP_COOLDOWN', error: 'Wait one minute before requesting another verification code.' });
    }
    await db.prepare('DELETE FROM otps WHERE email = ? AND type = ?').run(rawEmail, type);
    await db.prepare('INSERT INTO otps (id, email, code, type, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(otpId, rawEmail, codeHash, type, expiresAt, now.toISOString());
    if (pendingSignup) {
      await db.prepare('UPDATE pending_signups SET otp_code = ?, expires_at = ?, otp_attempts = 0 WHERE id = ?')
        .run(codeHash, expiresAt, pendingSignup.id);
    }
    await db.exec('COMMIT');
  } catch (error) {
    await db.exec('ROLLBACK').catch(() => {});
    throw error;
  }

  try {
    await sendOtpEmail(rawEmail, code, type, existingUser?.fullName || '');
  } catch {
    await db.exec('BEGIN IMMEDIATE');
    try {
      await db.prepare('DELETE FROM otps WHERE id = ?').run(otpId);
      if (pendingSignup) {
        await db.prepare(`
          UPDATE pending_signups SET otp_code = ?, expires_at = ?
          WHERE id = ? AND otp_code = ?
        `).run(pendingSignup.otp_code, pendingSignup.expires_at, pendingSignup.id, codeHash);
      }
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
