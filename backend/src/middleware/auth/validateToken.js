import jwt from 'jsonwebtoken';
import env from '../../config/env.js';
import constant from '../../config/constant.js';

const secret = env.jwtSecret;
if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
  throw new Error('Set JWT_SECRET in backend/.env to a random value of at least 32 characters.');
}

const { tokenOptions } = constant;

export function createToken(userId) {
  return jwt.sign({}, secret, { ...tokenOptions, subject: userId });
}

export function requireAuth(req, res, next) {
  const authorization = req.get('authorization') || '';
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return res.status(401).json({ error: 'Sign in to continue.' });
  }

  try {
    const payload = jwt.verify(match[1], secret, {
      algorithms: ['HS256'],
      audience: tokenOptions.audience,
      issuer: tokenOptions.issuer,
    });
    if (typeof payload !== 'object' || typeof payload.sub !== 'string') {
      return res.status(401).json({ error: 'Your session is invalid. Sign in again.' });
    }
    req.userId = payload.sub;
    return next();
  } catch {
    return res.status(401).json({ error: 'Your session expired. Sign in again.' });
  }
}
