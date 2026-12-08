import { parseBoolean } from '../../utils/helpers.js';

export const controller = async (req, res, _next, db) => {
  const isDone = parseBoolean(req.body?.isDone) ? 1 : 0;
  const result = await db
    .prepare('UPDATE daily_tasks SET is_done = ? WHERE id = ? AND user_id = ?')
    .run(isDone, req.params.id, req.userId);

  if (!result.changes) {
    return res.status(404).json({ success: false, error: 'Task not found.' });
  }

  return res.json({ success: true, isDone: Boolean(isDone) });
};
