import { recordQrActivity } from './activityLog.js';

export const controller = async (req, res, _next, db) => {
  const status = req.body?.status === 'paused' ? 'paused' : 'active';
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const existing = await db.prepare('SELECT status FROM qr_codes WHERE id = ? AND business_id = ? AND is_archived = 0')
    .get(req.params.id, business.id);
  if (!existing) return res.status(404).json({ error: 'QR code not found.' });
  const result = await db.prepare('UPDATE qr_codes SET status = ? WHERE id = ? AND business_id = ? AND is_archived = 0')
    .run(status, req.params.id, business.id);
  if (!result.changes) return res.status(404).json({ error: 'QR code not found.' });
  if (existing.status !== status) {
    await recordQrActivity(db, req.params.id, req.userId, status === 'active' ? 'qr_activated' : 'qr_deactivated');
  }

  return res.json({ success: true, status });
};
