import jwt from 'jsonwebtoken';
import env from '../../config/env.js';
import constant from '../../config/constant.js';
import db from '../../service/database/index.js';

const secret = env.jwtSecret;
if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
  throw new Error('Set JWT_SECRET in backend/.env to a random value of at least 32 characters.');
}

const { tokenOptions } = constant;

export function createToken(userId) {
  return jwt.sign({}, secret, { ...tokenOptions, subject: userId });
}

export async function requireAuth(req, res, next) {
  const authorization = req.get('authorization') || '';
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return res.status(401).json({ error: 'Sign in to continue.' });
  }

  let payload;
  try {
    payload = jwt.verify(match[1], secret, {
      algorithms: ['HS256'],
      audience: tokenOptions.audience,
      issuer: tokenOptions.issuer,
    });
    if (typeof payload !== 'object' || typeof payload.sub !== 'string') {
      return res.status(401).json({ error: 'Your session is invalid. Sign in again.' });
    }
  } catch {
    return res.status(401).json({ error: 'Your session expired. Sign in again.' });
  }

  try {
    const user = await db.prepare('SELECT status FROM users WHERE id = ?').get(payload.sub);
    if (!user) return res.status(401).json({ error: 'Account not found. Sign in again.' });
    if (user.status !== 'active') return res.status(403).json({ error: 'This account is inactive. Contact support for help.' });
    req.userId = payload.sub;
    return next();
  } catch (error) {
    return next(error);
  }
}
