import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { authPayload, cleanString, normalizePhone } from '../../utils/helpers.js';

export const controller = async (req, res, _next, db) => {
  const fullName = cleanString(req.body?.fullName || req.body?.full_name, 100);
  const rawPhone = cleanString(req.body?.phone, 32);
  const phone = normalizePhone(rawPhone);
  const email = cleanString(req.body?.email, 254).toLowerCase();
  const businessName = cleanString(req.body?.businessName || req.body?.business_name, 120);
  const category = cleanString(req.body?.category, 80) || 'Retail';
  const location = cleanString(req.body?.location, 160) || '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (
    !fullName
    || !phone
    || !email
    || !businessName
    || password.length < 8
    || Buffer.byteLength(password, 'utf8') > 72
    || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    return res.status(400).json({
      success: false,
      code: 'INVALID_REGISTRATION',
      error: 'Enter your name, valid phone and email, business name, and a password of 8–72 bytes.',
    });
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const userId = randomUUID();
  const businessId = randomUUID();
  const createdAt = new Date().toISOString();

  await db.exec('BEGIN IMMEDIATE');
  try {
    if (db.isPostgres) {
      await db.prepare('SELECT pg_advisory_xact_lock(hashtext(?))').get(`signup:email:${email}`);
      await db.prepare('SELECT pg_advisory_xact_lock(hashtext(?))').get(`signup:phone:${phone}`);
    }

    const existing = await db.prepare('SELECT id FROM users WHERE email = ? OR phone = ?').get(email, phone);
    if (existing) {
      await db.exec('ROLLBACK');
      return res.status(409).json({
        success: false,
        code: 'ACCOUNT_ALREADY_EXISTS',
        error: 'An account with this email or phone number already exists. Please log in.',
      });
    }

    await db.prepare(`
      INSERT INTO users (id, full_name, phone, email, password_hash, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(userId, fullName, phone, email, passwordHash, createdAt);
    await db.prepare(`
      INSERT INTO business_profiles (id, user_id, business_name, category, location, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(businessId, userId, businessName, category, location, createdAt);

    const user = await db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    const business = await db.prepare('SELECT * FROM business_profiles WHERE id = ?').get(businessId);
    await db.exec('COMMIT');
    return res.status(201).json(authPayload(user, business));
  } catch (error) {
    await db.exec('ROLLBACK').catch(() => {});
    throw error;
  }
};
