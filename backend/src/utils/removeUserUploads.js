import fs from 'node:fs/promises';
import path from 'node:path';
import constant from '../config/constant.js';
import Logger from '../service/logger/index.js';

export async function getUserUploadFiles(db, userId) {
  const rows = await db.prepare('SELECT storage_key FROM uploads WHERE user_id = ?').all(userId);
  const uploadRoot = path.resolve(constant.uploadsDir);

  return rows.map((row) => {
    const fileName = path.basename(String(row.storage_key || ''));
    const filePath = path.resolve(uploadRoot, fileName);
    if (!fileName || !filePath.startsWith(`${uploadRoot}${path.sep}`)) {
      throw new Error('Stored upload path is invalid during account deletion.');
    }
    return filePath;
  });
}

export async function removeUserUploadFiles(filePaths) {
  const uploadRoot = path.resolve(constant.uploadsDir);
  const safePaths = filePaths.map((filePath) => {
    const resolved = path.resolve(filePath);
    if (!resolved.startsWith(`${uploadRoot}${path.sep}`)) {
      throw new Error('Upload cleanup path is outside the upload directory.');
    }
    return resolved;
  });

  const results = await Promise.allSettled(safePaths.map((filePath) => fs.rm(filePath, { force: true })));
  const failures = results.filter((result) => result.status === 'rejected').length;
  if (failures > 0) {
    Logger.warn(`[privacy] Account deletion left ${failures} uploaded file(s) pending cleanup.`);
  }
  return failures;
}
