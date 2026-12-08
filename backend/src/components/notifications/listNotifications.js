export const controller = async (req, res, _next, db) => {
  const status = String(req.query?.status || 'all').toLowerCase();
  const category = String(req.query?.category || 'all').toLowerCase().trim();
  const limit = Number(req.query?.limit ?? 50);
  const page = Number(req.query?.page ?? 1);
  if (!Number.isSafeInteger(page) || page < 1 || page > 100_000) {
    return res.status(400).json({ success: false, code: 'INVALID_PAGE', error: 'Page must be a positive integer.' });
  }
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
    return res.status(400).json({ success: false, code: 'INVALID_LIMIT', error: 'Limit must be between 1 and 100.' });
  }
  const offset = (page - 1) * limit;

  const conditions = ['user_id = ?', "(deleted_at IS NULL OR deleted_at = '')"];
  const params = [req.userId];
  if (status === 'unread') {
    conditions.push('is_read = 0');
  }
  if (category && category !== 'all') {
    conditions.push('LOWER(category) = ?');
    params.push(category);
  }

  const where = conditions.join(' AND ');
  const rows = await db.prepare(`
    SELECT id, title, body, data, category, notification_type AS type, is_read AS isRead, sent_at AS sentAt
    FROM notifications
    WHERE ${where}
    ORDER BY sent_at DESC
    LIMIT ? OFFSET ?
  `).all(...params, limit, offset);

  const unreadRow = await db.prepare(`
    SELECT COUNT(*) AS count FROM notifications
    WHERE user_id = ? AND is_read = 0 AND (deleted_at IS NULL OR deleted_at = '')
  `).get(req.userId);

  const notifications = rows.map((row) => {
    let parsedData = {};
    try {
      parsedData = JSON.parse(row.data || '{}');
    } catch {
      parsedData = {};
    }
    return {
      ...row,
      data: parsedData,
      isRead: Boolean(row.isRead),
    };
  });

  return res.json({
    success: true,
    unread_count: Number(unreadRow?.count || 0),
    notifications,
  });
};
