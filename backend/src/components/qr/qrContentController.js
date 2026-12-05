import { randomUUID } from 'node:crypto';
import { cleanString } from '../../utils/helpers.js';
import {
  contentErrorResponse,
  getContentPermissions,
  getQrContext,
  loadCurrentSnapshot,
  makeIdempotencyKey,
  normalizeAndValidateContent,
  publishSnapshot,
  validateSnapshotForUser,
} from './qrContentService.js';
import { getPublicQrUrl } from '../../utils/publicQrUrl.js';
import { recordQrActivity } from './activityLog.js';

export const getCurrentContent = async (req, res, _next, db) => {
  try {
    const { business, qr } = await getQrContext(db, req.userId, req.params.id);
    const content = await loadCurrentSnapshot(db, qr);
    return res.json({
      success: true,
      data: {
        qr_id: qr.id,
        public_id: qr.slug,
        permanent_url: getPublicQrUrl(qr.slug),
        status: qr.status,
        content_type: content.contentType,
        content_version: content.contentVersion,
        content: content.content,
        destination: content.destination,
        description: content.description,
        expires_at: content.expiresAt || null,
        updated_at: qr.updatedAt,
        permissions: await getContentPermissions(db, req.userId),
      },
    });
  } catch (error) {
    return contentErrorResponse(res, error);
  }
};

// Validates the current published content and public link. It does not claim to
// verify physical print quality; a real device scan is still needed for that.
export const validateForScan = async (req, res, _next, db) => {
  try {
    const { business, qr } = await getQrContext(db, req.userId, req.params.id);
    const content = await loadCurrentSnapshot(db, qr);
    const snapshot = await validateSnapshotForUser(db, req.userId, business, qr, {
      content_type: content.contentType,
      title: content.title,
      destination: content.destination,
      description: content.description,
      content: content.content,
      expires_at: content.expiresAt,
      fallback_mode: content.fallbackMode,
    }, { allowIncomplete: false });
    const availabilityIssues = [];
    if (qr.isArchived) availabilityIssues.push('This QR is archived. Restore it before sharing with customers.');
    else if (qr.status !== 'active') availabilityIssues.push('This QR is inactive. Activate it before sharing with customers.');

    return res.json({
      success: true,
      data: {
        valid: availabilityIssues.length === 0,
        preflight_only: true,
        qr_id: qr.id,
        public_id: qr.slug,
        permanent_url: getPublicQrUrl(qr.slug),
        content_type: snapshot.contentType,
        content_version: content.contentVersion,
        content_valid: true,
        public_accessible: availabilityIssues.length === 0,
        issues: availabilityIssues,
        message: availabilityIssues.length
          ? availabilityIssues[0]
          : 'Content and permanent URL passed preflight. Scan the printed QR with a phone to confirm print readability.',
      },
    });
  } catch (error) {
    return contentErrorResponse(res, error);
  }
};

export const publishContent = async (req, res, _next, db) => {
  try {
    const { business, qr } = await getQrContext(db, req.userId, req.params.id);
    const expectedVersion = req.body?.expected_version ?? req.body?.expectedVersion ?? qr.contentVersion;
    if (!Number.isSafeInteger(Number(expectedVersion)) || Number(expectedVersion) < 1) {
      return res.status(400).json({ success: false, code: 'CONTENT_INVALID', error: 'A valid expected content version is required.' });
    }
    const snapshot = await validateSnapshotForUser(db, req.userId, business, qr, req.body, { allowIncomplete: false });
    const idempotencyKey = makeIdempotencyKey(
      req.get('idempotency-key'),
      `${qr.id}:${Number(expectedVersion)}:${snapshot.contentType}:${snapshot.contentJson}`,
    );
    const result = await publishSnapshot(db, {
      userId: req.userId,
      qr,
      snapshot,
      expectedVersion,
      idempotencyKey,
    });
    return res.json(result);
  } catch (error) {
    return contentErrorResponse(res, error);
  }
};

export const listDrafts = async (req, res, _next, db) => {
  try {
    const { qr } = await getQrContext(db, req.userId, req.params.id);
    const rows = await db.prepare(`
      SELECT id, qr_id AS qrId, content_type AS contentType, title, destination, description,
        content_json AS contentJson, expires_at AS expiresAt, fallback_mode AS fallbackMode,
        base_version AS baseVersion, status, created_at AS createdAt, updated_at AS updatedAt
      FROM qr_content_drafts WHERE qr_id = ? AND user_id = ? AND status = 'draft'
      ORDER BY updated_at DESC
    `).all(qr.id, req.userId);
    return res.json({ success: true, data: rows.map((row) => ({ ...row, content: safeJson(row.contentJson) })) });
  } catch (error) {
    return contentErrorResponse(res, error);
  }
};

function safeJson(value) {
  try {
    return JSON.parse(value || '{}');
  } catch {
    return {};
  }
}

export const saveDraft = async (req, res, _next, db) => {
  try {
    const { business, qr } = await getQrContext(db, req.userId, req.params.id);
    const snapshot = await validateSnapshotForUser(db, req.userId, business, qr, req.body, { allowIncomplete: true });
    const now = new Date().toISOString();
    const draftId = randomUUID();
    const baseVersion = Number(req.body?.base_version ?? req.body?.baseVersion ?? qr.contentVersion ?? 1);
    if (!Number.isSafeInteger(baseVersion) || baseVersion < 1) {
      return res.status(400).json({ success: false, code: 'CONTENT_INVALID', error: 'A valid base content version is required.' });
    }
    await db.prepare(`
      INSERT INTO qr_content_drafts
        (id, qr_id, user_id, content_type, title, destination, description, content_json, expires_at, fallback_mode, base_version, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?)
    `).run(
      draftId, qr.id, req.userId, snapshot.contentType, snapshot.title, snapshot.destination,
      snapshot.description, snapshot.contentJson, snapshot.expiresAt, snapshot.fallbackMode,
      baseVersion, now, now,
    );
    await recordQrActivity(db, qr.id, req.userId, 'draft_saved', { content_type: snapshot.contentType }, now);
    return res.status(201).json({
      success: true,
      data: { draft_id: draftId, qr_id: qr.id, status: 'draft', published: false, current_content_changed: false, base_version: baseVersion },
    });
  } catch (error) {
    return contentErrorResponse(res, error);
  }
};

export const updateDraft = async (req, res, _next, db) => {
  try {
    const { business, qr } = await getQrContext(db, req.userId, req.params.id);
    const existing = await db.prepare(`
      SELECT * FROM qr_content_drafts WHERE id = ? AND qr_id = ? AND user_id = ? AND status = 'draft'
    `).get(req.params.draftId, qr.id, req.userId);
    if (!existing) return res.status(404).json({ success: false, code: 'DRAFT_NOT_FOUND', error: 'Draft not found.' });
    const snapshot = await validateSnapshotForUser(db, req.userId, business, qr, {
      ...req.body,
      content_type: req.body?.content_type || req.body?.contentType || existing.content_type,
      title: req.body?.title || existing.title,
      destination: req.body?.destination ?? existing.destination,
      description: req.body?.description ?? existing.description,
      content: req.body?.content || safeJson(existing.content_json),
    }, { allowIncomplete: true });
    const now = new Date().toISOString();
    const baseVersion = Number(req.body?.base_version ?? req.body?.baseVersion ?? existing.base_version);
    await db.prepare(`
      UPDATE qr_content_drafts SET content_type = ?, title = ?, destination = ?, description = ?, content_json = ?, expires_at = ?, fallback_mode = ?, base_version = ?, updated_at = ?
      WHERE id = ? AND qr_id = ? AND user_id = ? AND status = 'draft'
    `).run(
      snapshot.contentType, snapshot.title, snapshot.destination, snapshot.description, snapshot.contentJson,
      snapshot.expiresAt, snapshot.fallbackMode, baseVersion, now, existing.id, qr.id, req.userId,
    );
    await recordQrActivity(db, qr.id, req.userId, 'draft_updated', { content_type: snapshot.contentType }, now);
    return res.json({ success: true, data: { draft_id: existing.id, qr_id: qr.id, status: 'draft', published: false, base_version: baseVersion } });
  } catch (error) {
    return contentErrorResponse(res, error);
  }
};

export const deleteDraft = async (req, res, _next, db) => {
  try {
    const { qr } = await getQrContext(db, req.userId, req.params.id);
    const result = await db.prepare(`
      DELETE FROM qr_content_drafts WHERE id = ? AND qr_id = ? AND user_id = ? AND status = 'draft'
    `).run(req.params.draftId, qr.id, req.userId);
    if (!result.changes) return res.status(404).json({ success: false, code: 'DRAFT_NOT_FOUND', error: 'Draft not found.' });
    await recordQrActivity(db, qr.id, req.userId, 'draft_deleted');
    return res.json({ success: true, message: 'Draft removed.' });
  } catch (error) {
    return contentErrorResponse(res, error);
  }
};

export const publishDraft = async (req, res, _next, db) => {
  try {
    const { qr } = await getQrContext(db, req.userId, req.params.id);
    const draft = await db.prepare(`
      SELECT * FROM qr_content_drafts WHERE id = ? AND qr_id = ? AND user_id = ? AND status = 'draft'
    `).get(req.params.draftId, qr.id, req.userId);
    if (!draft) return res.status(404).json({ success: false, code: 'DRAFT_NOT_FOUND', error: 'Draft not found.' });
    const current = await db.prepare('SELECT content_version FROM qr_contents WHERE qr_id = ?').get(qr.id);
    const expectedVersion = req.body?.expected_version ?? req.body?.expectedVersion ?? draft.base_version;
    const currentVersion = Number(current?.content_version || 1);
    if (Number(expectedVersion) !== currentVersion) {
      return res.status(409).json({
        success: false,
        code: 'CONTENT_VERSION_CONFLICT',
        error: 'This QR content was updated on another device.',
        message: 'This QR content was updated on another device.',
        data: { expected_version: Number(expectedVersion), current_version: currentVersion, requires_refresh: true },
      });
    }
    const { business } = await getQrContext(db, req.userId, qr.id);
    const snapshot = await validateSnapshotForUser(db, req.userId, business, qr, {
      content_type: draft.content_type,
      title: draft.title,
      destination: draft.destination,
      description: draft.description,
      expires_at: draft.expires_at,
      fallback_mode: draft.fallback_mode,
      content: safeJson(draft.content_json),
    }, { allowIncomplete: false });
    const idempotencyKey = makeIdempotencyKey(req.get('idempotency-key'), `${qr.id}:${draft.id}:${currentVersion}`);
    const result = await publishSnapshot(db, {
      userId: req.userId,
      qr,
      snapshot,
      expectedVersion,
      idempotencyKey,
      operation: `draft:${draft.id}`,
    });
    await db.prepare("UPDATE qr_content_drafts SET status = 'published', updated_at = ? WHERE id = ?")
      .run(new Date().toISOString(), draft.id);
    return res.json(result);
  } catch (error) {
    return contentErrorResponse(res, error);
  }
};

export const listSchedules = async (req, res, _next, db) => {
  try {
    const { qr } = await getQrContext(db, req.userId, req.params.id);
    const rows = await db.prepare(`
      SELECT id, qr_id AS qrId, draft_id AS draftId, content_type AS contentType, title, destination, description,
        content_json AS contentJson, base_version AS baseVersion, publish_at AS publishAt, expires_at AS expiresAt,
        timezone, fallback_mode AS fallbackMode, status, published_at AS publishedAt,
        failure_reason AS failureReason, created_at AS createdAt
      FROM qr_content_schedules WHERE qr_id = ? AND user_id = ?
        AND status IN ('scheduled', 'processing', 'published', 'failed')
      ORDER BY publish_at ASC LIMIT 100
    `).all(qr.id, req.userId);
    return res.json({ success: true, data: rows.map((row) => ({ ...row, content: safeJson(row.contentJson) })) });
  } catch (error) {
    return contentErrorResponse(res, error);
  }
};

export const createSchedule = async (req, res, _next, db) => {
  try {
    const { business, qr } = await getQrContext(db, req.userId, req.params.id);
    const draftId = cleanString(req.body?.draft_id || req.body?.draftId, 80);
    if (!draftId) return res.status(400).json({ success: false, code: 'CONTENT_INVALID', error: 'A saved draft is required to schedule content.' });
    const draft = await db.prepare(`
      SELECT * FROM qr_content_drafts WHERE id = ? AND qr_id = ? AND user_id = ? AND status = 'draft'
    `).get(draftId, qr.id, req.userId);
    if (!draft) return res.status(404).json({ success: false, code: 'DRAFT_NOT_FOUND', error: 'Save or select a draft before scheduling it.' });

    const permissions = await getContentPermissions(db, req.userId);
    if (!permissions.can_schedule_content) {
      return res.status(403).json({ success: false, code: 'FEATURE_NOT_ALLOWED', error: 'Scheduled updates require a paid plan.' });
    }
    const publishAtMs = Date.parse(req.body?.publish_at || req.body?.publishAt || '');
    if (!Number.isFinite(publishAtMs) || publishAtMs <= Date.now() + 30000) {
      return res.status(400).json({ success: false, code: 'CONTENT_INVALID', error: 'Choose a publication time at least 30 seconds in the future.' });
    }
    const publishAt = new Date(publishAtMs).toISOString();
    const expiresAtMs = req.body?.expires_at || req.body?.expiresAt ? Date.parse(req.body.expires_at || req.body.expiresAt) : null;
    if (expiresAtMs !== null && (!Number.isFinite(expiresAtMs) || expiresAtMs <= publishAtMs)) {
      return res.status(400).json({ success: false, code: 'CONTENT_INVALID', error: 'Expiry must be later than publication time.' });
    }
    const expiresAt = expiresAtMs === null ? '' : new Date(expiresAtMs).toISOString();
    const timezone = cleanString(req.body?.timezone || 'Asia/Kolkata', 100);
    try {
      new Intl.DateTimeFormat('en', { timeZone: timezone });
    } catch {
      return res.status(400).json({ success: false, code: 'CONTENT_INVALID', error: 'Choose a valid time zone.' });
    }

    const snapshot = await normalizeAndValidateContent(db, {
      userId: req.userId,
      businessId: business.id,
      planId: permissions.plan_id,
      body: {
        content_type: draft.content_type,
        title: draft.title,
        destination: draft.destination,
        description: draft.description,
        content: safeJson(draft.content_json),
        expires_at: expiresAt,
        fallback_mode: req.body?.fallback_mode || draft.fallback_mode,
      },
      currentQrTitle: qr.title,
      currentContentType: qr.contentType,
      currentDestination: qr.destination,
      currentDescription: qr.description,
      allowIncomplete: false,
      publishAt,
    });

    const idempotencyKey = makeIdempotencyKey(
      req.get('idempotency-key'),
      `${qr.id}:${draftId}:${publishAt}:${expiresAt}:${draft.base_version}`,
    );
    const priorOperation = await db.prepare(`
      SELECT response_json AS responseJson FROM qr_content_operations
      WHERE qr_id = ? AND idempotency_key = ? AND operation = 'schedule'
    `).get(qr.id, idempotencyKey);
    if (priorOperation) return res.status(200).json(safeJson(priorOperation.responseJson));

    const current = await db.prepare('SELECT content_version FROM qr_contents WHERE qr_id = ?').get(qr.id);
    const currentVersion = Number(current?.content_version || 1);
    if (currentVersion !== Number(draft.base_version)) {
      return res.status(409).json({
        success: false,
        code: 'CONTENT_VERSION_CONFLICT',
        error: 'This QR content was updated on another device.',
        data: { expected_version: Number(draft.base_version), current_version: currentVersion, requires_refresh: true },
      });
    }

    const count = await db.prepare(`
      SELECT COUNT(*) AS total FROM qr_content_schedules s
      JOIN qr_codes q ON q.id = s.qr_id
      WHERE q.business_id = ? AND s.status IN ('scheduled', 'processing')
    `).get(business.id);
    if (Number(count?.total || 0) >= permissions.max_active_schedules) {
      return res.status(403).json({
        success: false,
        code: 'SCHEDULE_LIMIT_REACHED',
        error: `Your ${permissions.plan_name} plan allows ${permissions.max_active_schedules} active scheduled updates.`,
        data: { ...permissions, active_schedules: Number(count?.total || 0) },
      });
    }

    const existing = await db.prepare(`
      SELECT id, publish_at AS publishAt, expires_at AS expiresAt FROM qr_content_schedules
      WHERE qr_id = ? AND status IN ('scheduled', 'processing')
    `).all(qr.id);
    const conflict = existing.some((item) => {
      const existingStart = Date.parse(item.publishAt);
      const existingEnd = item.expiresAt ? Date.parse(item.expiresAt) : null;
      const newStart = publishAtMs;
      const newEnd = expiresAtMs;
      if (existingStart === newStart) return true;
      if (existingEnd !== null && newStart >= existingStart && newStart < existingEnd) return true;
      if (newEnd !== null && existingStart >= newStart && existingStart < newEnd) return true;
      if (existingEnd !== null && newEnd !== null && existingStart < newEnd && newStart < existingEnd) return true;
      return false;
    });
    if (conflict) return res.status(409).json({ success: false, code: 'SCHEDULE_CONFLICT', error: 'This QR already has content scheduled during that time.' });

    const scheduleId = randomUUID();
    const now = new Date().toISOString();
    const response = {
      success: true,
      message: 'Content update scheduled.',
      data: {
        schedule_id: scheduleId,
        qr_id: qr.id,
        status: 'scheduled',
        publish_at: publishAt,
        expires_at: expiresAt || null,
        current_content_changed: false,
      },
    };

    await db.exec('BEGIN IMMEDIATE');
    try {
      const transactionDuplicate = await db.prepare(`
        SELECT response_json AS responseJson FROM qr_content_operations
        WHERE qr_id = ? AND idempotency_key = ? AND operation = 'schedule'
      `).get(qr.id, idempotencyKey);
      if (transactionDuplicate) {
        await db.exec('ROLLBACK');
        return res.status(200).json(safeJson(transactionDuplicate.responseJson));
      }

      const transactionVersion = await db.prepare('SELECT content_version FROM qr_contents WHERE qr_id = ?').get(qr.id);
      const currentVersionInTransaction = Number(transactionVersion?.content_version || 1);
      if (currentVersionInTransaction !== Number(draft.base_version)) {
        await db.exec('ROLLBACK');
        return res.status(409).json({
          success: false,
          code: 'CONTENT_VERSION_CONFLICT',
          error: 'This QR content was updated on another device.',
          data: { expected_version: Number(draft.base_version), current_version: currentVersionInTransaction, requires_refresh: true },
        });
      }

      const transactionCount = await db.prepare(`
        SELECT COUNT(*) AS total FROM qr_content_schedules s
        JOIN qr_codes q ON q.id = s.qr_id
        WHERE q.business_id = ? AND s.status IN ('scheduled', 'processing')
      `).get(business.id);
      if (Number(transactionCount?.total || 0) >= permissions.max_active_schedules) {
        await db.exec('ROLLBACK');
        return res.status(403).json({
          success: false,
          code: 'SCHEDULE_LIMIT_REACHED',
          error: `Your ${permissions.plan_name} plan allows ${permissions.max_active_schedules} active scheduled updates.`,
          data: { ...permissions, active_schedules: Number(transactionCount?.total || 0) },
        });
      }

      const transactionExisting = await db.prepare(`
        SELECT publish_at AS publishAt, expires_at AS expiresAt FROM qr_content_schedules
        WHERE qr_id = ? AND status IN ('scheduled', 'processing')
      `).all(qr.id);
      const transactionConflict = transactionExisting.some((item) => {
        const existingStart = Date.parse(item.publishAt);
        const existingEnd = item.expiresAt ? Date.parse(item.expiresAt) : null;
        if (existingStart === publishAtMs) return true;
        if (existingEnd !== null && publishAtMs >= existingStart && publishAtMs < existingEnd) return true;
        if (expiresAtMs !== null && existingStart >= publishAtMs && existingStart < expiresAtMs) return true;
        return existingEnd !== null && expiresAtMs !== null && existingStart < expiresAtMs && publishAtMs < existingEnd;
      });
      if (transactionConflict) {
        await db.exec('ROLLBACK');
        return res.status(409).json({ success: false, code: 'SCHEDULE_CONFLICT', error: 'This QR already has content scheduled during that time.' });
      }

      await db.prepare(`
        INSERT INTO qr_content_schedules
          (id, qr_id, draft_id, user_id, content_type, title, destination, description, content_json, base_version,
           publish_at, expires_at, timezone, fallback_mode, status, idempotency_key, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'scheduled', ?, ?, ?)
      `).run(
        scheduleId, qr.id, draft.id, req.userId, snapshot.contentType, snapshot.title, snapshot.destination,
        snapshot.description, snapshot.contentJson, currentVersion, publishAt, expiresAt, timezone,
        snapshot.fallbackMode, idempotencyKey, now, now,
      );
      await db.prepare(`
        INSERT INTO qr_content_operations (qr_id, idempotency_key, operation, response_json, created_at)
        VALUES (?, ?, 'schedule', ?, ?)
      `).run(qr.id, idempotencyKey, JSON.stringify(response), now);
      await recordQrActivity(db, qr.id, req.userId, 'content_scheduled', {
        content_type: snapshot.contentType,
        publish_at: publishAt,
      }, now);
      await db.exec('COMMIT');
    } catch (error) {
      await db.exec('ROLLBACK');
      throw error;
    }
    return res.status(201).json(response);
  } catch (error) {
    return contentErrorResponse(res, error);
  }
};

export const cancelSchedule = async (req, res, _next, db) => {
  try {
    const { qr } = await getQrContext(db, req.userId, req.params.id);
    const result = await db.prepare(`
      UPDATE qr_content_schedules SET status = 'cancelled', updated_at = ?
      WHERE id = ? AND qr_id = ? AND user_id = ? AND status = 'scheduled'
    `).run(new Date().toISOString(), req.params.scheduleId, qr.id, req.userId);
    if (!result.changes) return res.status(404).json({ success: false, code: 'SCHEDULE_NOT_FOUND', error: 'Upcoming schedule not found.' });
    await recordQrActivity(db, qr.id, req.userId, 'schedule_cancelled', { schedule_id: req.params.scheduleId });
    return res.json({ success: true, message: 'Scheduled update cancelled.' });
  } catch (error) {
    return contentErrorResponse(res, error);
  }
};

async function findHistoryRow(db, qrId, rawVersion) {
  const requestedVersion = String(rawVersion || '').trim();
  const numericVersion = Number(requestedVersion);
  return Number.isSafeInteger(numericVersion) && numericVersion > 0
    ? db.prepare(`
      SELECT id, title, content_type AS contentType, destination, description, content_version AS contentVersion,
        content_json AS contentJson, expires_at AS expiresAt, fallback_mode AS fallbackMode
      FROM qr_content_history WHERE qr_id = ? AND content_version = ?
      ORDER BY created_at DESC LIMIT 1
    `).get(qrId, numericVersion)
    : db.prepare(`
      SELECT id, title, content_type AS contentType, destination, description, content_version AS contentVersion,
        content_json AS contentJson, expires_at AS expiresAt, fallback_mode AS fallbackMode
      FROM qr_content_history WHERE id = ? AND qr_id = ?
    `).get(requestedVersion, qrId);
}

export const validateHistoryRestore = async (req, res, _next, db) => {
  try {
    const { business, qr } = await getQrContext(db, req.userId, req.params.id);
    const history = await findHistoryRow(db, qr.id, req.params.version);
    if (!history) {
      return res.status(404).json({ success: false, code: 'VERSION_NOT_FOUND', error: 'History version not found.' });
    }
    const issues = [];
    if (qr.isArchived) {
      issues.push({ code: 'QR_ARCHIVED', message: 'Restore this QR before restoring historical content.' });
    }
    if (history.expiresAt && !Number.isNaN(Date.parse(history.expiresAt)) && Date.parse(history.expiresAt) <= Date.now()) {
      issues.push({ code: 'OFFER_EXPIRED', message: 'The previous offer has expired. Restore as draft to update its validity.' });
    }
    const content = safeJson(history.contentJson);
    if (['pdf', 'gallery', 'menu'].includes(history.contentType) && Array.isArray(content.files) && content.files.length > 0) {
      const uploadIds = content.files.map((f) => f?.upload_id || f?.id).filter(Boolean);
      if (uploadIds.length > 0) {
        const placeholders = uploadIds.map(() => '?').join(', ');
        const found = await db.prepare(`SELECT id FROM uploads WHERE id IN (${placeholders})`).all(...uploadIds);
        if (found.length < uploadIds.length) {
          issues.push({ code: 'FILE_NOT_FOUND', message: 'One or more historical files are no longer available. Upload a replacement in draft mode.' });
        }
      }
    }
    if (issues.length === 0) {
      try {
        await validateSnapshotForUser(db, req.userId, business, qr, {
          content_type: history.contentType,
          title: history.title || qr.title,
          destination: history.destination,
          description: history.description,
          expires_at: history.expiresAt,
          fallback_mode: history.fallbackMode,
          content,
        }, { allowIncomplete: false });
      } catch (err) {
        issues.push({ code: err?.code || 'INVALID_DESTINATION', message: err?.message || 'Historical content requires updates before publishing.' });
      }
    }
    return res.json({
      success: true,
      data: {
        version: Number(history.contentVersion || 1),
        can_restore: issues.length === 0,
        issues,
        can_restore_as_draft: !qr.isArchived,
      },
    });
  } catch (error) {
    return contentErrorResponse(res, error);
  }
};

export const createDraftFromHistory = async (req, res, _next, db) => {
  try {
    const { qr } = await getQrContext(db, req.userId, req.params.id);
    if (qr.isArchived) {
      return res.status(409).json({ success: false, code: 'QR_ARCHIVED', error: 'Restore this QR before creating a draft.' });
    }
    const history = await findHistoryRow(db, qr.id, req.params.version);
    if (!history) {
      return res.status(404).json({ success: false, code: 'VERSION_NOT_FOUND', error: 'History version not found.' });
    }
    const current = await db.prepare('SELECT content_version FROM qr_contents WHERE qr_id = ?').get(qr.id);
    const baseVersion = Number(current?.content_version || 1);
    const draftId = randomUUID();
    const now = new Date().toISOString();
    await db.prepare(`
      INSERT INTO qr_content_drafts
        (id, qr_id, user_id, content_type, title, destination, description, content_json, expires_at, fallback_mode, base_version, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?)
    `).run(
      draftId,
      qr.id,
      req.userId,
      history.contentType,
      history.title || qr.title || 'Restored Draft',
      history.destination || '',
      history.description || '',
      history.contentJson || '{}',
      history.expiresAt || '',
      history.fallbackMode || 'business_page',
      baseVersion,
      now,
      now,
    );
    await recordQrActivity(db, qr.id, req.userId, 'draft_saved', {
      draft_id: draftId,
      source_version: Number(history.contentVersion || 1),
      content_type: history.contentType,
    });
    return res.status(201).json({
      success: true,
      data: {
        draft_id: draftId,
        source_version: Number(history.contentVersion || 1),
        base_version: baseVersion,
        status: 'draft',
        current_content_changed: false,
      },
    });
  } catch (error) {
    return contentErrorResponse(res, error);
  }
};

export const restoreHistoryVersion = async (req, res, _next, db) => {
  try {
    const { qr } = await getQrContext(db, req.userId, req.params.id);
    const history = await findHistoryRow(db, qr.id, req.params.version);
    if (!history) return res.status(404).json({ success: false, code: 'HISTORY_VERSION_NOT_FOUND', error: 'History version not found.' });
    const current = await db.prepare('SELECT content_version FROM qr_contents WHERE qr_id = ?').get(qr.id);
    const currentVersion = Number(current?.content_version || 1);
    const expectedVersion = req.body?.expected_version ?? req.body?.expectedVersion ?? currentVersion;
    if (!Number.isSafeInteger(Number(expectedVersion)) || Number(expectedVersion) < 1) {
      return res.status(400).json({ success: false, code: 'CONTENT_INVALID', error: 'A valid expected content version is required.' });
    }
    if (Number(expectedVersion) !== currentVersion) {
      return res.status(409).json({
        success: false,
        code: 'CONTENT_VERSION_CONFLICT',
        error: 'This QR content was updated on another device.',
        data: { expected_version: Number(expectedVersion), current_version: currentVersion, requires_refresh: true },
      });
    }
    const { business } = await getQrContext(db, req.userId, qr.id);
    const snapshot = await validateSnapshotForUser(db, req.userId, business, qr, {
      content_type: history.contentType,
      title: history.title || qr.title,
      destination: history.destination,
      description: history.description,
      expires_at: history.expiresAt,
      fallback_mode: history.fallbackMode,
      content: safeJson(history.contentJson),
    }, { allowIncomplete: false });
    const key = makeIdempotencyKey(req.get('idempotency-key'), `${qr.id}:restore:${req.params.version}:${currentVersion}`);
    const result = await publishSnapshot(db, {
      userId: req.userId,
      qr,
      snapshot,
      expectedVersion,
      idempotencyKey: key,
      operation: `restore:${req.params.version}`,
    });
    return res.json({
      ...result,
      message: 'Content restored successfully without changing the permanent QR URL.',
      data: {
        ...(result.data || {}),
        qr_id: qr.id,
        public_id: qr.slug,
        restored_from_version: Number(history.contentVersion || req.params.version || 1),
        previous_version: currentVersion,
        new_version: Number(result?.data?.content_version || currentVersion + 1),
        permanent_url: getPublicQrUrl(qr.slug),
        qr_changed: false,
        additional_quota_consumed: false,
      },
    });
  } catch (error) {
    return contentErrorResponse(res, error);
  }
};

