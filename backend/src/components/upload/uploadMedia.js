import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import jwt from 'jsonwebtoken';
import constant from '../../config/constant.js';
import { getPlanById } from '../../config/plans.js';
import { checkQrEligibility } from '../../service/subscription/index.js';
import { getPublicQrOrigin } from '../../utils/publicQrUrl.js';

function tryGetUserId(req) {
  if (req.userId) return req.userId;
  const auth = req.headers?.authorization || '';
  if (!auth.startsWith('Bearer ')) return null;
  try {
    const token = auth.slice(7).trim();
    const decoded = jwt.verify(token, constant.jwtSecret);
    return decoded?.sub || decoded?.userId || decoded?.id || null;
  } catch {
    return null;
  }
}

export const getLimits = async (req, res, _next, db) => {
  const eligibility = await checkQrEligibility(db, req.userId);
  const plan = getPlanById(eligibility.plan_id);
  const row = await db
    .prepare("SELECT COALESCE(SUM(size_bytes), 0) AS usedBytes, COUNT(*) AS fileCount FROM uploads WHERE user_id = ? AND (deleted_at IS NULL OR deleted_at = '')")
    .get(req.userId);

  const usedBytes = Number(row?.usedBytes || 0);
  const limitBytes = plan.storageLimitBytes || 25 * 1024 * 1024;

  return res.json({
    success: true,
    plan_id: plan.id,
    plan_name: plan.name,
    storage_limit_bytes: limitBytes,
    storage_used_bytes: usedBytes,
    storage_remaining_bytes: Math.max(0, limitBytes - usedBytes),
    files_per_qr: plan.filesPerQr || 3,
    max_pdf_mb: plan.maxPdfMb || 10,
    max_image_mb: plan.maxImageMb || 5,
    file_count: Number(row?.fileCount || 0),
  });
};

export const listUploads = async (req, res, _next, db) => {
  const rows = await db
    .prepare(`
      SELECT id, original_name AS originalName, storage_key AS storageKey, file_url AS url,
             mime_type AS mimeType, size_bytes AS sizeBytes, status, created_at AS createdAt
      FROM uploads
      WHERE user_id = ? AND (deleted_at IS NULL OR deleted_at = '')
      ORDER BY created_at DESC
    `)
    .all(req.userId);

  return res.json({ success: true, data: rows });
};

export const deleteUpload = async (req, res, _next, db) => {
  const result = await db
    .prepare("UPDATE uploads SET deleted_at = ? WHERE id = ? AND user_id = ?")
    .run(new Date().toISOString(), req.params.id, req.userId);
  if (!result.changes) return res.status(404).json({ error: 'File not found.' });
  return res.json({ success: true, message: 'File removed.' });
};

export const controller = async (req, res, _next, db) => {
  const { base64, filename, mimeType } = req.body || {};
  if (!base64) return res.status(400).json({ error: 'No file data provided' });

  const cleanBase64 = base64.replace(/^data:[^;]+;base64,/, '');
  const buffer = Buffer.from(cleanBase64, 'base64');
  const sizeBytes = buffer.length;

  const rawExt = filename?.split('.').pop()?.toLowerCase();
  const ext = mimeType === 'application/pdf' ? 'pdf' : (rawExt || 'jpg');
  const resolvedMime = mimeType || (ext === 'pdf' ? 'application/pdf' : 'image/jpeg');

  const userId = tryGetUserId(req);
  let businessId = '';

  if (userId && db) {
    const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(userId);
    businessId = business?.id || '';

    const eligibility = await checkQrEligibility(db, userId);
    const plan = getPlanById(eligibility.plan_id);
    const limitBytes = plan.storageLimitBytes || 25 * 1024 * 1024;
    const maxFileBytes = (ext === 'pdf' ? plan.maxPdfMb || 10 : plan.maxImageMb || 5) * 1024 * 1024;

    if (sizeBytes > maxFileBytes) {
      return res.status(413).json({
        success: false,
        code: 'FILE_TOO_LARGE',
        error: `Maximum allowed ${ext === 'pdf' ? 'PDF' : 'image'} size on ${plan.name} plan is ${ext === 'pdf' ? plan.maxPdfMb : plan.maxImageMb} MB.`,
      });
    }

    const row = await db
      .prepare("SELECT COALESCE(SUM(size_bytes), 0) AS usedBytes FROM uploads WHERE user_id = ? AND (deleted_at IS NULL OR deleted_at = '')")
      .get(userId);
    const usedBytes = Number(row?.usedBytes || 0);

    if (usedBytes + sizeBytes > limitBytes) {
      return res.status(403).json({
        success: false,
        code: 'STORAGE_LIMIT_REACHED',
        error: 'Upgrade your plan or remove unused files.',
        message: 'Upgrade your plan or remove unused files.',
        data: {
          plan_id: plan.id,
          plan_name: plan.name,
          storage_limit_bytes: limitBytes,
          storage_used_bytes: usedBytes,
          storage_remaining_bytes: Math.max(0, limitBytes - usedBytes),
          show_upgrade_modal: true,
        },
      });
    }
  }

  const fileId = randomUUID();
  const safeName = `media-${Date.now()}-${fileId.slice(0, 8)}.${ext}`;
  const filePath = path.join(constant.uploadsDir, safeName);
  fs.writeFileSync(filePath, buffer);

  const fileUrl = `${getPublicQrOrigin()}/uploads/${safeName}`;
  const nowIso = new Date().toISOString();

  if (userId && db) {
    await db
      .prepare(`
        INSERT INTO uploads (id, user_id, business_id, original_name, storage_key, file_url, mime_type, size_bytes, status, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'ready', ?)
      `)
      .run(fileId, userId, businessId, filename || safeName, `qr-documents/${safeName}`, fileUrl, resolvedMime, sizeBytes, nowIso);
  }

  return res.json({
    success: true,
    id: fileId,
    url: fileUrl,
    filename: safeName,
    originalName: filename || safeName,
    mimeType: resolvedMime,
    sizeBytes,
    status: 'ready',
  });
};
