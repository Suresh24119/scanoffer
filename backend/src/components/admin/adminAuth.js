import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import jwt from 'jsonwebtoken';
import env from '../../config/env.js';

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
    { expiresIn: '12h' },
  );
}

export function requireAdminAuth(req, res, next) {
  const header = String(req.headers.authorization || '');
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) {
    return res.status(401).json({ success: false, code: 'ADMIN_UNAUTHORIZED', error: 'Admin authentication required.' });
  }
  try {
    const payload = jwt.verify(token, env.jwtSecret);
    if (!payload || payload.type !== 'admin' || !payload.adminId) {
      return res.status(403).json({ success: false, code: 'ADMIN_FORBIDDEN', error: 'Merchant tokens cannot access admin endpoints.' });
    }
    req.adminId = String(payload.adminId);
    req.adminRole = String(payload.role || 'super_admin');
    return next();
  } catch {
    return res.status(401).json({ success: false, code: 'ADMIN_TOKEN_INVALID', error: 'Invalid or expired admin session.' });
  }
}
