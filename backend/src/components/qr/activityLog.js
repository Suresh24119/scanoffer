import { randomUUID } from 'node:crypto';

export async function recordQrActivity(db, qrId, userId, action, metadata = {}, createdAt = new Date().toISOString()) {
  await db.prepare(`
    INSERT INTO qr_activity_logs (id, qr_id, user_id, action, metadata_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(randomUUID(), qrId, userId, action, JSON.stringify(metadata), createdAt);
}
