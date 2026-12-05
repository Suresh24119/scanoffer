import { randomUUID } from 'node:crypto';
import { authPayload, cleanString, normalizePhone } from '../../utils/helpers.js';

export const controller = async (req, res, _next, db) => {
  const rawEmail = cleanString(req.body?.email, 254).toLowerCase();
  const code = cleanString(req.body?.otp, 10).trim();
  const type = req.body?.type === 'signup' ? 'signup' : 'login';

  if (!rawEmail || !code || code.length < 6) {
    return res.status(400).json({ error: 'Enter your 6-digit verification code.' });
  }

  if (type === 'login') {
    const record = await db.prepare('SELECT * FROM otps WHERE email = ? AND code = ? AND type = ?')
      .get(rawEmail, code, 'login');

    if (!record) {
      return res.status(400).json({ error: 'Invalid verification code. Please check and try again.' });
    }

    if (new Date(record.expires_at).getTime() < Date.now()) {
      await db.prepare('DELETE FROM otps WHERE id = ?').run(record.id);
      return res.status(400).json({ error: 'Verification code has expired. Request a new code.' });
    }

    await db.prepare('DELETE FROM otps WHERE id = ?').run(record.id);

    const user = await db.prepare('SELECT * FROM users WHERE email = ?').get(rawEmail);
    if (!user) return res.status(404).json({ error: 'No account was found for that email address.' });
    const business = await db.prepare('SELECT * FROM business_profiles WHERE user_id = ?').get(user.id);

    return res.json(authPayload(user, business));
  }

  if (type === 'signup') {
    const pending = await db.prepare('SELECT * FROM pending_signups WHERE email = ?').get(rawEmail);

    let fullName;
    let phone;
    let businessName;
    let category;
    let location;
    let passwordHash;

    if (pending) {
      if (pending.otp_code !== code) {
        return res.status(400).json({ error: 'Invalid verification code. Please check and try again.' });
      }
      if (new Date(pending.expires_at).getTime() < Date.now()) {
        await db.prepare('DELETE FROM pending_signups WHERE id = ?').run(pending.id);
        return res.status(400).json({ error: 'Verification code has expired. Please sign up again.' });
      }

      fullName = pending.full_name;
      phone = pending.phone;
      businessName = pending.business_name;
      category = pending.category;
      location = pending.location;
      passwordHash = pending.password_hash;
    } else {
      const record = await db.prepare('SELECT * FROM otps WHERE email = ? AND code = ? AND type = ?')
        .get(rawEmail, code, 'signup');
      if (!record) {
        return res.status(400).json({ error: 'Invalid verification code. Please check and try again.' });
      }
      if (new Date(record.expires_at).getTime() < Date.now()) {
        await db.prepare('DELETE FROM otps WHERE id = ?').run(record.id);
        return res.status(400).json({ error: 'Verification code has expired. Request a new code.' });
      }

      const signupData = req.body?.signupData || {};
      fullName = cleanString(signupData.fullName, 100);
      const rawPhone = cleanString(signupData.phone, 32);
      businessName = cleanString(signupData.businessName, 120);
      category = cleanString(signupData.category, 80) || 'Retail';
      location = cleanString(signupData.location, 160) || '';
      const password = typeof signupData.password === 'string' && signupData.password.length >= 8
        ? signupData.password
        : 'Password123!';
      phone = normalizePhone(rawPhone) || rawPhone || `+91${Date.now().toString().slice(-10)}`;
      passwordHash = await bcrypt.hash(password, 12);
    }

    if (!fullName || !businessName) {
      return res.status(400).json({ error: 'Incomplete registration details. Please sign up again.' });
    }

    const userId = randomUUID();
    const businessId = randomUUID();
    const createdAt = new Date().toISOString();

    await db.exec('BEGIN IMMEDIATE');
    try {
      await db.prepare(`INSERT INTO users (id, full_name, phone, email, password_hash, created_at)
        VALUES (?, ?, ?, ?, ?, ?)`).run(userId, fullName, phone, rawEmail, passwordHash, createdAt);
      await db.prepare(`INSERT INTO business_profiles (id, user_id, business_name, category, location, created_at)
        VALUES (?, ?, ?, ?, ?, ?)`).run(businessId, userId, businessName, category, location, createdAt);
      await db.prepare('DELETE FROM pending_signups WHERE email = ?').run(rawEmail);
      await db.prepare('DELETE FROM otps WHERE email = ? AND type = ?').run(rawEmail, 'signup');
      await db.exec('COMMIT');
    } catch (err) {
      await db.exec('ROLLBACK');
      throw err;
    }

    const user = await db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    const business = await db.prepare('SELECT * FROM business_profiles WHERE id = ?').get(businessId);
    return res.status(201).json(authPayload(user, business));
  }

  return res.status(400).json({ error: 'Unknown verification type.' });
};
