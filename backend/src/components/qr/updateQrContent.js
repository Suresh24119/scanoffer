import { randomUUID } from 'node:crypto';
import { cleanString } from '../../utils/helpers.js';

export const controller = async (req, res, _next, db) => {
  const title = cleanString(req.body?.title, 100);
  const contentType = cleanString(req.body?.contentType, 40) || 'offer';
  const destination = cleanString(req.body?.destination, 500) || '';
  const description = cleanString(req.body?.description, 400) || '';
  const updatedAt = new Date().toISOString();

  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const existing = await db.prepare('SELECT id, title FROM qr_codes WHERE id = ? AND business_id = ?')
    .get(req.params.id, business.id);
  if (!existing) return res.status(404).json({ error: 'QR code not found.' });

  const prevContent = await db.prepare('SELECT content_type, destination, description FROM qr_contents WHERE qr_id = ?')
    .get(existing.id);

  await db.exec('BEGIN IMMEDIATE');
  try {
    if (prevContent) {
      await db.prepare(`
        INSERT INTO qr_content_history (id, qr_id, content_type, destination, description, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(randomUUID(), existing.id, prevContent.content_type, prevContent.destination, prevContent.description, updatedAt);
    }

    if (title) {
      await db.prepare('UPDATE qr_codes SET title = ? WHERE id = ?').run(title, existing.id);
    }

    await db.prepare(`
      INSERT INTO qr_contents (qr_id, content_type, destination, description, is_dynamic, updated_at)
      VALUES (?, ?, ?, ?, 1, ?)
      ON CONFLICT(qr_id) DO UPDATE SET
        content_type = excluded.content_type,
        destination = excluded.destination,
        description = excluded.description,
        updated_at = excluded.updated_at
    `).run(existing.id, contentType, destination, description, updatedAt);
    await db.exec('COMMIT');
  } catch (err) {
    await db.exec('ROLLBACK');
    throw err;
  }

  return res.json({
    success: true,
    message: 'Content updated successfully. Your existing QR code is ready to scan.',
    updatedAt,
  });
};
