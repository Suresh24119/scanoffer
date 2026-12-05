import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { authPayload, cleanString, normalizePhone } from '../../utils/helpers.js';

export const controller = async (req, res, _next, db) => {
  const fullName = cleanString(req.body?.fullName, 100);
  const rawPhone = cleanString(req.body?.phone, 32);
  const email = cleanString(req.body?.email, 254).toLowerCase();
  const businessName = cleanString(req.body?.businessName, 120);
  const category = cleanString(req.body?.category, 80);
  const location = cleanString(req.body?.location, 160);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const phone = normalizePhone(rawPhone);

  if (
    fullName.length < 2 || !businessName || !category || !phone
    || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    || password.length < 8 || Buffer.byteLength(password, 'utf8') > 72
  ) {
    return res.status(400).json({
      error: 'Enter your name, an international phone number, a valid email, a business name and category, and a password of 8–72 bytes.',
    });
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const userId = randomUUID();
  const businessId = randomUUID();
  const createdAt = new Date().toISOString();

  await db.exec('BEGIN IMMEDIATE');
  try {
    await db.prepare(`INSERT INTO users (id, full_name, phone, email, password_hash, created_at)
      VALUES (?, ?, ?, ?, ?, ?)`).run(userId, fullName, phone, email, passwordHash, createdAt);
    await db.prepare(`INSERT INTO business_profiles (id, user_id, business_name, category, location, created_at)
      VALUES (?, ?, ?, ?, ?, ?)`).run(businessId, userId, businessName, category, location, createdAt);
    await db.exec('COMMIT');
  } catch (error) {
    await db.exec('ROLLBACK');
    throw error;
  }

  const user = await db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  const business = await db.prepare('SELECT * FROM business_profiles WHERE id = ?').get(businessId);
  return res.status(201).json(authPayload(user, business));
};
