import { randomUUID } from 'node:crypto';
import { cleanString, parseBoolean } from '../../utils/helpers.js';

const DEFAULT_CATEGORIES = {
  qr_activity: true,
  offers: true,
  payments: true,
  subscription: true,
  analytics: true,
  marketing: false,
};

function parseCategories(raw) {
  try {
    const parsed = JSON.parse(raw || '{}');
    return { ...DEFAULT_CATEGORIES, ...(parsed && typeof parsed === 'object' ? parsed : {}) };
  } catch {
    return { ...DEFAULT_CATEGORIES };
  }
}

export const getUnreadCount = async (req, res, _next, db) => {
  const row = await db.prepare(`
    SELECT COUNT(*) AS count FROM notifications
    WHERE user_id = ? AND is_read = 0 AND (deleted_at IS NULL OR deleted_at = '')
  `).get(req.userId);
  return res.json({ success: true, data: { unread_count: Number(row?.count || 0) } });
};

export const markUnread = async (req, res, _next, db) => {
  const updated = await db.prepare(`
    UPDATE notifications SET is_read = 0
    WHERE id = ? AND user_id = ? AND (deleted_at IS NULL OR deleted_at = '')
    RETURNING id
  `).get(req.params.id, req.userId);
  if (!updated) return res.status(404).json({ success: false, error: 'Notification not found.' });
  return res.json({ success: true, isRead: false });
};

export const deleteNotification = async (req, res, _next, db) => {
  await db.prepare('UPDATE notifications SET deleted_at = ? WHERE id = ? AND user_id = ?')
    .run(new Date().toISOString(), req.params.id, req.userId);
  return res.json({ success: true, message: 'Notification removed.' });
};

export const clearNotifications = async (req, res, _next, db) => {
  await db.prepare("UPDATE notifications SET deleted_at = ? WHERE user_id = ? AND (deleted_at IS NULL OR deleted_at = '')")
    .run(new Date().toISOString(), req.userId);
  return res.json({ success: true, message: 'Notification inbox cleared.' });
};

export const getPreferences = async (req, res, _next, db) => {
  const row = await db.prepare('SELECT * FROM notification_preferences WHERE user_id = ?').get(req.userId);
  if (!row) {
    return res.json({
      success: true,
      data: {
        push_enabled: true,
        sound_enabled: true,
        categories: { ...DEFAULT_CATEGORIES },
        scan_alert_frequency: 'milestones',
        daily_report_time: '09:00',
        quiet_hours: { enabled: false, start_time: '22:00', end_time: '08:00' },
        timezone: 'Asia/Kolkata',
      },
    });
  }
  return res.json({
    success: true,
    data: {
      push_enabled: Boolean(row.push_enabled),
      sound_enabled: Boolean(row.sound_enabled),
      categories: parseCategories(row.categories_json),
      scan_alert_frequency: row.scan_alert_frequency || 'milestones',
      daily_report_time: row.daily_report_time || '09:00',
      quiet_hours: {
        enabled: Boolean(row.quiet_hours_enabled),
        start_time: row.quiet_start || '22:00',
        end_time: row.quiet_end || '08:00',
      },
      timezone: row.timezone || 'Asia/Kolkata',
    },
  });
};

export const updatePreferences = async (req, res, _next, db) => {
  const existing = await db.prepare('SELECT * FROM notification_preferences WHERE user_id = ?').get(req.userId);
  const pushEnabled = req.body?.push_enabled !== undefined ? parseBoolean(req.body.push_enabled, existing ? Boolean(existing.push_enabled) : true) : (existing ? Boolean(existing.push_enabled) : true);
  const soundEnabled = req.body?.sound_enabled !== undefined ? parseBoolean(req.body.sound_enabled, existing ? Boolean(existing.sound_enabled) : true) : (existing ? Boolean(existing.sound_enabled) : true);
  const currentCats = parseCategories(existing?.categories_json);
  const nextCats = req.body?.categories && typeof req.body.categories === 'object'
    ? { ...currentCats, ...req.body.categories }
    : currentCats;
  const freq = ['every_scan', 'milestones', 'off'].includes(req.body?.scan_alert_frequency)
    ? req.body.scan_alert_frequency
    : (existing?.scan_alert_frequency || 'milestones');
  const dailyTime = cleanString(req.body?.daily_report_time || existing?.daily_report_time || '09:00', 10);
  const qh = req.body?.quiet_hours || {};
  const qhEnabled = qh.enabled !== undefined ? parseBoolean(qh.enabled, Boolean(existing?.quiet_hours_enabled)) : (existing ? Boolean(existing.quiet_hours_enabled) : false);
  const qhStart = cleanString(qh.start_time || existing?.quiet_start || '22:00', 10);
  const qhEnd = cleanString(qh.end_time || existing?.quiet_end || '08:00', 10);
  const timezone = cleanString(req.body?.timezone || existing?.timezone || 'Asia/Kolkata', 80);
  const updatedAt = new Date().toISOString();

  await db.prepare(`
    INSERT INTO notification_preferences
      (user_id, push_enabled, sound_enabled, categories_json, scan_alert_frequency, daily_report_time, quiet_hours_enabled, quiet_start, quiet_end, timezone, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      push_enabled = excluded.push_enabled,
      sound_enabled = excluded.sound_enabled,
      categories_json = excluded.categories_json,
      scan_alert_frequency = excluded.scan_alert_frequency,
      daily_report_time = excluded.daily_report_time,
      quiet_hours_enabled = excluded.quiet_hours_enabled,
      quiet_start = excluded.quiet_start,
      quiet_end = excluded.quiet_end,
      timezone = excluded.timezone,
      updated_at = excluded.updated_at
  `).run(
    req.userId,
    pushEnabled ? 1 : 0,
    soundEnabled ? 1 : 0,
    JSON.stringify(nextCats),
    freq,
    dailyTime,
    qhEnabled ? 1 : 0,
    qhStart,
    qhEnd,
    timezone,
    updatedAt,
  );

  return res.json({
    success: true,
    message: 'Notification preferences updated',
    data: {
      push_enabled: pushEnabled,
      sound_enabled: soundEnabled,
      categories: nextCats,
      scan_alert_frequency: freq,
      quiet_hours: { enabled: qhEnabled, start_time: qhStart, end_time: qhEnd },
      updated: true,
    },
  });
};

export const registerDevice = async (req, res, _next, db) => {
  const pushToken = cleanString(req.body?.push_token || req.body?.expoPushToken, 255);
  const platform = ['android', 'ios', 'web'].includes(req.body?.platform) ? req.body.platform : 'android';
  const installationId = cleanString(req.body?.device_id || req.body?.installation_id || randomUUID(), 120);
  if (!pushToken) return res.status(400).json({ success: false, error: 'Push token is required.' });
  const now = new Date().toISOString();
  const id = randomUUID();
  await db.prepare(`
    INSERT INTO notification_devices (id, user_id, installation_id, push_token, platform, is_active, last_seen_at, created_at)
    VALUES (?, ?, ?, ?, ?, 1, ?, ?)
    ON CONFLICT(user_id, installation_id) DO UPDATE SET
      push_token = excluded.push_token,
      platform = excluded.platform,
      is_active = 1,
      last_seen_at = excluded.last_seen_at
  `).run(id, req.userId, installationId, pushToken, platform, now, now);

  return res.status(201).json({
    success: true,
    message: 'Device registered successfully',
    data: { id, platform, is_active: true },
  });
};

export const listDevices = async (req, res, _next, db) => {
  const rows = await db.prepare(`
    SELECT id, installation_id AS installationId, platform, is_active AS isActive, last_seen_at AS lastSeenAt
    FROM notification_devices WHERE user_id = ? ORDER BY last_seen_at DESC
  `).all(req.userId);
  return res.json({ success: true, data: rows.map((r) => ({ ...r, isActive: Boolean(r.isActive) })) });
};

export const unregisterDevice = async (req, res, _next, db) => {
  await db.prepare('UPDATE notification_devices SET is_active = 0 WHERE id = ? AND user_id = ?').run(req.params.id, req.userId);
  return res.json({ success: true, message: 'Device unregistered.' });
};
