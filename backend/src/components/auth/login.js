import bcrypt from 'bcryptjs';
import { authPayload, cleanString, normalizePhone } from '../../utils/helpers.js';

export const controller = async (req, res, _next, db) => {
  const rawIdentifier = cleanString(req.body?.identifier || req.body?.phone || req.body?.email, 254);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!rawIdentifier || !password || Buffer.byteLength(password, 'utf8') > 72) {
    return res.status(400).json({ error: 'Enter your email/phone and password.' });
  }

  let user = null;
  if (rawIdentifier.includes('@')) {
    user = await db.prepare('SELECT * FROM users WHERE email = ? COLLATE NOCASE').get(rawIdentifier.toLowerCase());
  } else {
    const phone = normalizePhone(rawIdentifier);
    user = phone ? await db.prepare('SELECT * FROM users WHERE phone = ?').get(phone) : null;
  }

  const passwordMatches = user ? await bcrypt.compare(password, user.password_hash) : false;
  if (!user || !passwordMatches) {
    return res.status(401).json({ error: 'Incorrect email/phone or password.' });
  }
  if (user.status !== 'active') {
    return res.status(403).json({ error: 'This account is inactive. Contact support for help.' });
  }

  const business = await db.prepare('SELECT * FROM business_profiles WHERE user_id = ?').get(user.id);
  return res.json(authPayload(user, business));
};
