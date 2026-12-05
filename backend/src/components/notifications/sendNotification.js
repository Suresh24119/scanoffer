import { randomUUID } from 'node:crypto';
import { sendExpoPushNotification } from '../../service/pushNotification/index.js';
import { cleanString } from '../../utils/helpers.js';

export const controller = async (req, res, _next, db) => {
  const title = cleanString(req.body?.title, 120) || 'ScanOffer Alert';
  const body = cleanString(req.body?.body || req.body?.message, 500);
  const data = req.body?.data && typeof req.body.data === 'object' ? req.body.data : {};
  const sentAt = new Date().toISOString();

  if (!body) {
    return res.status(400).json({ error: 'Notification body/message is required.' });
  }

  const tokensRows = await db.prepare('SELECT expo_push_token FROM push_tokens WHERE user_id = ?').all(req.userId);
  const tokens = tokensRows.map((row) => row.expo_push_token);

  const notificationId = randomUUID();
  await db.prepare(`
    INSERT INTO notifications (id, user_id, title, body, data, is_read, sent_at)
    VALUES (?, ?, ?, ?, ?, 0, ?)
  `).run(notificationId, req.userId, title, body, JSON.stringify({ ...data, sentAt }), sentAt);

  const pushResult = await sendExpoPushNotification(tokens, {
    title,
    body,
    data: { ...data, notificationId, sentAt },
  });

  return res.status(201).json({
    success: true,
    notification: {
      id: notificationId,
      title,
      body,
      data: { ...data, sentAt },
      isRead: false,
      sentAt,
    },
    pushDelivery: pushResult,
  });
};
