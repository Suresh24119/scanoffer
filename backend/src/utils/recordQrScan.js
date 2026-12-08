import { randomUUID } from 'node:crypto';
import { sendExpoPushNotification } from '../service/pushNotification/index.js';
import { classifyBrowser, classifyDevice } from './scanMetadata.js';

export async function recordQrScan(db, qr, { visitId = randomUUID(), userAgent = '' } = {}) {
  const scannedAt = new Date().toISOString();
  const scan = await db.prepare(`
    INSERT INTO scan_events (id, qr_code_id, scanned_at, device_type, browser_type, content_version, visit_id)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (qr_code_id, visit_id) WHERE visit_id <> '' DO NOTHING
  `).run(
    randomUUID(),
    qr.id,
    scannedAt,
    classifyDevice(String(userAgent).slice(0, 500)),
    classifyBrowser(String(userAgent).slice(0, 500)),
    Number(qr.contentVersion || 1),
    visitId,
  );

  if (scan.changes) {
    db.prepare('SELECT expo_push_token FROM push_tokens WHERE user_id = ?').all(qr.ownerUserId)
      .then((rows) => {
        const tokens = rows.map((row) => row.expo_push_token);
        if (tokens.length) {
          return sendExpoPushNotification(tokens, {
            title: 'New QR Scan!',
            body: `"${qr.title}" was just scanned by a customer.`,
            data: { qrId: qr.id, slug: qr.slug, scannedAt },
          });
        }
        return null;
      })
      .catch(() => {});
  }
  return Boolean(scan.changes);
}
