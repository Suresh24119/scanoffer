import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import constant from '../../config/constant.js';
import { getPlanById } from '../../config/plans.js';
import { checkQrEligibility } from '../../service/subscription/index.js';
import { getPublicQrOrigin } from '../../utils/publicQrUrl.js';

const MIME_EXTENSIONS = new Map([
  ['application/pdf', 'pdf'],
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
]);

function normalizeMimeType(value) {
  const mime = String(value || '').split(';')[0].trim().toLowerCase();
  return mime === 'image/jpg' ? 'image/jpeg' : mime;
}

function detectMimeType(buffer) {
  if (buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-') return 'application/pdf';
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'image/png';
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) return 'image/webp';
  return '';
}

function cleanOriginalName(value, fallback) {
  const normalized = String(value || '').replace(/\\/g, '/');
  const name = path.posix.basename(normalized).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 180);
  return name || fallback;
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
  const uploadRoot = path.resolve(constant.uploadsDir);
  let filePath = '';
  let transactionOpen = false;
  await db.exec('BEGIN IMMEDIATE');
  transactionOpen = true;
  try {
    const upload = await db.prepare(`
      SELECT id, storage_key, deleted_at FROM uploads WHERE id = ? AND user_id = ?
      ${db.isPostgres ? 'FOR UPDATE' : ''}
    `).get(req.params.id, req.userId);
    if (!upload) {
      await db.exec('ROLLBACK');
      transactionOpen = false;
      return res.status(404).json({ error: 'File not found.' });
    }

    const references = await db.prepare('SELECT COUNT(*) AS total FROM qr_files WHERE upload_id = ?').get(upload.id);
    if (Number(references?.total || 0) > 0) {
      await db.exec('ROLLBACK');
      transactionOpen = false;
      return res.status(409).json({ success: false, code: 'UPLOAD_IN_USE', error: 'Remove this file from its QR codes before deleting it.' });
    }

    const fileName = path.basename(String(upload.storage_key || ''));
    filePath = path.resolve(uploadRoot, fileName);
    if (!fileName || !filePath.startsWith(`${uploadRoot}${path.sep}`)) {
      await db.exec('ROLLBACK');
      transactionOpen = false;
      return res.status(500).json({ error: 'Stored upload path is invalid.' });
    }

    if (!upload.deleted_at) {
      await db.prepare("UPDATE uploads SET deleted_at = ? WHERE id = ? AND user_id = ? AND (deleted_at IS NULL OR deleted_at = '')")
        .run(new Date().toISOString(), upload.id, req.userId);
    }
    await db.exec('COMMIT');
    transactionOpen = false;
  } catch (error) {
    if (transactionOpen) await db.exec('ROLLBACK').catch(() => {});
    throw error;
  }

  // Keep the soft-deleted row so a retry can finish cleanup if filesystem removal fails.
  await fs.promises.rm(filePath, { force: true });
  return res.json({ success: true, message: 'File removed.' });
};

export const controller = async (req, res, _next, db) => {
  const { base64, filename, mimeType } = req.body || {};
  if (typeof base64 !== 'string' || !base64.trim()) return res.status(400).json({ error: 'No file data provided.' });

  const dataUrlMatch = /^data:([^;,]+);base64,([\s\S]*)$/i.exec(base64);
  const encoded = dataUrlMatch ? dataUrlMatch[2] : base64;
  const declaredMime = normalizeMimeType(dataUrlMatch?.[1] || mimeType);
  if (!MIME_EXTENSIONS.has(declaredMime)) {
    return res.status(415).json({ success: false, code: 'UNSUPPORTED_FILE_TYPE', error: 'Upload a PDF, JPEG, PNG, or WebP file.' });
  }
  if (dataUrlMatch && mimeType && normalizeMimeType(mimeType) !== declaredMime) {
    return res.status(415).json({ success: false, code: 'FILE_TYPE_MISMATCH', error: 'The declared file types do not match.' });
  }
  if (!encoded || encoded.length % 4 !== 0 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded)) {
    return res.status(400).json({ success: false, code: 'INVALID_BASE64', error: 'File data is not valid base64.' });
  }

  const userId = req.userId;
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(userId);
  if (!business) return res.status(404).json({ success: false, code: 'BUSINESS_NOT_FOUND', error: 'Business profile not found.' });
  const eligibility = await checkQrEligibility(db, userId);
  const plan = getPlanById(eligibility.plan_id);
  const isPdf = declaredMime === 'application/pdf';
  const maxFileBytes = (isPdf ? plan.maxPdfMb || 10 : plan.maxImageMb || 5) * 1024 * 1024;
  const maxEncodedLength = Math.ceil(maxFileBytes / 3) * 4;
  if (encoded.length > maxEncodedLength) {
    return res.status(413).json({
      success: false,
      code: 'FILE_TOO_LARGE',
      error: `Maximum allowed ${isPdf ? 'PDF' : 'image'} size on ${plan.name} plan is ${isPdf ? plan.maxPdfMb : plan.maxImageMb} MB.`,
    });
  }

  const buffer = Buffer.from(encoded, 'base64');
  const sizeBytes = buffer.length;
  if (!sizeBytes || sizeBytes > maxFileBytes) {
    return res.status(413).json({ success: false, code: 'FILE_TOO_LARGE', error: 'The uploaded file is empty or exceeds your plan limit.' });
  }
  const resolvedMime = detectMimeType(buffer);
  if (resolvedMime !== declaredMime) {
    return res.status(415).json({ success: false, code: 'FILE_CONTENT_MISMATCH', error: 'The file content does not match its declared type.' });
  }
  const ext = MIME_EXTENSIONS.get(resolvedMime);
  const fileId = randomUUID();
  const safeName = `${fileId}.${ext}`;
  const originalName = cleanOriginalName(filename, `upload.${ext}`);
  const filePath = path.resolve(constant.uploadsDir, safeName);
  const uploadRoot = path.resolve(constant.uploadsDir);
  if (!filePath.startsWith(`${uploadRoot}${path.sep}`)) {
    return res.status(400).json({ success: false, code: 'INVALID_FILENAME', error: 'The file name is invalid.' });
  }
  const fileUrl = `${getPublicQrOrigin()}/uploads/${safeName}`;
  const nowIso = new Date().toISOString();
  let fileWritten = false;

  await db.exec('BEGIN IMMEDIATE');
  try {
    const lockedBusiness = db.isPostgres
      ? await db.prepare('SELECT id FROM business_profiles WHERE user_id = ? FOR UPDATE').get(userId)
      : business;
    if (!lockedBusiness) {
      await db.exec('ROLLBACK');
      return res.status(404).json({ success: false, code: 'BUSINESS_NOT_FOUND', error: 'Business profile not found.' });
    }
    const currentEligibility = await checkQrEligibility(db, userId);
    const currentPlan = getPlanById(currentEligibility.plan_id);
    const currentMaxBytes = (isPdf ? currentPlan.maxPdfMb || 10 : currentPlan.maxImageMb || 5) * 1024 * 1024;
    if (sizeBytes > currentMaxBytes) {
      await db.exec('ROLLBACK');
      return res.status(413).json({ success: false, code: 'FILE_TOO_LARGE', error: 'The uploaded file exceeds your current plan limit.' });
    }
    const row = await db.prepare("SELECT COALESCE(SUM(size_bytes), 0) AS usedBytes FROM uploads WHERE user_id = ? AND (deleted_at IS NULL OR deleted_at = '')")
      .get(userId);
    const usedBytes = Number(row?.usedBytes || 0);
    const storageLimitBytes = currentPlan.storageLimitBytes || 25 * 1024 * 1024;
    if (usedBytes + sizeBytes > storageLimitBytes) {
      await db.exec('ROLLBACK');
      return res.status(403).json({
        success: false,
        code: 'STORAGE_LIMIT_REACHED',
        error: 'Upgrade your plan or remove unused files.',
        message: 'Upgrade your plan or remove unused files.',
        data: {
          plan_id: currentPlan.id,
          plan_name: currentPlan.name,
          storage_limit_bytes: storageLimitBytes,
          storage_used_bytes: usedBytes,
          storage_remaining_bytes: Math.max(0, storageLimitBytes - usedBytes),
          show_upgrade_modal: true,
        },
      });
    }

    await fs.promises.mkdir(uploadRoot, { recursive: true });
    await fs.promises.writeFile(filePath, buffer, { flag: 'wx', mode: 0o640 });
    fileWritten = true;
    await db.prepare(`
      INSERT INTO uploads (id, user_id, business_id, original_name, storage_key, file_url, mime_type, size_bytes, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'ready', ?)
    `).run(fileId, userId, lockedBusiness.id, originalName, `qr-documents/${safeName}`, fileUrl, resolvedMime, sizeBytes, nowIso);
    await db.exec('COMMIT');
  } catch (error) {
    await db.exec('ROLLBACK').catch(() => {});
    if (fileWritten) await fs.promises.rm(filePath, { force: true }).catch(() => {});
    throw error;
  }

  return res.json({
    success: true,
    id: fileId,
    url: fileUrl,
    filename: safeName,
    originalName,
    mimeType: resolvedMime,
    sizeBytes,
    status: 'ready',
  });
};
