const HOME_TUTORIAL_VERSION = 1;
const HOME_TUTORIAL_KEY = 'home';

export const getHomeTutorialStatus = async (req, res, _next, db) => {
  const row = await db.prepare(`
    SELECT version, status, updated_at AS updatedAt
    FROM user_tutorial_states
    WHERE user_id = ? AND tutorial_key = ?
  `).get(req.userId, HOME_TUTORIAL_KEY);

  const completed = Boolean(
    row && Number(row.version) >= HOME_TUTORIAL_VERSION && ['completed', 'skipped'].includes(row.status),
  );
  return res.json({
    success: true,
    data: {
      tutorialKey: HOME_TUTORIAL_KEY,
      version: HOME_TUTORIAL_VERSION,
      completed,
      status: completed ? row.status : 'pending',
      updatedAt: row?.updatedAt || null,
    },
  });
};

export const saveHomeTutorialStatus = async (req, res, _next, db) => {
  const status = String(req.body?.status || '').trim().toLowerCase();
  if (!['completed', 'skipped'].includes(status)) {
    return res.status(400).json({
      success: false,
      code: 'INVALID_TUTORIAL_STATUS',
      error: 'Tutorial status must be completed or skipped.',
    });
  }

  const updatedAt = new Date().toISOString();
  await db.prepare(`
    INSERT INTO user_tutorial_states (user_id, tutorial_key, version, status, updated_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT (user_id, tutorial_key) DO UPDATE SET
      version = excluded.version,
      status = excluded.status,
      updated_at = excluded.updated_at
  `).run(req.userId, HOME_TUTORIAL_KEY, HOME_TUTORIAL_VERSION, status, updatedAt);

  return res.json({
    success: true,
    data: { tutorialKey: HOME_TUTORIAL_KEY, version: HOME_TUTORIAL_VERSION, completed: true, status, updatedAt },
  });
};

export const restartHomeTutorial = async (req, res, _next, db) => {
  const updatedAt = new Date().toISOString();
  await db.prepare(`
    INSERT INTO user_tutorial_states (user_id, tutorial_key, version, status, updated_at)
    VALUES (?, ?, ?, 'pending', ?)
    ON CONFLICT (user_id, tutorial_key) DO UPDATE SET
      version = excluded.version,
      status = 'pending',
      updated_at = excluded.updated_at
  `).run(req.userId, HOME_TUTORIAL_KEY, HOME_TUTORIAL_VERSION, updatedAt);

  return res.json({
    success: true,
    data: { tutorialKey: HOME_TUTORIAL_KEY, version: HOME_TUTORIAL_VERSION, completed: false, status: 'pending', updatedAt },
  });
};
