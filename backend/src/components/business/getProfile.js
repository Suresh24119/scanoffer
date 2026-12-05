import { randomUUID } from 'node:crypto';
import { safeBusiness, safeUser } from '../../utils/helpers.js';

export const controller = async (req, res, _next, db) => {
  const user = await db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId);
  if (!user) return res.status(401).json({ error: 'User account not found.' });

  let business = await db.prepare('SELECT * FROM business_profiles WHERE user_id = ?').get(user.id);
  if (!business) {
    const newBusId = randomUUID();
    const defaultName = `${user.full_name || 'Merchant'}'s Shop`;
    await db.prepare(`
      INSERT INTO business_profiles (id, user_id, business_name, category, location, plan, status, created_at)
      VALUES (?, ?, ?, ?, '', 'free', 'active', ?)
    `).run(newBusId, user.id, defaultName, 'Retail', new Date().toISOString());
    business = await db.prepare('SELECT * FROM business_profiles WHERE id = ?').get(newBusId);
  }

  return res.json({
    success: true,
    business: safeBusiness(business),
    user: safeUser(user),
  });
};
