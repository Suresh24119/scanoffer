import { checkQrEligibility } from '../../service/subscription/index.js';
import { getPublicQrUrl } from '../../utils/publicQrUrl.js';

export const controller = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const row = await db.prepare(`
    SELECT q.id, q.title, q.slug, q.status, q.is_archived AS isArchived, q.archived_at AS archivedAt, q.created_at AS createdAt,
      COALESCE(c.content_type, 'offer') AS contentType,
      COALESCE(c.destination, '') AS destination,
      COALESCE(c.description, '') AS description,
      COALESCE(c.content_version, 1) AS contentVersion,
      COALESCE(c.expires_at, '') AS expiresAt,
      COALESCE(c.is_dynamic, 1) AS isDynamic,
      COALESCE(c.updated_at, q.created_at) AS updatedAt,
      COALESCE(d.foreground_color, '#111827') AS foregroundColor,
      COALESCE(d.background_color, '#FFFFFF') AS backgroundColor,
      COALESCE(d.logo_url, '') AS logoUrl,
      COALESCE(d.frame_text, 'Scan For Offers') AS frameText,
      COALESCE(d.size, 1024) AS size,
      (SELECT COUNT(*) FROM scan_events s WHERE s.qr_code_id = q.id) AS scans
    FROM qr_codes q
    LEFT JOIN qr_contents c ON c.qr_id = q.id
    LEFT JOIN qr_designs d ON d.qr_id = q.id
    WHERE q.id = ? AND q.business_id = ?
  `).get(req.params.id, business.id);

  if (!row) return res.status(404).json({ error: 'QR code not found.' });

  const eligibility = await checkQrEligibility(db, req.userId);
  const todayPrefix = new Date().toISOString().slice(0, 10);
  const todayRow = await db
    .prepare('SELECT COUNT(*) AS total FROM scan_events WHERE qr_code_id = ? AND scanned_at LIKE ?')
    .get(row.id, `${todayPrefix}%`);
  const historyRow = await db.prepare('SELECT COUNT(*) AS total FROM qr_content_history WHERE qr_id = ?').get(row.id);
  const linksRow = await db
    .prepare('SELECT COUNT(*) AS total FROM qr_link_clicks c JOIN qr_links l ON l.id = c.qr_link_id WHERE l.qr_code_id = ?')
    .get(row.id);

  return res.json({
    qr: {
      ...row,
      isDynamic: Boolean(row.isDynamic),
      isArchived: Boolean(row.isArchived),
      permanent_url: getPublicQrUrl(row.slug),
      generation_status: 'ready',
    },
    statistics: {
      total_scans: Number(row.scans || 0),
      today_scans: Number(todayRow?.total || 0),
      link_clicks: Number(linksRow?.total || 0),
      content_updates: Number(historyRow?.total || 0),
    },
    subscription: {
      plan_id: eligibility.plan_id,
      plan_name: eligibility.plan_name,
      qr_limit: eligibility.qr_limit,
      qr_used: eligibility.qr_used,
      qr_remaining: eligibility.qr_remaining,
      can_create_qr: eligibility.allowed,
    },
  });
};
