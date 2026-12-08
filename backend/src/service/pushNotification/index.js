import Logger from '../logger/index.js';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const EXPO_BATCH_SIZE = 100;
const PUSH_CONCURRENCY = 4;

async function sendBatch(messages) {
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

    if (!response.ok) {
      Logger.warn(`[push] provider rejected notification batch (${response.status})`);
      return { sent: 0, failed: messages.length };
    }
    const result = await response.json();
    return { sent: messages.length, failed: 0, result };
  } catch {
    Logger.error('[push] notification provider request failed');
    return { sent: 0, failed: messages.length };
  }
}

/**
 * Send push notifications via Expo Push Notification Service (auto-chunked in batches of 100)
 * @param {string|string[]} tokens - Expo push token(s) e.g. ExponentPushToken[xxx]
 * @param {{ title: string, body: string, data?: Record<string, any> }} payload
 */
export async function sendExpoPushNotification(tokens, { title, body, data = {} }) {
  const tokenList = [...new Set(
    (Array.isArray(tokens) ? tokens : [tokens]).filter(
      (t) => typeof t === 'string' && (t.startsWith('ExponentPushToken[') || t.startsWith('ExpoPushToken[')),
    ),
  )];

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

  const batches = [];
  for (let i = 0; i < messages.length; i += EXPO_BATCH_SIZE) {
    batches.push(messages.slice(i, i + EXPO_BATCH_SIZE));
  }

  let totalSent = 0;
  let totalFailed = 0;
  let lastResult = null;

  for (let i = 0; i < batches.length; i += PUSH_CONCURRENCY) {
    const wave = batches.slice(i, i + PUSH_CONCURRENCY);
    const results = await Promise.all(wave.map((batch) => sendBatch(batch)));
    for (const r of results) {
      totalSent += r.sent;
      totalFailed += r.failed;
      if (r.result) lastResult = r.result;
    }
  }

  Logger.info(`[push] notification batches submitted (${totalSent}/${tokenList.length} token(s), ${batches.length} batch(es))`);
  return {
    sent: totalSent,
    failed: totalFailed,
    batches: batches.length,
    result: lastResult,
  };
}
