import { createHash, randomUUID } from 'node:crypto';
import { CARD_TYPES, QR_TYPES } from '../../config/qrTypes.js';
import { getPlanById, getQrContentPermissions } from '../../config/plans.js';
import { checkQrEligibility } from '../../service/subscription/index.js';
import { cleanString } from '../../utils/helpers.js';
import { getPublicQrUrl } from '../../utils/publicQrUrl.js';
import { recordQrActivity } from './activityLog.js';

const aliases = { image: 'gallery', images: 'gallery', products: 'product_list', review: 'feedback' };
const knownTypes = new Set([
  ...QR_TYPES.map((item) => item.id),
  ...CARD_TYPES.map((item) => item.contentType),
  'gallery',
  'product_list',
]);

export class QrContentError extends Error {
  constructor(status, code, message, data) {
    super(message);
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

export function contentErrorResponse(res, error) {
  if (!(error instanceof QrContentError)) throw error;
  return res.status(error.status).json({
    success: false,
    code: error.code,
    error: error.message,
    message: error.message,
    ...(error.data ? { data: error.data } : {}),
  });
}

export async function getQrContext(db, userId, qrId) {
  const business = await db.prepare('SELECT id, plan FROM business_profiles WHERE user_id = ?').get(userId);
  if (!business) throw new QrContentError(404, 'BUSINESS_NOT_FOUND', 'Business profile not found.');

  const qr = await db.prepare(`
    SELECT q.id, q.title, q.slug, q.status, q.is_archived AS isArchived, q.business_id AS businessId,
      COALESCE(c.content_type, 'offer') AS contentType,
      COALESCE(c.destination, '') AS destination,
      COALESCE(c.description, '') AS description,
      COALESCE(c.content_version, 1) AS contentVersion,
      COALESCE(c.content_json, '{}') AS contentJson,
      COALESCE(c.expires_at, '') AS expiresAt,
      COALESCE(c.fallback_mode, 'business_page') AS fallbackMode,
      COALESCE(c.updated_at, q.created_at) AS updatedAt
    FROM qr_codes q LEFT JOIN qr_contents c ON c.qr_id = q.id
    WHERE q.id = ? AND q.business_id = ?
  `).get(qrId, business.id);

  if (!qr) throw new QrContentError(404, 'QR_NOT_FOUND', 'QR code not found.');
  return { business, qr };
}

function parseJson(value) {
  try {
    const parsed = JSON.parse(value || '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function isSafeHttpUrl(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
}

function isSafeLinkUrl(value) {
  if (isSafeHttpUrl(value)) return true;
  return /^(tel:|mailto:)[^\s]+$/i.test(value);
}

function isoDate(value, label) {
  if (!value) return '';
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) {
    throw new QrContentError(400, 'CONTENT_INVALID', `${label} must be a valid date and time.`);
  }
  return new Date(timestamp).toISOString();
}

function contentTypeFrom(body, fallback = 'offer') {
  const requested = cleanString(body?.content_type || body?.contentType || fallback, 50).toLowerCase();
  const normalized = aliases[requested] || requested;
  if (!knownTypes.has(normalized)) {
    throw new QrContentError(400, 'CONTENT_INVALID', 'Choose a supported QR content type.');
  }
  return normalized;
}

export function makeIdempotencyKey(headerValue, fallbackSeed) {
  const supplied = cleanString(headerValue, 100);
  if (supplied) return supplied;
  return createHash('sha256').update(fallbackSeed).digest('hex');
}

export async function normalizeAndValidateContent(db, { userId, businessId, planId, body, currentQrTitle = '', currentContentType = 'offer', currentDestination = '', currentDescription = '', allowIncomplete = false, publishAt = '' }) {
  const rawContent = body?.content && typeof body.content === 'object' && !Array.isArray(body.content)
    ? body.content
    : null;
  const type = contentTypeFrom(body, currentContentType);
  const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value || {}, key);
  const rawTitle = hasOwn(rawContent, 'title') ? rawContent.title : hasOwn(body, 'title') ? body.title : currentQrTitle;
  const rawDescription = hasOwn(rawContent, 'description') ? rawContent.description : hasOwn(body, 'description') ? body.description : currentDescription;
  const rawDestination = hasOwn(rawContent, 'destination')
    ? rawContent.destination
    : hasOwn(rawContent, 'url')
      ? rawContent.url
      : hasOwn(body, 'destination')
        ? body.destination
        : currentDestination;
  const title = cleanString(rawTitle, 120);
  const description = cleanString(rawDescription, 1500);
  const destination = cleanString(rawDestination, 2048);
  const expiresAt = isoDate(rawContent?.expires_at || body?.expires_at || '', 'Expiry');
  const fallbackMode = cleanString(rawContent?.fallback_mode || body?.fallback_mode || 'business_page', 30);

  if (!title && !allowIncomplete) throw new QrContentError(400, 'CONTENT_INVALID', 'A content title is required.');
  if (fallbackMode !== 'business_page') {
    throw new QrContentError(400, 'CONTENT_INVALID', 'Only the business page fallback is currently supported.');
  }
  if (expiresAt && Date.parse(expiresAt) <= Date.now()) {
    throw new QrContentError(400, 'CONTENT_INVALID', 'Expiry must be in the future.');
  }
  if (publishAt && expiresAt && Date.parse(expiresAt) <= Date.parse(publishAt)) {
    throw new QrContentError(400, 'CONTENT_INVALID', 'Expiry must be later than the scheduled publication time.');
  }

  const content = rawContent ? { ...rawContent } : {
    title,
    description,
    ...(destination ? { url: destination } : {}),
  };
  content.title = title;
  content.description = description;
  if (expiresAt) content.expires_at = expiresAt;
  else delete content.expires_at;
  content.fallback_mode = fallbackMode;

  if (type === 'website' || type === 'feedback' || type === 'app_download') {
    if (destination && !isSafeHttpUrl(destination)) {
      throw new QrContentError(400, 'INVALID_URL', 'Enter a valid http or https destination URL.');
    }
    if (!destination && !allowIncomplete) throw new QrContentError(400, 'CONTENT_INVALID', 'A destination URL is required.');
  }

  if (type === 'offer' || type === 'coupon') {
    const discountType = cleanString(content.discount_type || 'percentage', 20).toLowerCase();
    const discountValue = content.discount_value === undefined || content.discount_value === ''
      ? null
      : Number(content.discount_value);
    if (!allowIncomplete && discountValue === null) {
      throw new QrContentError(400, 'CONTENT_INVALID', 'Enter a discount value for this offer.');
    }
    if (!['percentage', 'fixed'].includes(discountType)) {
      throw new QrContentError(400, 'CONTENT_INVALID', 'Choose percentage or fixed discount.');
    }
    if (discountValue !== null && (!Number.isFinite(discountValue) || discountValue <= 0 || (discountType === 'percentage' && discountValue > 100))) {
      throw new QrContentError(400, 'CONTENT_INVALID', 'Enter a valid discount amount.');
    }
    content.discount_type = discountType;
    if (discountValue !== null) content.discount_value = discountValue;
    const terms = cleanString(content.terms || '', 2000);
    if (terms) content.terms = terms;
  }

  if (type === 'whatsapp') {
    const phone = cleanString(content.phone || content.number || '', 32).replace(/\D/g, '');
    const url = destination || cleanString(content.url || '', 2048);
    if (phone && (phone.length < 7 || phone.length > 15)) {
      throw new QrContentError(400, 'CONTENT_INVALID', 'WhatsApp numbers must contain 7 to 15 digits.');
    }
    if (!phone && !/^https:\/\/wa\.me\/\d+(?:\?.*)?$/i.test(url)) {
      if (!allowIncomplete) throw new QrContentError(400, 'CONTENT_INVALID', 'Enter a valid WhatsApp number.');
    }
    if (phone) {
      content.phone = phone;
      const text = cleanString(content.message || '', 500);
      content.message = text;
      content.url = `https://wa.me/${phone}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
    }
  }

  if (type === 'multiple_links' || type === 'social') {
    const links = Array.isArray(content.links) ? content.links.slice(0, 100).map((link, index) => ({
      id: cleanString(link?.id, 80),
      title: cleanString(link?.title, 120),
      type: cleanString(link?.type || link?.link_type || 'website', 40),
      url: cleanString(link?.url || link?.destination_url, 2048),
      sort_order: Number(link?.sort_order || link?.sortOrder || index + 1),
      is_active: link?.is_active === false || link?.isActive === false ? false : true,
    })) : [];
    const activeLinks = links.filter((link) => link.is_active);
    const plan = getPlanById(planId);
    if (!allowIncomplete && activeLinks.length === 0) {
      throw new QrContentError(400, 'CONTENT_INVALID', 'Add at least one active link.');
    }
    if (links.length > (plan.linkLimit || 5)) {
      throw new QrContentError(403, 'FEATURE_NOT_ALLOWED', `Your ${plan.name} plan allows up to ${plan.linkLimit} links per QR code.`);
    }
    for (const link of activeLinks) {
      if (!link.title || !isSafeLinkUrl(link.url)) {
        throw new QrContentError(400, 'CONTENT_INVALID', 'Each active link needs a title and valid URL.');
      }
    }
    content.links = links;
  }

  if (type === 'product_list') {
    const ids = Array.isArray(content.product_ids) ? [...new Set(content.product_ids.map((id) => cleanString(id, 80)).filter(Boolean))] : [];
    if (ids.length && businessId) {
      const placeholders = ids.map(() => '?').join(',');
      const rows = await db.prepare(`SELECT id FROM products WHERE business_id = ? AND id IN (${placeholders})`).all(businessId, ...ids);
      if (rows.length !== ids.length) throw new QrContentError(400, 'CONTENT_INVALID', 'One or more selected products are not available in this business.');
    }
    if (!ids.length && destination && !isSafeHttpUrl(destination)) {
      throw new QrContentError(400, 'INVALID_URL', 'Enter a valid product catalogue URL.');
    }
    if (!allowIncomplete && !ids.length && !destination) {
      throw new QrContentError(400, 'CONTENT_INVALID', 'Choose products or enter a catalogue URL.');
    }
    content.product_ids = ids;
  }

  const fileTypes = new Set(['pdf', 'gallery', 'menu', 'card:custom_card', 'card:rate_card']);
  if (fileTypes.has(type)) {
    const rawFiles = Array.isArray(content.files) ? content.files : [];
    const plan = getPlanById(planId);
    if (rawFiles.length > (plan.filesPerQr || 3)) {
      throw new QrContentError(403, 'FEATURE_NOT_ALLOWED', `Your ${plan.name} plan allows up to ${plan.filesPerQr} files per QR code.`);
    }
    const files = [];
    for (let index = 0; index < rawFiles.length; index += 1) {
      const input = rawFiles[index] || {};
      const fileId = cleanString(input.file_id || input.upload_id || input.uploadId || '', 80);
      if (fileId) {
        const upload = await db.prepare(`
          SELECT id, original_name AS originalName, file_url AS fileUrl, mime_type AS mimeType,
            size_bytes AS sizeBytes, status
          FROM uploads WHERE id = ? AND user_id = ? AND business_id = ? AND (deleted_at IS NULL OR deleted_at = '')
          ${db.isPostgres ? 'FOR UPDATE' : ''}
        `).get(fileId, userId, businessId);
        if (!upload) throw new QrContentError(400, 'FILE_NOT_FOUND', 'Select an uploaded file owned by your account.');
        if (upload.status !== 'ready') throw new QrContentError(409, 'FILE_NOT_READY', 'Wait until the selected file upload is ready.');
        const isPdf = upload.mimeType === 'application/pdf';
        const isImage = String(upload.mimeType || '').startsWith('image/');
        if (type === 'pdf' && !isPdf) throw new QrContentError(400, 'CONTENT_INVALID', 'Select a PDF file for PDF content.');
        if (type === 'gallery' && !isImage) throw new QrContentError(400, 'CONTENT_INVALID', 'Select image files for an image gallery.');
        if (type === 'menu' && !isPdf && !isImage) throw new QrContentError(400, 'CONTENT_INVALID', 'Menus can use PDF or image files.');
        files.push({
          file_id: upload.id,
          title: cleanString(input.title || upload.originalName, 150),
          file_url: upload.fileUrl,
          mime_type: upload.mimeType,
          size_bytes: Number(upload.sizeBytes || 0),
          sort_order: index + 1,
        });
      } else {
        const url = cleanString(input.file_url || input.url || '', 2048);
        const mimeType = cleanString(input.mime_type || input.mimeType || '', 100);
        const sizeBytes = Number(input.size_bytes ?? input.sizeBytes ?? 0);
        if (url && !isSafeHttpUrl(url)) throw new QrContentError(400, 'INVALID_URL', 'File links must use a valid http or https URL.');
        if (!Number.isSafeInteger(sizeBytes) || sizeBytes < 0) {
          throw new QrContentError(400, 'CONTENT_INVALID', 'File size must be a non-negative whole number of bytes.');
        }
        if (mimeType && type === 'pdf' && mimeType !== 'application/pdf') {
          throw new QrContentError(400, 'CONTENT_INVALID', 'PDF content can only use PDF files.');
        }
        if (mimeType && type === 'gallery' && !['image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
          throw new QrContentError(400, 'CONTENT_INVALID', 'Gallery content can only use JPEG, PNG, or WebP images.');
        }
        if (mimeType && type === 'menu' && !['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
          throw new QrContentError(400, 'CONTENT_INVALID', 'Menus can use a PDF, JPEG, PNG, or WebP file.');
        }
        if (url) files.push({
          file_id: '',
          title: cleanString(input.title || `File ${index + 1}`, 150),
          file_url: url,
          mime_type: mimeType,
          size_bytes: sizeBytes,
          sort_order: index + 1,
        });
      }
    }
    if (!allowIncomplete && !files.length && !destination) {
      throw new QrContentError(400, 'CONTENT_INVALID', 'Upload or choose at least one file.');
    }
    content.files = files;
    if (files[0]?.file_url && !destination) content.url = files[0].file_url;
  }

  if (destination && ['pdf', 'gallery', 'menu'].includes(type) && !isSafeHttpUrl(destination)) {
    throw new QrContentError(400, 'INVALID_URL', 'Enter a valid http or https file or menu URL.');
  }

  const json = JSON.stringify(content);
  if (json.length > 60000) throw new QrContentError(413, 'CONTENT_INVALID', 'Content details are too large to save.');
  return {
    contentType: type,
    title: title || 'Untitled QR content',
    destination: type === 'whatsapp' ? cleanString(content.url || destination, 2048) : destination,
    description,
    content,
    contentJson: json,
    expiresAt,
    fallbackMode,
  };
}

export async function loadCurrentSnapshot(db, qr) {
  const content = parseJson(qr.contentJson);
  const snapshot = {
    contentType: qr.contentType,
    title: qr.title,
    destination: qr.destination,
    description: qr.description,
    content,
    expiresAt: qr.expiresAt || '',
    fallbackMode: qr.fallbackMode || 'business_page',
    contentVersion: Number(qr.contentVersion || 1),
  };
  if (!Array.isArray(snapshot.content.links) && ['multiple_links', 'social'].includes(qr.contentType)) {
    const rows = await db.prepare(`
      SELECT id, title, link_type AS type, destination_url AS url, sort_order, is_active
      FROM qr_links WHERE qr_code_id = ? ORDER BY sort_order ASC, created_at ASC
    `).all(qr.id);
    snapshot.content.links = rows.map((row) => ({ ...row, is_active: Boolean(row.is_active) }));
  }
  if (!Array.isArray(snapshot.content.files) && ['pdf', 'gallery', 'menu'].includes(qr.contentType)) {
    const rows = await db.prepare(`
      SELECT upload_id AS file_id, title, file_url, mime_type, size_bytes, sort_order
      FROM qr_files WHERE qr_code_id = ? ORDER BY sort_order ASC, created_at ASC
    `).all(qr.id);
    if (rows.length) snapshot.content.files = rows;
  }
  snapshot.content.title = snapshot.title;
  snapshot.content.description = snapshot.description;
  if (snapshot.destination && !snapshot.content.url) snapshot.content.url = snapshot.destination;
  if (snapshot.expiresAt) snapshot.content.expires_at = snapshot.expiresAt;
  return snapshot;
}

async function writeHistory(db, qrId, current, createdAt) {
  if (!current) return;
  await db.prepare(`
    INSERT INTO qr_content_history
      (id, qr_id, title, content_type, destination, description, content_version, content_json, expires_at, fallback_mode, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    randomUUID(), qrId, current.title || '', current.content_type || 'offer', current.destination || '',
    current.description || '', Number(current.content_version || 1), current.content_json || '{}',
    current.expires_at || '', current.fallback_mode || 'business_page', createdAt,
  );
}

/** Keep older QR file/link management endpoints in the same version history as the editor. */
export async function recordQrContentMutation(db, qrId, mutation) {
  const now = new Date().toISOString();
  await db.exec('BEGIN IMMEDIATE');
  try {
    const current = await db.prepare(`
      SELECT q.title, q.is_archived AS isArchived, b.user_id AS userId, c.content_type, c.destination, c.description, c.content_version,
        c.content_json, c.expires_at, c.fallback_mode
      FROM qr_codes q JOIN business_profiles b ON b.id = q.business_id
      LEFT JOIN qr_contents c ON c.qr_id = q.id WHERE q.id = ?
    `).get(qrId);
    if (current?.isArchived) {
      throw new QrContentError(409, 'QR_ARCHIVED', 'Restore this QR before editing its published content.');
    }
    if (current?.content_type) {
      const content = parseJson(current.content_json);
      if (['multiple_links', 'social'].includes(current.content_type) && !Array.isArray(content.links)) {
        const links = await db.prepare(`
          SELECT id, title, link_type AS type, destination_url AS url, sort_order,
            is_active AS is_active FROM qr_links WHERE qr_code_id = ? ORDER BY sort_order ASC, created_at ASC
        `).all(qrId);
        content.links = links.map((link) => ({ ...link, is_active: Boolean(link.is_active) }));
      }
      if (['pdf', 'gallery', 'menu'].includes(current.content_type) && !Array.isArray(content.files)) {
        content.files = await db.prepare(`
          SELECT upload_id AS file_id, title, file_url, mime_type, size_bytes, sort_order
          FROM qr_files WHERE qr_code_id = ? ORDER BY sort_order ASC, created_at ASC
        `).all(qrId);
      }
      current.content_json = JSON.stringify(content);
      await writeHistory(db, qrId, current, now);
    }

    await mutation();

    if (current?.content_type) {
      const updated = await db.prepare(`
        SELECT q.title, c.description, c.content_type, c.content_json
        FROM qr_codes q JOIN qr_contents c ON c.qr_id = q.id WHERE q.id = ?
      `).get(qrId);
      const content = parseJson(updated?.content_json || current.content_json);
      content.title = updated?.title || current.title || content.title || '';
      content.description = updated?.description || '';
      if (['multiple_links', 'social'].includes(current.content_type)) {
        const links = await db.prepare(`
          SELECT id, title, link_type AS type, destination_url AS url, sort_order,
            is_active AS is_active FROM qr_links WHERE qr_code_id = ? ORDER BY sort_order ASC, created_at ASC
        `).all(qrId);
        content.links = links.map((link) => ({ ...link, is_active: Boolean(link.is_active) }));
      }
      if (['pdf', 'gallery', 'menu'].includes(current.content_type)) {
        content.files = await db.prepare(`
          SELECT upload_id AS file_id, title, file_url, mime_type, size_bytes, sort_order
          FROM qr_files WHERE qr_code_id = ? ORDER BY sort_order ASC, created_at ASC
        `).all(qrId);
        if (content.files.length) {
          content.url = content.files[0].file_url;
        } else {
          delete content.url;
        }
      }
      await db.prepare(`
        UPDATE qr_contents SET content_version = COALESCE(content_version, 1) + 1,
          content_json = ?, destination = ?, updated_at = ? WHERE qr_id = ?
      `).run(JSON.stringify(content), ['pdf', 'gallery', 'menu'].includes(current.content_type) ? (content.files[0]?.file_url || '') : current.destination, now, qrId);
      await recordQrActivity(db, qrId, current.userId, 'content_edited', {
        content_type: current.content_type,
        content_version: Number(current.content_version || 1) + 1,
        source: 'links_or_files',
      }, now);
    }
    await db.exec('COMMIT');
  } catch (error) {
    await db.exec('ROLLBACK');
    throw error;
  }
}

async function syncFiles(db, qrId, snapshot, now) {
  await db.prepare('DELETE FROM qr_files WHERE qr_code_id = ?').run(qrId);
  const files = Array.isArray(snapshot.content.files) ? snapshot.content.files : [];
  for (const [index, file] of files.entries()) {
    if (!file.file_url) continue;
    await db.prepare(`
      INSERT INTO qr_files (id, qr_code_id, upload_id, title, file_url, mime_type, size_bytes, sort_order, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      randomUUID(), qrId, file.file_id || '', file.title || `File ${index + 1}`, file.file_url,
      file.mime_type || 'application/octet-stream', Number(file.size_bytes || 0), index + 1, now, now,
    );
  }
}

async function syncLinks(db, qrId, snapshot, now) {
  const links = Array.isArray(snapshot.content.links) ? snapshot.content.links : [];
  const existing = await db.prepare(`
    SELECT l.id, l.title, l.link_type, l.destination_url, l.sort_order, l.is_active,
      (SELECT COUNT(*) FROM qr_link_clicks c WHERE c.qr_link_id = l.id) AS clicks
    FROM qr_links l WHERE l.qr_code_id = ?
  `).all(qrId);
  const wantedIds = new Set(links.map((link) => link.id).filter(Boolean));
  for (const old of existing) {
    if (wantedIds.has(old.id)) continue;
    if (Number(old.clicks || 0) > 0) {
      await db.prepare('UPDATE qr_links SET is_active = 0, updated_at = ? WHERE id = ?').run(now, old.id);
    } else {
      await db.prepare('DELETE FROM qr_links WHERE id = ?').run(old.id);
    }
  }

  for (const [index, link] of links.entries()) {
    const id = link.id && existing.some((row) => row.id === link.id) ? link.id : randomUUID();
    const row = existing.find((item) => item.id === id);
    if (row) {
      await db.prepare(`
        UPDATE qr_links SET title = ?, link_type = ?, destination_url = ?, sort_order = ?, is_active = ?, updated_at = ?
        WHERE id = ? AND qr_code_id = ?
      `).run(link.title, link.type, link.url, index + 1, link.is_active ? 1 : 0, now, id, qrId);
    } else {
      await db.prepare(`
        INSERT INTO qr_links (id, qr_code_id, title, link_type, destination_url, sort_order, is_active, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(id, qrId, link.title, link.type, link.url, index + 1, link.is_active ? 1 : 0, now, now);
    }
    link.id = id;
  }
}

export async function publishSnapshot(db, { userId, qr, snapshot, expectedVersion, idempotencyKey = '', operation = 'publish' }) {
  if (idempotencyKey) {
    const previous = await db.prepare(`
      SELECT response_json AS responseJson FROM qr_content_operations
      WHERE qr_id = ? AND idempotency_key = ? AND operation = ?
    `).get(qr.id, idempotencyKey, operation);
    if (previous) return parseJson(previous.responseJson);
  }

  const now = new Date().toISOString();
  let response;
  await db.exec('BEGIN IMMEDIATE');
  try {
    const current = await db.prepare(`
      SELECT q.title, q.is_archived AS isArchived, c.content_type, c.destination, c.description, c.content_version,
        c.content_json, c.expires_at, c.fallback_mode
      FROM qr_codes q LEFT JOIN qr_contents c ON c.qr_id = q.id WHERE q.id = ?
    `).get(qr.id);
    if (current?.isArchived) {
      throw new QrContentError(409, 'QR_ARCHIVED', 'Restore this QR before publishing content.');
    }
    const currentVersion = Number(current?.content_version || 1);
    if (expectedVersion !== undefined && expectedVersion !== null && Number(expectedVersion) !== currentVersion) {
      throw new QrContentError(409, 'CONTENT_VERSION_CONFLICT', 'This QR content was updated on another device.', {
        expected_version: Number(expectedVersion),
        current_version: currentVersion,
        requires_refresh: true,
      });
    }

    await writeHistory(db, qr.id, current, now);
    const nextVersion = currentVersion + 1;
    await db.prepare('UPDATE qr_codes SET title = ? WHERE id = ?').run(snapshot.title, qr.id);
    await db.prepare(`
      INSERT INTO qr_contents
        (qr_id, content_type, destination, description, is_dynamic, content_version, content_json, expires_at, fallback_mode, updated_at)
      VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?, ?)
      ON CONFLICT(qr_id) DO UPDATE SET
        content_type = excluded.content_type,
        destination = excluded.destination,
        description = excluded.description,
        is_dynamic = 1,
        content_version = excluded.content_version,
        content_json = excluded.content_json,
        expires_at = excluded.expires_at,
        fallback_mode = excluded.fallback_mode,
        updated_at = excluded.updated_at
    `).run(
      qr.id, snapshot.contentType, snapshot.destination, snapshot.description, nextVersion,
      snapshot.contentJson || JSON.stringify(snapshot.content || {}), snapshot.expiresAt || '',
      snapshot.fallbackMode || 'business_page', now,
    );

    if (['pdf', 'gallery', 'menu'].includes(snapshot.contentType)) await syncFiles(db, qr.id, snapshot, now);
    else if (['pdf', 'gallery', 'menu'].includes(current?.content_type)) await syncFiles(db, qr.id, { content: {} }, now);

    if (['multiple_links', 'social'].includes(snapshot.contentType)) await syncLinks(db, qr.id, snapshot, now);
    else if (['multiple_links', 'social'].includes(current?.content_type)) await syncLinks(db, qr.id, { content: [] }, now);

    if (['multiple_links', 'social'].includes(snapshot.contentType)) {
      await db.prepare('UPDATE qr_contents SET content_json = ? WHERE qr_id = ?')
        .run(JSON.stringify(snapshot.content), qr.id);
    }

    response = {
      success: true,
      message: 'Content updated successfully. Your existing QR code is ready to scan.',
      data: {
        qr_id: qr.id,
        public_id: qr.slug,
        permanent_url: getPublicQrUrl(qr.slug),
        previous_version: currentVersion,
        content_version: nextVersion,
        qr_changed: false,
        additional_quota_consumed: false,
        updated_at: now,
      },
    };

    if (idempotencyKey) {
      await db.prepare(`
        INSERT INTO qr_content_operations (qr_id, idempotency_key, operation, response_json, created_at)
        VALUES (?, ?, ?, ?, ?)
      `).run(qr.id, idempotencyKey, operation, JSON.stringify(response), now);
    }

    if (operation === 'scheduled_publish') {
      await db.prepare(`
        UPDATE qr_content_schedules SET base_version = ?, updated_at = ?
        WHERE qr_id = ? AND status = 'scheduled' AND publish_at > ? AND base_version = ?
      `).run(nextVersion, now, qr.id, now, currentVersion);
    }

    const restoredFrom = operation.startsWith('restore:') ? operation.slice('restore:'.length) : null;
    await recordQrActivity(
      db,
      qr.id,
      userId,
      restoredFrom ? 'content_restored' : 'content_published',
      {
        content_type: snapshot.contentType,
        content_version: nextVersion,
        source: operation === 'scheduled_publish' ? 'schedule' : operation.startsWith('draft:') ? 'draft' : 'editor',
        ...(restoredFrom ? { restored_from: restoredFrom } : {}),
      },
      now,
    );

    await db.exec('COMMIT');
  } catch (error) {
    await db.exec('ROLLBACK');
    throw error;
  }
  return response;
}

export async function getContentPermissions(db, userId) {
  const eligibility = await checkQrEligibility(db, userId);
  return {
    ...getQrContentPermissions(eligibility.plan_id),
    plan_id: eligibility.plan_id,
    plan_name: eligibility.plan_name,
  };
}

export async function validateSnapshotForUser(db, userId, business, qr, body, options = {}) {
  const eligibility = await checkQrEligibility(db, userId);
  let requestBody = body;
  const rawType = cleanString(body?.content_type || body?.contentType || qr.contentType, 50).toLowerCase();
  const requestedType = aliases[rawType] || rawType;
  if (requestedType === qr.contentType) {
    const current = await loadCurrentSnapshot(db, qr);
    const rawContent = body?.content && typeof body.content === 'object' && !Array.isArray(body.content) ? body.content : {};
    const content = { ...current.content, ...rawContent };
    if (Object.prototype.hasOwnProperty.call(body || {}, 'title')) content.title = body.title;
    if (Object.prototype.hasOwnProperty.call(body || {}, 'description')) content.description = body.description;
    if (Object.prototype.hasOwnProperty.call(body || {}, 'destination')) content.url = body.destination;
    if (requestedType === 'whatsapp' && Object.prototype.hasOwnProperty.call(body || {}, 'destination') && body.destination !== current.destination && !Object.prototype.hasOwnProperty.call(rawContent, 'phone')) {
      delete content.phone;
      delete content.number;
    }
    requestBody = { ...body, content };
  }
  return normalizeAndValidateContent(db, {
    userId,
    businessId: business.id,
    planId: eligibility.plan_id,
    body: requestBody,
    currentQrTitle: qr.title,
    currentContentType: qr.contentType,
    currentDestination: qr.destination,
    currentDescription: qr.description,
    ...options,
  });
}

export async function publishScheduledContent(db, schedule) {
  const { business, qr } = await getQrContext(db, schedule.user_id, schedule.qr_id);
  const permissions = await getContentPermissions(db, schedule.user_id);
  if (!permissions.can_schedule_content) {
    throw new QrContentError(403, 'FEATURE_NOT_ALLOWED', 'Scheduled content is not included in your current plan.');
  }
  const content = parseJson(schedule.content_json);
  const snapshot = await normalizeAndValidateContent(db, {
    userId: schedule.user_id,
    businessId: business.id,
    planId: permissions.plan_id,
    body: {
      content_type: schedule.content_type,
      content,
      title: schedule.title,
      destination: schedule.destination,
      description: schedule.description,
      expires_at: schedule.expires_at,
      fallback_mode: schedule.fallback_mode,
    },
    currentQrTitle: qr.title,
    currentContentType: qr.contentType,
    currentDestination: qr.destination,
    currentDescription: qr.description,
    allowIncomplete: false,
    publishAt: schedule.publish_at,
  });
  return publishSnapshot(db, {
    userId: schedule.user_id,
    qr,
    snapshot,
    expectedVersion: Number(schedule.base_version),
    idempotencyKey: `schedule:${schedule.id}`,
    operation: 'scheduled_publish',
  });
}

export async function processDueContentSchedules(db) {
  const now = new Date().toISOString();
  const staleBefore = new Date(Date.now() - 2 * 60 * 1000).toISOString();
  await db.prepare(`
    UPDATE qr_content_schedules SET status = 'scheduled', updated_at = ?
    WHERE status = 'processing' AND updated_at <= ?
  `).run(now, staleBefore);
  const due = await db.prepare(`
    SELECT * FROM qr_content_schedules WHERE status = 'scheduled' AND publish_at <= ? ORDER BY publish_at ASC LIMIT 25
  `).all(now);
  for (const schedule of due) {
    if (schedule.expires_at && Date.parse(schedule.expires_at) <= Date.now()) {
      await db.prepare(`UPDATE qr_content_schedules SET status = 'expired', failure_reason = 'Content expired before publication.', updated_at = ? WHERE id = ? AND status = 'scheduled'`)
        .run(now, schedule.id);
      continue;
    }
    const claimed = await db.prepare(`UPDATE qr_content_schedules SET status = 'processing', updated_at = ? WHERE id = ? AND status = 'scheduled'`)
      .run(now, schedule.id);
    if (!claimed.changes) continue;
    try {
      const published = await publishScheduledContent(db, schedule);
      await db.prepare(`UPDATE qr_content_schedules SET status = 'published', published_at = ?, updated_at = ?, failure_reason = '' WHERE id = ?`)
        .run(published?.data?.updated_at || new Date().toISOString(), new Date().toISOString(), schedule.id);
      if (schedule.draft_id) {
        await db.prepare(`UPDATE qr_content_drafts SET status = 'published', updated_at = ? WHERE id = ?`)
          .run(new Date().toISOString(), schedule.draft_id);
      }
    } catch (error) {
      const reason = error instanceof QrContentError ? error.code : 'SCHEDULE_PUBLISH_FAILED';
      await db.prepare(`UPDATE qr_content_schedules SET status = 'failed', failure_reason = ?, updated_at = ? WHERE id = ?`)
        .run(reason, new Date().toISOString(), schedule.id);
    }
  }
}
