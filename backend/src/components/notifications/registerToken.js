import { randomUUID } from 'node:crypto';
import { cleanString } from '../../utils/helpers.js';

export const controller = async (req, res, _next, db) => {
  const token = cleanString(req.body?.expoPushToken || req.body?.token, 255);
  const deviceType = cleanString(req.body?.deviceType, 30) || 'mobile';

  if (!token || (!token.startsWith('ExponentPushToken[') && !token.startsWith('ExpoPushToken['))) {
    return res.status(400).json({
      error: 'Valid Expo push token is required (e.g. ExponentPushToken[...]).',
    });
  }

  const now = new Date().toISOString();
  const id = randomUUID();

  await db.prepare(`
    INSERT INTO push_tokens (id, user_id, expo_push_token, device_type, updated_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(expo_push_token) DO UPDATE SET
      user_id = excluded.user_id,
      device_type = excluded.device_type,
      updated_at = excluded.updated_at
  `).run(id, req.userId, token, deviceType, now);

  return res.json({
    success: true,
    message: 'Expo push token registered successfully.',
    expoPushToken: token,
    updatedAt: now,
  });
};
