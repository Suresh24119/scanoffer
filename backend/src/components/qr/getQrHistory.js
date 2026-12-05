import { getContentPermissions } from './qrContentService.js';
import { getPublicQrUrl } from '../../utils/publicQrUrl.js';

function parseContentJson(raw) {
  try { return JSON.parse(raw || '{}'); } catch { return {}; }
}

async function resolveQrContext(db, userId, qrId) {
  const business = await db
    .prepare('SELECT id FROM business_profiles WHERE user_id = ?')
    .get(userId);
  if (!business) return { errorStatus: 404, error: 'Business profile not found.' };
  const qr = await db
    .prepare('SELECT id, title, slug, status, is_archived AS isArchived FROM qr_codes WHERE id = ? AND business_id = ?')
    .get(qrId, business.id);
  if (!qr) return { errorStatus: 404, error: 'QR code not found.' };
  return { business, qr };
}

export const controller = async (req, res, _next, db) => {
  const ctx = await resolveQrContext(db, req.userId, req.params.id);
  if (ctx.error) return res.status(ctx.errorStatus).json({ error: ctx.error });
  const { qr } = ctx;

  const permissions = await getContentPermissions(db, req.userId);
  const currentRow = await db.prepare('SELECT content_version FROM qr_contents WHERE qr_id = ?').get(qr.id);
  const currentVersion = Number(currentRow?.content_version || 1);

  const period = String(req.query?.period || 'all');
  if (!['7', '30', '90', 'all'].includes(period)) {
    return res.status(400).json({ success: false, code: 'INVALID_PERIOD', error: 'Choose a 7, 30, 90 day, or all-time history period.' });
  }
  const paginated = req.query?.page !== undefined || req.query?.limit !== undefined;
  const page = paginated ? Number(req.query?.page ?? 1) : 1;
  const limit = paginated ? Number(req.query?.limit ?? 20) : 0;
  if (paginated && (!Number.isSafeInteger(page) || page < 1 || page > 100000 || !Number.isSafeInteger(limit) || limit < 1 || limit > 50)) {
    return res.status(400).json({ success: false, code: 'INVALID_PAGINATION', error: 'History page must be positive and page size must be between 1 and 50.' });
  }
  const contentType = String(req.query?.content_type || '').trim().slice(0, 50);
  const search = String(req.query?.search || req.query?.q || '').trim().slice(0, 120).toLowerCase();
  const conditions = ['qr_id = ?'];
  const values = [qr.id];
  let since = '';
  if (period !== 'all') {
    since = new Date(Date.now() - Number(period) * 24 * 60 * 60 * 1000).toISOString();
    conditions.push('created_at >= ?');
    values.push(since);
  }
  if (contentType && contentType !== 'all') {
    conditions.push('content_type = ?');
    values.push(contentType);
  }
  if (search) {
    const like = `%${search}%`;
    conditions.push('(LOWER(title) LIKE ? OR LOWER(destination) LIKE ? OR LOWER(description) LIKE ? OR LOWER(content_type) LIKE ? OR CAST(content_version AS TEXT) LIKE ?)');
    values.push(like, like, like, like, like);
  }
  const where = conditions.join(' AND ');
  const totalRow = paginated
    ? await db.prepare(`SELECT COUNT(*) AS total FROM qr_content_history WHERE ${where}`).get(...values)
    : null;
  const maxAllowed = permissions.history_version_limit ? Number(permissions.history_version_limit) : null;
  const effectiveLimit = paginated
    ? (maxAllowed ? Math.min(limit, Math.max(1, maxAllowed - (page - 1) * limit)) : limit)
    : (maxAllowed || 0);
  const rows = maxAllowed && paginated && (page - 1) * limit >= maxAllowed
    ? []
    : await db.prepare(`
      SELECT id, qr_id AS qrId, title, content_type AS contentType, destination, description,
        content_version AS contentVersion, content_json AS contentJson, expires_at AS expiresAt,
        fallback_mode AS fallbackMode, change_type AS changeType, restored_from_version AS restoredFromVersion,
        changed_by AS changedBy, change_reason AS changeReason, created_at AS createdAt
      FROM qr_content_history
      WHERE ${where}
      ORDER BY content_version DESC, created_at DESC
      ${(paginated || maxAllowed) ? 'LIMIT ? OFFSET ?' : ''}
    `).all(...values, ...((paginated || maxAllowed) ? [effectiveLimit || 10, paginated ? (page - 1) * limit : 0] : []));
  const history = rows.map((row) => ({
    ...row,
    content: parseContentJson(row.contentJson),
    isCurrent: Number(row.contentVersion) === currentVersion,
  }));

  const activityConditions = ['qr_id = ?', 'user_id = ?'];
  const activityValues = [qr.id, req.userId];
  if (since) {
    activityConditions.push('created_at >= ?');
    activityValues.push(since);
  }
  const activityRows = await db.prepare(`
    SELECT id, action, metadata_json AS metadataJson, created_at AS createdAt
    FROM qr_activity_logs WHERE ${activityConditions.join(' AND ')}
    ORDER BY created_at DESC LIMIT 100
  `).all(...activityValues);
  const activity = activityRows.map((row) => {
    let metadata = {};
    try { metadata = JSON.parse(row.metadataJson || '{}'); } catch { metadata = {}; }
    return { id: row.id, action: row.action, metadata, createdAt: row.createdAt };
  });

  const totalAvailable = Number(totalRow?.total || history.length);
  const cappedTotal = maxAllowed ? Math.min(totalAvailable, maxAllowed) : totalAvailable;

  return res.json({
    success: true,
    qr: { ...qr, permanentUrl: getPublicQrUrl(qr.slug), currentVersion },
    current_version: currentVersion,
    total_versions: totalAvailable,
    history_limited: Boolean(maxAllowed && totalAvailable > maxAllowed),
    permissions,
    history,
    activity,
    ...(paginated ? {
      pagination: {
        page,
        limit,
        total: cappedTotal,
        total_pages: Math.max(1, Math.ceil(cappedTotal / limit)),
      },
    } : {}),
  });
};

export const getHistoryVersionDetails = async (req, res, _next, db) => {
  const ctx = await resolveQrContext(db, req.userId, req.params.id);
  if (ctx.error) return res.status(ctx.errorStatus).json({ error: ctx.error });
  const { qr } = ctx;
  const rawVersion = String(req.params.version || '').trim();
  const numericVersion = Number(rawVersion);
  const row = Number.isSafeInteger(numericVersion) && numericVersion > 0
    ? await db.prepare(`
      SELECT id, qr_id AS qrId, title, content_type AS contentType, destination, description,
        content_version AS contentVersion, content_json AS contentJson, expires_at AS expiresAt,
        fallback_mode AS fallbackMode, change_type AS changeType, restored_from_version AS restoredFromVersion,
        changed_by AS changedBy, change_reason AS changeReason, created_at AS createdAt
      FROM qr_content_history WHERE qr_id = ? AND content_version = ?
      ORDER BY created_at DESC LIMIT 1
    `).get(qr.id, numericVersion)
    : await db.prepare(`
      SELECT id, qr_id AS qrId, title, content_type AS contentType, destination, description,
        content_version AS contentVersion, content_json AS contentJson, expires_at AS expiresAt,
        fallback_mode AS fallbackMode, change_type AS changeType, restored_from_version AS restoredFromVersion,
        changed_by AS changedBy, change_reason AS changeReason, created_at AS createdAt
      FROM qr_content_history WHERE id = ? AND qr_id = ?
    `).get(rawVersion, qr.id);
  if (!row) {
    return res.status(404).json({ success: false, code: 'VERSION_NOT_FOUND', error: 'History version not found.' });
  }
  return res.json({
    success: true,
    data: {
      ...row,
      content: parseContentJson(row.contentJson),
      permanent_url: getPublicQrUrl(qr.slug),
    },
  });
};

export const compareHistoryVersions = async (req, res, _next, db) => {
  const ctx = await resolveQrContext(db, req.userId, req.params.id);
  if (ctx.error) return res.status(ctx.errorStatus).json({ error: ctx.error });
  const { qr } = ctx;

  const fromVersion = Number(req.query?.from);
  const currentRow = await db.prepare('SELECT content_version, title, content_type, destination, description, content_json, expires_at FROM qr_contents WHERE qr_id = ?').get(qr.id);
  const currentVersion = Number(currentRow?.content_version || 1);
  const toVersion = req.query?.to ? Number(req.query.to) : currentVersion;
  if (!Number.isSafeInteger(fromVersion) || fromVersion < 1 || !Number.isSafeInteger(toVersion) || toVersion < 1) {
    return res.status(400).json({ success: false, code: 'INVALID_VERSION_RANGE', error: 'Provide valid positive "from" and "to" version numbers.' });
  }

  const fromRow = await db.prepare(`
    SELECT title, content_type AS contentType, destination, description, content_version AS contentVersion, content_json AS contentJson, expires_at AS expiresAt
    FROM qr_content_history WHERE qr_id = ? AND content_version = ? ORDER BY created_at DESC LIMIT 1
  `).get(qr.id, fromVersion);
  const toRow = toVersion === currentVersion && currentRow
    ? {
      title: qr.title,
      contentType: currentRow.content_type,
      destination: currentRow.destination,
      description: currentRow.description,
      contentVersion: currentVersion,
      contentJson: currentRow.content_json,
      expiresAt: currentRow.expires_at,
    }
    : await db.prepare(`
      SELECT title, content_type AS contentType, destination, description, content_version AS contentVersion, content_json AS contentJson, expires_at AS expiresAt
      FROM qr_content_history WHERE qr_id = ? AND content_version = ? ORDER BY created_at DESC LIMIT 1
    `).get(qr.id, toVersion);

  if (!fromRow || !toRow) {
    return res.status(404).json({ success: false, code: 'VERSION_NOT_FOUND', error: 'One or both versions were not found.' });
  }

  const fromContent = parseContentJson(fromRow.contentJson);
  const toContent = parseContentJson(toRow.contentJson);
  const changes = [];
  const compareFields = [
    ['content_type', fromRow.contentType, toRow.contentType],
    ['title', fromRow.title || fromContent.title || '', toRow.title || toContent.title || ''],
    ['description', fromRow.description || fromContent.description || '', toRow.description || toContent.description || ''],
    ['destination', fromRow.destination || fromContent.url || '', toRow.destination || toContent.url || ''],
    ['expires_at', fromRow.expiresAt || '', toRow.expiresAt || ''],
    ['discount_value', fromContent.discount_value ?? '', toContent.discount_value ?? ''],
  ];
  for (const [field, prev, curr] of compareFields) {
    if (String(prev ?? '') !== String(curr ?? '')) {
      changes.push({ field, previous_value: prev ?? null, current_value: curr ?? null });
    }
  }

  return res.json({
    success: true,
    data: {
      from_version: fromVersion,
      to_version: toVersion,
      from_snapshot: { ...fromRow, content: fromContent },
      to_snapshot: { ...toRow, content: toContent },
      changes,
      permanent_url: getPublicQrUrl(qr.slug),
      permanent_url_changed: false,
    },
  });
};

export const getQrActivity = async (req, res, _next, db) => {
  const ctx = await resolveQrContext(db, req.userId, req.params.id);
  if (ctx.error) return res.status(ctx.errorStatus).json({ error: ctx.error });
  const { qr } = ctx;
  const rows = await db.prepare(`
    SELECT id, action, metadata_json AS metadataJson, created_at AS createdAt
    FROM qr_activity_logs WHERE qr_id = ? AND user_id = ?
    ORDER BY created_at DESC LIMIT 100
  `).all(qr.id, req.userId);
  return res.json({
    success: true,
    data: rows.map((row) => ({ id: row.id, action: row.action, metadata: parseContentJson(row.metadataJson), createdAt: row.createdAt })),
  });
};

export const exportHistory = async (req, res, _next, db) => {
  const ctx = await resolveQrContext(db, req.userId, req.params.id);
  if (ctx.error) return res.status(ctx.errorStatus).json({ error: ctx.error });
  const { qr } = ctx;
  const permissions = await getContentPermissions(db, req.userId);
  if (!permissions.can_export_history) {
    return res.status(403).json({
      success: false,
      code: 'FEATURE_NOT_ALLOWED',
      error: 'History export is available on Business and Enterprise plans.',
    });
  }
  const rows = await db.prepare(`
    SELECT content_version AS version, content_type AS contentType, title, destination, change_type AS changeType, created_at AS createdAt
    FROM qr_content_history WHERE qr_id = ?
    ORDER BY content_version DESC, created_at DESC
  `).all(qr.id);

  const escapeCsv = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;
  const lines = [
    ['Version', 'Content Type', 'Title', 'Destination', 'Change Type', 'Published At'].join(','),
    ...rows.map((r) => [r.version, r.contentType, r.title, r.destination, r.changeType || 'update', r.createdAt].map(escapeCsv).join(',')),
  ];
  return res.json({
    success: true,
    data: {
      qr_id: qr.id,
      public_id: qr.slug,
      filename: `scanoffer-${qr.slug}-history.csv`,
      mime_type: 'text/csv',
      csv: lines.join('\n'),
      total_rows: rows.length,
    },
  });
};
