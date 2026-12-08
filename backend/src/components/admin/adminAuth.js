import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import jwt from 'jsonwebtoken';
import env from '../../config/env.js';
import db from '../../service/database/index.js';

export function hashAdminPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyAdminPassword(password, stored) {
  const [salt, expected] = String(stored || '').split(':');
  if (!salt || !expected) return false;
  const actual = scryptSync(String(password), salt, 64).toString('hex');
  try {
    return timingSafeEqual(Buffer.from(actual, 'hex'), Buffer.from(expected, 'hex'));
  } catch {
    return false;
  }
}

export function signAdminToken(admin) {
  return jwt.sign(
    { adminId: admin.id, role: admin.role_key, type: 'admin' },
    env.jwtSecret,
    { algorithm: 'HS256', expiresIn: '12h' },
  );
}

export async function requireAdminAuth(req, res, next) {
  const header = String(req.headers.authorization || '');
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) {
    return res.status(401).json({ success: false, code: 'ADMIN_UNAUTHORIZED', error: 'Admin authentication required.' });
  }
  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
  } catch {
    return res.status(401).json({ success: false, code: 'ADMIN_TOKEN_INVALID', error: 'Invalid or expired admin session.' });
  }

  if (!payload || payload.type !== 'admin' || typeof payload.adminId !== 'string') {
    return res.status(403).json({ success: false, code: 'ADMIN_FORBIDDEN', error: 'Merchant tokens cannot access admin endpoints.' });
  }

  try {
    const admin = await db.prepare('SELECT role_key, status FROM admin_users WHERE id = ?').get(payload.adminId);
    if (!admin || admin.status !== 'active') {
      return res.status(403).json({ success: false, code: 'ADMIN_ACCOUNT_INACTIVE', error: 'This administrator account is unavailable.' });
    }
    req.adminId = payload.adminId;
    req.adminRole = String(admin.role_key || '');
    return next();
  } catch (error) {
    return next(error);
  }
}
