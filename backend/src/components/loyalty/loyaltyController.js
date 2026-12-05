import { randomUUID } from 'node:crypto';
import { cleanString } from '../../utils/helpers.js';

export const getLoyaltyOverview = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const programs = await db.prepare(`
    SELECT id, name, reward_type AS rewardType, required_stamps AS requiredStamps,
           reward_description AS rewardDescription, is_active AS isActive, created_at AS createdAt
    FROM loyalty_programs
    WHERE business_id = ?
    ORDER BY created_at DESC
  `).all(business.id);

  const stamps = await db.prepare(`
    SELECT s.id, s.program_id AS programId, s.customer_phone AS customerPhone,
           s.customer_name AS customerName, s.stamps, s.updated_at AS updatedAt,
           p.name AS programName, p.required_stamps AS requiredStamps
    FROM loyalty_stamps s
    JOIN loyalty_programs p ON p.id = s.program_id
    WHERE p.business_id = ?
    ORDER BY s.updated_at DESC
    LIMIT 30
  `).all(business.id);

  return res.json({
    success: true,
    programs: programs.map((p) => ({ ...p, isActive: Boolean(p.isActive) })),
    customerStamps: stamps.map((s) => ({ ...s, rewardAvailable: s.stamps >= s.requiredStamps })),
  });
};

export const createProgram = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const name = cleanString(req.body?.name, 100);
  if (!name) return res.status(400).json({ error: 'Program name is required.' });

  const rewardType = cleanString(req.body?.rewardType, 30) || 'stamps';
  const requiredStamps = Math.max(1, Number(req.body?.requiredStamps || 5));
  const rewardDescription = cleanString(req.body?.rewardDescription, 300) || 'Free reward on completion';

  const id = randomUUID();
  const createdAt = new Date().toISOString();

  await db.prepare(`
    INSERT INTO loyalty_programs (id, business_id, name, reward_type, required_stamps, reward_description, is_active, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 1, ?)
  `).run(id, business.id, name, rewardType, requiredStamps, rewardDescription, createdAt);

  return res.status(201).json({
    success: true,
    data: { id, name, rewardType, requiredStamps, rewardDescription, isActive: true, createdAt },
  });
};

export const addStamps = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const programId = cleanString(req.body?.programId, 80);
  const customerPhone = cleanString(req.body?.customerPhone, 32);
  const customerName = cleanString(req.body?.customerName, 80) || 'Customer';
  const stampsToAdd = Math.max(1, Number(req.body?.stamps || 1));

  if (!programId || !customerPhone) {
    return res.status(400).json({ error: 'Program and customer phone are required.' });
  }

  const program = await db.prepare('SELECT * FROM loyalty_programs WHERE id = ? AND business_id = ?')
    .get(programId, business.id);
  if (!program) return res.status(404).json({ error: 'Loyalty program not found.' });

  const now = new Date().toISOString();
  const id = randomUUID();

  await db.prepare(`
    INSERT INTO loyalty_stamps (id, program_id, customer_phone, customer_name, stamps, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(program_id, customer_phone) DO UPDATE SET
      stamps = loyalty_stamps.stamps + excluded.stamps,
      customer_name = COALESCE(NULLIF(excluded.customer_name, ''), loyalty_stamps.customer_name),
      updated_at = excluded.updated_at
  `).run(id, programId, customerPhone, customerName, stampsToAdd, now);

  const updated = await db.prepare('SELECT * FROM loyalty_stamps WHERE program_id = ? AND customer_phone = ?')
    .get(programId, customerPhone);

  return res.json({
    success: true,
    data: {
      customerPhone,
      totalStamps: updated.stamps,
      requiredStamps: program.required_stamps,
      rewardAvailable: updated.stamps >= program.required_stamps,
    },
  });
};
