export const controller = async (req, res, _next, db) => {
  await db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.userId);
  return res.json({ success: true, message: 'All notifications marked as read.' });
};
