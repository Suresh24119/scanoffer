import { randomUUID } from 'node:crypto';
import { cleanString, safeBusiness, safeUser } from '../../utils/helpers.js';

export const controller = async (req, res, _next, db) => {
  const user = await db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId);
  if (!user) return res.status(401).json({ error: 'User account not found.' });

  const businessName = cleanString(req.body?.businessName || req.body?.name, 120);
  const category = cleanString(req.body?.category, 80) || 'Retail';
  const location = cleanString(req.body?.location, 200) || '';
  const description = cleanString(req.body?.description, 500) || '';
  const phone = cleanString(req.body?.phone, 32) || user.phone;
  const website = cleanString(req.body?.website, 200) || '';
  const logoUrl = cleanString(req.body?.logoUrl, 500) || '';
  const ownerName = cleanString(req.body?.ownerName || req.body?.fullName, 100);

  if (!businessName) {
    return res.status(400).json({ error: 'Business name is required.' });
  }

  let business = await db.prepare('SELECT * FROM business_profiles WHERE user_id = ?').get(user.id);
  if (!business) {
    const newBusId = randomUUID();
    await db.prepare(`
      INSERT INTO business_profiles (id, user_id, business_name, category, location, description, phone, website, logo_url, plan, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'free', 'active', ?)
    `).run(newBusId, user.id, businessName, category, location, description, phone, website, logoUrl, new Date().toISOString());
    business = await db.prepare('SELECT * FROM business_profiles WHERE id = ?').get(newBusId);
  } else {
    await db.prepare(`
      UPDATE business_profiles
      SET business_name = ?, category = ?, location = ?, description = ?, phone = ?, website = ?, logo_url = ?
      WHERE id = ?
    `).run(businessName, category, location, description, phone, website, logoUrl, business.id);
    business = await db.prepare('SELECT * FROM business_profiles WHERE id = ?').get(business.id);
  }

  if (ownerName && ownerName !== user.full_name) {
    await db.prepare('UPDATE users SET full_name = ? WHERE id = ?').run(ownerName, user.id);
    user.full_name = ownerName;
  }

  return res.json({
    success: true,
    message: 'Business profile updated successfully.',
    business: safeBusiness(business),
    user: safeUser(user),
  });
};
