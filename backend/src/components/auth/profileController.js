import { cleanString, safeBusiness, safeUser } from '../../utils/helpers.js';
import { getUserUploadFiles, removeUserUploadFiles } from '../../utils/removeUserUploads.js';

export const getMe = async (req, res, _next, db) => {
  const user = await db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId);
  if (!user) return res.status(401).json({ error: 'Account not found.' });

  const business = await db.prepare('SELECT * FROM business_profiles WHERE user_id = ?').get(user.id);
  return res.json({
    success: true,
    data: {
      ...safeUser(user),
      role: 'merchant',
      subscription_plan: business?.plan || 'free',
      business: safeBusiness(business),
    },
  });
};

export const updateProfile = async (req, res, _next, db) => {
  const user = await db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId);
  if (!user) return res.status(401).json({ error: 'Account not found.' });

  const fullName = cleanString(req.body?.fullName || req.body?.full_name, 100) || user.full_name;
  const requestedEmail = cleanString(req.body?.email, 254).toLowerCase();
  if (requestedEmail && requestedEmail !== String(user.email || '').toLowerCase()) {
    return res.status(409).json({
      success: false,
      code: 'EMAIL_CHANGE_REQUIRES_VERIFICATION',
      error: 'Email changes are unavailable until a verification flow is configured.',
    });
  }

  await db.prepare('UPDATE users SET full_name = ? WHERE id = ?').run(fullName, user.id);

  const updated = await db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
  return res.json({
    success: true,
    message: 'User profile updated.',
    data: safeUser(updated),
  });
};

export const logout = async (_req, res) => {
  return res.json({ success: true, message: 'Logged out successfully.' });
};

export const deleteAccount = async (req, res, _next, db) => {
  let uploadFiles = [];
  await db.exec('BEGIN IMMEDIATE');
  try {
    await db.prepare(`SELECT id FROM users WHERE id = ? ${db.isPostgres ? 'FOR UPDATE' : ''}`).get(req.userId);
    await db.prepare(`SELECT id FROM business_profiles WHERE user_id = ? ${db.isPostgres ? 'FOR UPDATE' : ''}`).get(req.userId);
    uploadFiles = await getUserUploadFiles(db, req.userId);
    const result = await db.prepare('DELETE FROM users WHERE id = ?').run(req.userId);
    if (!result.changes) {
      await db.exec('ROLLBACK');
      return res.status(404).json({ error: 'Account not found.' });
    }
    await db.exec('COMMIT');
  } catch (error) {
    await db.exec('ROLLBACK').catch(() => {});
    throw error;
  }

  const cleanupPending = await removeUserUploadFiles(uploadFiles);
  return res.json({
    success: true,
    message: 'Account deleted.',
    ...(cleanupPending ? { upload_cleanup_pending: cleanupPending } : {}),
  });
};
