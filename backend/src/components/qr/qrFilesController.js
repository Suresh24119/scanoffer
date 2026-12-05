import { randomUUID } from 'node:crypto';
import { getPlanById } from '../../config/plans.js';
import { checkQrEligibility } from '../../service/subscription/index.js';
import { cleanString } from '../../utils/helpers.js';
import { getPublicQrUrl } from '../../utils/publicQrUrl.js';
import { recordQrContentMutation } from './qrContentService.js';

export const listQrFiles = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const qr = await db
    .prepare(`
      SELECT q.id, q.title, q.slug, q.status,
             COALESCE(c.content_type, 'pdf') AS contentType,
             COALESCE(c.content_version, 1) AS contentVersion,
             COALESCE(c.destination, '') AS destination,
             COALESCE(c.description, '') AS description,
             COALESCE(d.background_color, '#111827') AS backgroundColor,
             COALESCE(d.foreground_color, '#BEF264') AS accentColor
      FROM qr_codes q
      LEFT JOIN qr_contents c ON c.qr_id = q.id
      LEFT JOIN qr_designs d ON d.qr_id = q.id
      WHERE q.id = ? AND q.business_id = ?
    `)
    .get(req.params.id, business.id);
  if (!qr) return res.status(404).json({ error: 'QR code not found.' });

  const files = await db
    .prepare(`
      SELECT id, qr_code_id AS qrCodeId, upload_id AS uploadId, title, file_url AS fileUrl,
             mime_type AS mimeType, size_bytes AS sizeBytes, sort_order AS sortOrder,
             created_at AS createdAt, updated_at AS updatedAt
      FROM qr_files
      WHERE qr_code_id = ?
      ORDER BY sort_order ASC, created_at ASC
    `)
    .all(qr.id);

  const eligibility = await checkQrEligibility(db, req.userId);
  const plan = getPlanById(eligibility.plan_id);

  return res.json({
    success: true,
    qr,
    files,
    filesPerQr: plan.filesPerQr || 3,
  });
};

export const attachQrFile = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const qr = await db.prepare('SELECT id FROM qr_codes WHERE id = ? AND business_id = ?').get(req.params.id, business.id);
  if (!qr) return res.status(404).json({ error: 'QR code not found.' });

  const title = cleanString(req.body?.title, 150) || 'Document';
  const uploadId = cleanString(req.body?.uploadId || req.body?.upload_id, 80);
  let fileUrl = cleanString(req.body?.fileUrl || req.body?.file_url, 500);
  let mimeType = cleanString(req.body?.mimeType || req.body?.mime_type, 100) || 'application/pdf';
  let sizeBytes = Number(req.body?.sizeBytes || req.body?.size_bytes || 0);

  if (uploadId) {
    const upload = await db.prepare(`
      SELECT file_url AS fileUrl, mime_type AS mimeType, size_bytes AS sizeBytes, status
      FROM uploads WHERE id = ? AND user_id = ? AND business_id = ? AND (deleted_at IS NULL OR deleted_at = '')
    `).get(uploadId, req.userId, business.id);
    if (!upload) return res.status(400).json({ success: false, code: 'FILE_NOT_FOUND', error: 'Select an uploaded file owned by this account.' });
    if (upload.status !== 'ready') return res.status(409).json({ success: false, code: 'FILE_NOT_READY', error: 'Wait until this upload is ready.' });
    fileUrl = upload.fileUrl;
    mimeType = upload.mimeType;
    sizeBytes = Number(upload.sizeBytes || 0);
  } else if (!isSafeFileUrl(fileUrl)) {
    return res.status(400).json({ success: false, code: 'INVALID_URL', error: 'Use a valid http or https file URL.' });
  }
  if (!fileUrl) return res.status(400).json({ error: 'File URL is required.' });

  const eligibility = await checkQrEligibility(db, req.userId);
  const plan = getPlanById(eligibility.plan_id);
  const maxFiles = plan.filesPerQr || 3;

  const countRow = await db.prepare('SELECT COUNT(*) AS total FROM qr_files WHERE qr_code_id = ?').get(qr.id);
  const currentTotal = countRow?.total || 0;
  if (currentTotal >= maxFiles) {
    return res.status(403).json({
      success: false,
      code: 'FILE_LIMIT_REACHED',
      error: `Your ${plan.name} plan allows up to ${maxFiles} files per QR code.`,
    });
  }

  const id = randomUUID();
  const nowIso = new Date().toISOString();

  await recordQrContentMutation(db, qr.id, () => db
    .prepare(`
      INSERT INTO qr_files (id, qr_code_id, upload_id, title, file_url, mime_type, size_bytes, sort_order, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(id, qr.id, uploadId, title, fileUrl, mimeType, sizeBytes, currentTotal + 1, nowIso, nowIso));

  return res.status(201).json({
    success: true,
    data: {
      id,
      qrCodeId: qr.id,
      uploadId,
      title,
      fileUrl,
      mimeType,
      sizeBytes,
      sortOrder: currentTotal + 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  });
};

export const replaceQrFile = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const qr = await db.prepare('SELECT id, slug FROM qr_codes WHERE id = ? AND business_id = ?').get(req.params.id, business.id);
  if (!qr) return res.status(404).json({ error: 'QR code not found.' });

  const existing = await db.prepare('SELECT * FROM qr_files WHERE id = ? AND qr_code_id = ?').get(req.params.fileId, qr.id);
  if (!existing) return res.status(404).json({ error: 'Attached file not found.' });

  const newUploadId = cleanString(req.body?.uploadId || req.body?.new_file_id, 80);
  let newFileUrl = cleanString(req.body?.fileUrl || req.body?.file_url, 500);
  const newTitle = cleanString(req.body?.title, 150) || existing.title;
  let newMime = cleanString(req.body?.mimeType || req.body?.mime_type, 100) || existing.mime_type;
  let newSize = Number(req.body?.sizeBytes || req.body?.size_bytes || existing.size_bytes || 0);

  if (newUploadId) {
    const upload = await db.prepare(`
      SELECT file_url AS fileUrl, mime_type AS mimeType, size_bytes AS sizeBytes, status
      FROM uploads WHERE id = ? AND user_id = ? AND business_id = ? AND (deleted_at IS NULL OR deleted_at = '')
    `).get(newUploadId, req.userId, business.id);
    if (!upload) return res.status(400).json({ success: false, code: 'FILE_NOT_FOUND', error: 'Select an uploaded file owned by this account.' });
    if (upload.status !== 'ready') return res.status(409).json({ success: false, code: 'FILE_NOT_READY', error: 'Wait until this upload is ready.' });
    newFileUrl = upload.fileUrl;
    newMime = upload.mimeType;
    newSize = Number(upload.sizeBytes || 0);
  } else if (!isSafeFileUrl(newFileUrl)) {
    return res.status(400).json({ success: false, code: 'INVALID_URL', error: 'Use a valid http or https file URL.' });
  }
  if (!newFileUrl) return res.status(400).json({ error: 'Replacement file URL is required.' });

  const nowIso = new Date().toISOString();
  await recordQrContentMutation(db, qr.id, async () => {
    await db
      .prepare('UPDATE qr_files SET upload_id = ?, title = ?, file_url = ?, mime_type = ?, size_bytes = ?, updated_at = ? WHERE id = ? AND qr_code_id = ?')
      .run(newUploadId, newTitle, newFileUrl, newMime, newSize, nowIso, existing.id, qr.id);

    if (existing.sort_order === 1) {
      await db
        .prepare('UPDATE qr_contents SET destination = ?, updated_at = ? WHERE qr_id = ?')
        .run(newFileUrl, nowIso, qr.id);
    }
  });

  return res.json({
    success: true,
    message: 'File replaced successfully without changing QR code.',
    data: {
      qr_id: qr.id,
      slug: qr.slug,
      permanent_url: getPublicQrUrl(qr.slug),
      previous_file_id: existing.id,
      current_file_url: newFileUrl,
      qr_changed: false,
    },
  });
};

export const reorderQrFiles = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const qr = await db.prepare('SELECT id FROM qr_codes WHERE id = ? AND business_id = ?').get(req.params.id, business.id);
  if (!qr) return res.status(404).json({ error: 'QR code not found.' });

  const items = Array.isArray(req.body?.files) ? req.body.files : [];
  const nowIso = new Date().toISOString();

  await recordQrContentMutation(db, qr.id, async () => {
    for (const item of items) {
      if (item?.id) {
        await db
          .prepare('UPDATE qr_files SET sort_order = ?, updated_at = ? WHERE id = ? AND qr_code_id = ?')
          .run(Number(item.sort_order ?? item.sortOrder ?? 0), nowIso, item.id, qr.id);
      }
    }
  });

  return res.json({ success: true, message: 'Files reordered successfully.' });
};

export const deleteQrFile = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const qr = await db.prepare('SELECT id FROM qr_codes WHERE id = ? AND business_id = ?').get(req.params.id, business.id);
  if (!qr) return res.status(404).json({ error: 'QR code not found.' });

  const existing = await db.prepare('SELECT id FROM qr_files WHERE id = ? AND qr_code_id = ?').get(req.params.fileId, qr.id);
  if (!existing) return res.status(404).json({ error: 'Attached file not found.' });
  await recordQrContentMutation(db, qr.id, () => db
    .prepare('DELETE FROM qr_files WHERE id = ? AND qr_code_id = ?')
    .run(req.params.fileId, qr.id));

  return res.json({ success: true, message: 'File removed from QR.' });
};

function isSafeFileUrl(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
}
