import { checkQrEligibility } from '../../service/subscription/index.js';

export const controller = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  const subscription = await checkQrEligibility(db, req.userId);

  if (!business) {
    return res.json({
      qrCodes: [],
      summary: { total: 0, active: 0, paused: 0, archived: 0, totalScans: 0 },
      subscription,
    });
  }

  const requestedStatus = ['active', 'paused', 'archived'].includes(String(req.query?.status || '').toLowerCase())
    ? String(req.query.status).toLowerCase()
    : 'all';
  const statusClause = requestedStatus === 'archived'
    ? 'q.is_archived = 1'
    : requestedStatus === 'all'
      ? 'q.is_archived = 0'
      : 'q.is_archived = 0 AND q.status = ?';
  const queryParams = requestedStatus === 'active' || requestedStatus === 'paused'
    ? [business.id, requestedStatus]
    : [business.id];

  const rows = await db.prepare(`
    SELECT q.id, q.title, q.slug, q.status, q.is_archived AS isArchived, q.created_at,
      COALESCE(c.content_type, 'offer') AS contentType,
      COALESCE(c.destination, '') AS destination,
      COALESCE(c.description, '') AS description,
      COALESCE(c.is_dynamic, 1) AS isDynamic,
      COALESCE(c.updated_at, q.created_at) AS updatedAt,
      (SELECT COUNT(*) FROM scan_events s WHERE s.qr_code_id = q.id) AS scans
    FROM qr_codes q
    LEFT JOIN qr_contents c ON c.qr_id = q.id
    WHERE q.business_id = ? AND ${statusClause}
    ORDER BY q.created_at DESC
  `).all(...queryParams);

  const qrCodes = rows.map((row) => ({
    ...row,
    isDynamic: Boolean(row.isDynamic),
    isArchived: Boolean(row.isArchived),
  }));

  const summary = {
    total: Number((await db.prepare('SELECT COUNT(*) AS total FROM qr_codes WHERE business_id = ? AND is_archived = 0').get(business.id))?.total || 0),
    active: Number((await db.prepare("SELECT COUNT(*) AS total FROM qr_codes WHERE business_id = ? AND is_archived = 0 AND status = 'active'").get(business.id))?.total || 0),
    paused: Number((await db.prepare("SELECT COUNT(*) AS total FROM qr_codes WHERE business_id = ? AND is_archived = 0 AND status = 'paused'").get(business.id))?.total || 0),
    archived: Number((await db.prepare('SELECT COUNT(*) AS total FROM qr_codes WHERE business_id = ? AND is_archived = 1').get(business.id))?.total || 0),
    totalScans: Number((await db.prepare(`
      SELECT COUNT(*) AS total FROM scan_events s
      JOIN qr_codes q ON q.id = s.qr_code_id WHERE q.business_id = ?
    `).get(business.id))?.total || 0),
  };

  return res.json({
    qrCodes,
    summary,
    subscription,
  });
};
