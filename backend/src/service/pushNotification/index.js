import Logger from '../logger/index.js';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

/**
 * Send push notifications via Expo Push Notification Service
 * @param {string|string[]} tokens - Expo push token(s) e.g. ExponentPushToken[xxx]
 * @param {{ title: string, body: string, data?: Record<string, any> }} payload
 */
export async function sendExpoPushNotification(tokens, { title, body, data = {} }) {
  const tokenList = (Array.isArray(tokens) ? tokens : [tokens]).filter(
    (t) => typeof t === 'string' && (t.startsWith('ExponentPushToken[') || t.startsWith('ExpoPushToken[')),
  );

  if (tokenList.length === 0) {
    return { sent: 0, skipped: true, reason: 'No valid Expo push tokens provided.' };
  }

  const messages = tokenList.map((to) => ({
    to,
    sound: 'default',
    title,
    body,
    data,
  }));

  try {
    const response = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(messages),
    });

    const result = await response.json();
    Logger.info(`🔔 [EXPO PUSH SENT] Tokens: ${tokenList.length}, Title: "${title}"`);
    return { sent: tokenList.length, result };
  } catch (err) {
    Logger.error('Expo push notification error:', err?.message || err);
    return { sent: 0, error: err?.message || 'Push send failed' };
  }
}
