export const controller = async (req, res, _next, db) => {
  const result = await db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?')
    .run(req.params.id, req.userId);

  if (!result.changes) {
    return res.status(404).json({ error: 'Notification not found.' });
  }

  return res.json({ success: true, isRead: true });
};
