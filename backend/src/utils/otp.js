import { createHmac, timingSafeEqual } from 'node:crypto';
import env from '../config/env.js';

const PREFIX = 'hmac-sha256:';

export function hashOtp(code) {
  const digest = createHmac('sha256', env.jwtSecret).update(String(code)).digest('hex');
  return `${PREFIX}${digest}`;
}

export function verifyOtp(code, storedValue) {
  const stored = String(storedValue || '');
  if (stored.startsWith(PREFIX)) {
    const actual = Buffer.from(hashOtp(code).slice(PREFIX.length), 'hex');
    const expected = Buffer.from(stored.slice(PREFIX.length), 'hex');
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  }

  // Allow only short-lived pre-upgrade OTP rows to finish during a rolling local deployment.
  const actual = Buffer.from(String(code));
  const expected = Buffer.from(stored);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export async function purgeExpiredOtps(db) {
  const now = new Date().toISOString();
  await db.prepare('DELETE FROM otps WHERE expires_at <= ?').run(now);
  await db.prepare('DELETE FROM pending_signups WHERE expires_at <= ?').run(now);
}
