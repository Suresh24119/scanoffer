import { randomUUID } from 'node:crypto';
import { getPlanById } from '../../config/plans.js';
import Logger from '../../service/logger/index.js';
import { sendExpoPushNotification } from '../../service/pushNotification/index.js';

const DEFAULT_TIMEZONE = process.env.NOTIFICATION_TIMEZONE || 'Asia/Kolkata';
const completedSlotKeys = new Set();

export function getTimeParts(now = new Date(), timeZone = DEFAULT_TIMEZONE) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const parts = {};
  for (const part of formatter.formatToParts(now)) {
    if (part.type !== 'literal') {
      parts[part.type] = part.value;
    }
  }

  const hourNum = Number(parts.hour) % 24;
  const minuteNum = Number(parts.minute);
  return {
    dateKey: `${parts.year}-${parts.month}-${parts.day}`,
    hour: hourNum,
    minute: minuteNum,
  };
}

async function getAlreadySentUserIds(db, jobKey) {
  const rows = await db
    .prepare('SELECT DISTINCT user_id FROM notifications WHERE data LIKE ?')
    .all(`%"jobKey":"${jobKey}"%`);
  return new Set(rows.map((row) => row.user_id));
}

async function dispatchNotificationToUser(db, userId, { title, body, data, pushEnabled = true }) {
  const sentAt = new Date().toISOString();
  const notificationId = randomUUID();
  const payloadData = { ...(data || {}), sentAt };

  await db
    .prepare(`
      INSERT INTO notifications (id, user_id, title, body, data, is_read, sent_at)
      VALUES (?, ?, ?, ?, ?, 0, ?)
    `)
    .run(notificationId, userId, title, body, JSON.stringify(payloadData), sentAt);

  if (!pushEnabled) {
    return { notificationId, pushSent: 0 };
  }

  const tokenRows = await db
    .prepare('SELECT expo_push_token FROM push_tokens WHERE user_id = ?')
    .all(userId);
  const tokens = tokenRows.map((row) => row.expo_push_token);

  if (tokens.length === 0) {
    return { notificationId, pushSent: 0 };
  }

  const pushResult = await sendExpoPushNotification(tokens, {
    title,
    body,
    data: { ...payloadData, notificationId },
  });

  return { notificationId, pushSent: Number(pushResult?.sent || 0) };
}

const DB_INSERT_CHUNK_SIZE = 100;

export async function runDailyGreetingJob(db, slotType, dateKey) {
  const jobKey = `${slotType}:${dateKey}`;
  if (completedSlotKeys.has(jobKey)) {
    return { skipped: true, jobKey };
  }

  const isMorning = slotType === 'daily_morning';
  const title = isMorning ? 'Good Morning! ☀️' : 'Good Night! 🌙';
  const body = isMorning
    ? 'Have a great day ahead! Check your ScanOffer QR scans and active offers today.'
    : "Great work today! Your ScanOffer QR codes are ready for tomorrow's customers.";

  const alreadySentUsers = await getAlreadySentUserIds(db, jobKey);
  const users = await db
    .prepare(`
      SELECT u.id, np.push_enabled
      FROM users u
      LEFT JOIN notification_preferences np ON np.user_id = u.id
      WHERE u.status = 'active'
    `)
    .all();

  const targetUsers = users.filter((u) => !alreadySentUsers.has(u.id));
  if (targetUsers.length === 0) {
    completedSlotKeys.add(jobKey);
    return { skipped: false, jobKey, sentCount: 0 };
  }

  const sentAt = new Date().toISOString();
  const payloadJson = JSON.stringify({ type: slotType, jobKey, sentAt });
  const pushEligibleUserIds = new Set();

  // Batch insert into notifications (100 rows per SQL statement) to avoid 2000+ round-trips
  for (let i = 0; i < targetUsers.length; i += DB_INSERT_CHUNK_SIZE) {
    const chunk = targetUsers.slice(i, i + DB_INSERT_CHUNK_SIZE);
    const placeholders = chunk.map(() => '(?, ?, ?, ?, ?, 0, ?)').join(', ');
    const params = [];

    for (const user of chunk) {
      params.push(randomUUID(), user.id, title, body, payloadJson, sentAt);
      const pushEnabled = user.push_enabled === null || user.push_enabled === undefined
        ? true
        : Boolean(user.push_enabled);
      if (pushEnabled) {
        pushEligibleUserIds.add(user.id);
      }
    }

    await db
      .prepare(`
        INSERT INTO notifications (id, user_id, title, body, data, is_read, sent_at)
        VALUES ${placeholders}
      `)
      .run(...params);

    // Yield to event loop so live API requests never stall
    await new Promise((resolve) => setImmediate(resolve));
  }

  // Single bulk query for all push tokens instead of 2000+ per-user queries
  if (pushEligibleUserIds.size > 0) {
    const tokenRows = await db
      .prepare('SELECT user_id, expo_push_token FROM push_tokens')
      .all();
    const tokens = tokenRows
      .filter((row) => pushEligibleUserIds.has(row.user_id))
      .map((row) => row.expo_push_token);

    if (tokens.length > 0) {
      await sendExpoPushNotification(tokens, {
        title,
        body,
        data: { type: slotType, jobKey, sentAt },
      });
    }
  }

  completedSlotKeys.add(jobKey);
  Logger.info(`[notifications] ${jobKey} dispatched to ${targetUsers.length} user(s)`);
  return { skipped: false, jobKey, sentCount: targetUsers.length };
}

const PLAN_CHECK_INTERVAL_MS = 15 * 60 * 1000;
let lastPlanCheckAt = 0;

async function getSentPlanJobKeys(db) {
  const rows = await db
    .prepare(`
      SELECT user_id, data
      FROM notifications
      WHERE data LIKE '%"plan_ended:%' OR data LIKE '%"plan_expiring:%'
    `)
    .all();

  const keys = new Set();
  for (const row of rows) {
    try {
      const parsed = JSON.parse(row.data || '{}');
      if (parsed?.jobKey) {
        keys.add(`${row.user_id}:${parsed.jobKey}`);
      }
    } catch {
      // ignore malformed JSON
    }
  }
  return keys;
}

export async function processPlanExpiryNotifications(db, dateKey) {
  const now = new Date();
  const nowIso = now.toISOString();
  const threeDaysLaterIso = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000).toISOString();
  let notifiedCount = 0;

  const sentPlanKeys = await getSentPlanJobKeys(db);

  // 1. Expired subscriptions (still marked active/cancelled or recently expired)
  const expiredSubs = await db
    .prepare(`
      SELECT s.id, s.user_id, s.plan_id, s.status, s.expires_at, np.push_enabled, u.status AS userStatus
      FROM subscriptions s
      JOIN users u ON u.id = s.user_id
      LEFT JOIN notification_preferences np ON np.user_id = s.user_id
      WHERE s.expires_at IS NOT NULL
        AND s.expires_at <= ?
        AND s.status IN ('active', 'cancelled', 'expired')
        AND s.plan_id != 'free'
    `)
    .all(nowIso);

  for (const sub of expiredSubs) {
    if (sub.status === 'active' || sub.status === 'cancelled') {
      await db
        .prepare("UPDATE subscriptions SET status = 'expired', updated_at = ? WHERE id = ?")
        .run(nowIso, sub.id);

      // Only downgrade business_profiles.plan if user has no other active subscription
      const newerActive = await db
        .prepare(`
          SELECT id FROM subscriptions
          WHERE user_id = ? AND status IN ('active', 'cancelled') AND expires_at > ?
          LIMIT 1
        `)
        .get(sub.user_id, nowIso);
      if (!newerActive) {
        await db
          .prepare("UPDATE business_profiles SET plan = 'free' WHERE user_id = ?")
          .run(sub.user_id);
      }
    }

    if (sub.userStatus !== 'active') continue;

    const jobKey = `plan_ended:${sub.id}`;
    if (sentPlanKeys.has(`${sub.user_id}:${jobKey}`)) continue;

    const plan = getPlanById(sub.plan_id);
    const expiryDateLabel = String(sub.expires_at).slice(0, 10);
    const pushEnabled = sub.push_enabled === null || sub.push_enabled === undefined
      ? true
      : Boolean(sub.push_enabled);

    await dispatchNotificationToUser(db, sub.user_id, {
      title: 'Your ScanOffer Plan Has Ended',
      body: `Your ${plan.name} plan expired on ${expiryDateLabel}. Renew your plan to keep all QR features active.`,
      data: {
        type: 'plan_ended',
        subscriptionId: sub.id,
        planId: sub.plan_id,
        jobKey,
      },
      pushEnabled,
    });
    sentPlanKeys.add(`${sub.user_id}:${jobKey}`);
    notifiedCount += 1;
  }

  // 2. Subscriptions expiring within 3 days
  const expiringSubs = await db
    .prepare(`
      SELECT s.id, s.user_id, s.plan_id, s.expires_at, np.push_enabled
      FROM subscriptions s
      JOIN users u ON u.id = s.user_id AND u.status = 'active'
      LEFT JOIN notification_preferences np ON np.user_id = s.user_id
      WHERE s.expires_at IS NOT NULL
        AND s.expires_at > ?
        AND s.expires_at <= ?
        AND s.status IN ('active', 'cancelled')
        AND s.plan_id != 'free'
    `)
    .all(nowIso, threeDaysLaterIso);

  for (const sub of expiringSubs) {
    const msLeft = new Date(sub.expires_at).getTime() - now.getTime();
    const daysLeft = Math.max(0, Math.ceil(msLeft / (24 * 60 * 60 * 1000)));
    const jobKey = `plan_expiring:${sub.id}:${dateKey}`;
    if (sentPlanKeys.has(`${sub.user_id}:${jobKey}`)) continue;

    const plan = getPlanById(sub.plan_id);
    const pushEnabled = sub.push_enabled === null || sub.push_enabled === undefined
      ? true
      : Boolean(sub.push_enabled);
    const body = daysLeft <= 1
      ? `Your ${plan.name} plan ends soon (${String(sub.expires_at).slice(0, 10)}). Renew now to avoid interruption.`
      : `Your ${plan.name} plan will end in ${daysLeft} days. Renew now to stay uninterrupted.`;

    await dispatchNotificationToUser(db, sub.user_id, {
      title: 'Plan Expiring Soon ⏳',
      body,
      data: {
        type: 'plan_expiring',
        subscriptionId: sub.id,
        planId: sub.plan_id,
        daysLeft,
        jobKey,
      },
      pushEnabled,
    });
    sentPlanKeys.add(`${sub.user_id}:${jobKey}`);
    notifiedCount += 1;
  }

  if (notifiedCount > 0) {
    Logger.info(`[notifications] plan expiry check sent ${notifiedCount} notification(s)`);
  }
  return { notifiedCount };
}

export async function processScheduledNotifications(db, now = new Date()) {
  const { dateKey, hour, minute } = getTimeParts(now);

  // 9:00 AM daily morning notification (window 09:00 - 09:05)
  if (hour === 9 && minute >= 0 && minute <= 5) {
    await runDailyGreetingJob(db, 'daily_morning', dateKey);
  }

  // 10:45 PM (22:45) daily night notification (window 22:45 - 22:50)
  if (hour === 22 && minute >= 45 && minute <= 50) {
    await runDailyGreetingJob(db, 'daily_night', dateKey);
  }

  // Check plan ending / plan ended at most once every 15 minutes
  const nowMs = now.getTime();
  if (nowMs - lastPlanCheckAt >= PLAN_CHECK_INTERVAL_MS) {
    await processPlanExpiryNotifications(db, dateKey);
    lastPlanCheckAt = nowMs;
  }
}
