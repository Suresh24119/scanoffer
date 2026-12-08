import { randomUUID } from 'node:crypto';
import { checkQrEligibility } from '../../service/subscription/index.js';
import { cleanString } from '../../utils/helpers.js';
import { getPublicQrUrl } from '../../utils/publicQrUrl.js';
import { recordQrActivity } from './activityLog.js';

export const renameQr = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const name = cleanString(req.body?.name || req.body?.title, 100);
  if (!name) return res.status(400).json({ error: 'QR name is required.' });

  const result = await db
    .prepare('UPDATE qr_codes SET title = ? WHERE id = ? AND business_id = ?')
    .run(name, req.params.id, business.id);
  if (!result.changes) return res.status(404).json({ error: 'QR code not found.' });
  await recordQrActivity(db, req.params.id, req.userId, 'qr_renamed');

  return res.json({ success: true, message: 'QR renamed successfully.', title: name });
};

export const archiveQr = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const qr = await db.prepare('SELECT id, slug, status, is_archived AS isArchived FROM qr_codes WHERE id = ? AND business_id = ?')
    .get(req.params.id, business.id);
  if (!qr) return res.status(404).json({ error: 'QR code not found.' });
  if (!qr.isArchived) {
    const archivedAt = new Date().toISOString();
    await db.prepare(`
      UPDATE qr_codes
      SET is_archived = 1, archived_previous_status = status, archived_at = ?
      WHERE id = ? AND business_id = ? AND is_archived = 0
    `).run(archivedAt, qr.id, business.id);
    await recordQrActivity(db, qr.id, req.userId, 'qr_archived', {}, archivedAt);
  }

  return res.json({
    success: true,
    message: 'QR code archived. Its permanent URL is preserved and can be restored later.',
    data: { id: qr.id, slug: qr.slug, is_archived: true, permanent_url: getPublicQrUrl(qr.slug), permanent_url_changed: false },
  });
};

export const restoreArchivedQr = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const qr = await db.prepare(`
    SELECT id, slug, status, is_archived AS isArchived, archived_previous_status AS previousStatus
    FROM qr_codes WHERE id = ? AND business_id = ?
  `).get(req.params.id, business.id);
  if (!qr) return res.status(404).json({ error: 'QR code not found.' });
  if (qr.isArchived) {
    await db.prepare(`
      UPDATE qr_codes
      SET status = CASE WHEN archived_previous_status IN ('active', 'paused') THEN archived_previous_status ELSE 'active' END,
          is_archived = 0, archived_at = ''
      WHERE id = ? AND business_id = ? AND is_archived = 1
    `).run(qr.id, business.id);
    await recordQrActivity(db, qr.id, req.userId, 'qr_restored');
  }
  const restored = qr.isArchived ? qr.previousStatus : qr.status;

  return res.json({
    success: true,
    message: 'QR code restored. Its permanent URL is unchanged.',
    data: {
      id: qr.id,
      slug: qr.slug,
      status: restored === 'paused' ? 'paused' : 'active',
      is_archived: false,
      permanent_url: getPublicQrUrl(qr.slug),
      permanent_url_changed: false,
    },
  });
};

export const duplicateQr = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const sourceExists = await db.prepare('SELECT id FROM qr_codes WHERE id = ? AND business_id = ? AND is_archived = 0').get(req.params.id, business.id);
  if (!sourceExists) return res.status(404).json({ error: 'QR code not found.' });

  let source;
  let newId;
  let newTitle;
  let slug;
  const nowIso = new Date().toISOString();

  await db.exec('BEGIN IMMEDIATE');
  try {
    await db.prepare(`SELECT id FROM business_profiles WHERE id = ? ${db.isPostgres ? 'FOR UPDATE' : ''}`).get(business.id);
    const eligibility = await checkQrEligibility(db, req.userId);
    if (!eligibility.allowed) {
      await db.exec('ROLLBACK');
      return res.status(403).json({
        success: false,
        code: eligibility.reason || 'QR_LIMIT_REACHED',
        error: eligibility.message || 'Upgrade your subscription to duplicate this QR code.',
        data: eligibility,
      });
    }

    source = await db.prepare('SELECT * FROM qr_codes WHERE id = ? AND business_id = ? AND is_archived = 0').get(req.params.id, business.id);
    if (!source) {
      await db.exec('ROLLBACK');
      return res.status(404).json({ error: 'QR code not found.' });
    }

    newId = randomUUID();
    newTitle = `${source.title} (Copy)`;
    slug = `${newTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'qr'}-${randomUUID().slice(0, 8)}`;

    const content = await db.prepare('SELECT * FROM qr_contents WHERE qr_id = ?').get(source.id);
    const design = await db.prepare('SELECT * FROM qr_designs WHERE qr_id = ?').get(source.id);
    const storedLinks = await db.prepare('SELECT * FROM qr_links WHERE qr_code_id = ? ORDER BY sort_order ASC').all(source.id);
    const files = await db.prepare('SELECT * FROM qr_files WHERE qr_code_id = ? ORDER BY sort_order ASC').all(source.id);
    let sourceContentJson = {};
    try {
      const parsed = JSON.parse(content?.content_json || '{}');
      sourceContentJson = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch { sourceContentJson = {}; }
    const links = storedLinks.length
      ? storedLinks
      : (Array.isArray(sourceContentJson.links) ? sourceContentJson.links.map((item, index) => {
          const link = item || {};
          return {
          title: link.title,
          link_type: link.type || link.link_type || 'website',
          destination_url: link.url || link.destination_url || '',
          sort_order: Number(link.sort_order || index + 1),
          is_active: link.is_active === false ? 0 : 1,
        };}) : []);

    await db
      .prepare('INSERT INTO qr_codes (id, business_id, title, slug, status, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(newId, business.id, newTitle, slug, 'active', nowIso);

    await db
      .prepare(`
        INSERT INTO qr_contents
          (qr_id, content_type, destination, description, is_dynamic, content_version, content_json, expires_at, fallback_mode, updated_at)
        VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?)
      `)
      .run(
        newId,
        content?.content_type || 'offer',
        content?.destination || '',
        content?.description || '',
        content?.is_dynamic ?? 1,
        content?.content_json || '{}',
        content?.expires_at || '',
        content?.fallback_mode || 'business_page',
        nowIso
      );

    const duplicatedLinks = [];
    for (const link of links) {
      const newLinkId = randomUUID();
      await db.prepare(`
        INSERT INTO qr_links (id, qr_code_id, title, link_type, destination_url, sort_order, is_active, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(newLinkId, newId, link.title, link.link_type, link.destination_url, link.sort_order, link.is_active, nowIso, nowIso);
      duplicatedLinks.push({
        id: newLinkId,
        title: link.title,
        type: link.link_type,
        url: link.destination_url,
        sort_order: link.sort_order,
        is_active: Boolean(link.is_active),
      });
    }

    if (content && ['multiple_links', 'social'].includes(content.content_type)) {
      const contentJson = sourceContentJson;
      if (duplicatedLinks.length || Array.isArray(contentJson.links)) {
        contentJson.links = duplicatedLinks;
        await db.prepare('UPDATE qr_contents SET content_json = ? WHERE qr_id = ?')
          .run(JSON.stringify(contentJson), newId);
      }
    }

    for (const file of files) {
      await db.prepare(`
        INSERT INTO qr_files (id, qr_code_id, upload_id, title, file_url, mime_type, size_bytes, sort_order, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(randomUUID(), newId, file.upload_id, file.title, file.file_url, file.mime_type, file.size_bytes, file.sort_order, nowIso, nowIso);
    }

    await recordQrActivity(db, newId, req.userId, 'qr_duplicated', { copied_from: source.id }, nowIso);
    await recordQrActivity(db, source.id, req.userId, 'qr_duplicated', { created_qr_id: newId }, nowIso);

    if (design) {
      await db
        .prepare('INSERT INTO qr_designs (qr_id, foreground_color, background_color, logo_url, frame_text, size, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .run(
          newId,
          design.foreground_color || '#111827',
          design.background_color || '#FFFFFF',
          design.logo_url || '',
          design.frame_text || 'Scan For Offers',
          design.size || 1024,
          nowIso
        );
    }

    await db.exec('COMMIT');
  } catch (err) {
    await db.exec('ROLLBACK').catch(() => {});
    throw err;
  }

  return res.status(201).json({
    success: true,
    message: 'QR duplicated successfully.',
    qr: { id: newId, title: newTitle, slug },
  });
};

export const restoreHistoryVersion = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const qr = await db.prepare('SELECT id, slug FROM qr_codes WHERE id = ? AND business_id = ?').get(req.params.id, business.id);
  if (!qr) return res.status(404).json({ error: 'QR code not found.' });

  const historyRow = await db
    .prepare('SELECT * FROM qr_content_history WHERE id = ? AND qr_id = ?')
    .get(req.params.version, qr.id);
  if (!historyRow) return res.status(404).json({ error: 'History version not found.' });

  const nowIso = new Date().toISOString();

  await db.exec('BEGIN IMMEDIATE');
  try {
    const current = await db
      .prepare('SELECT content_type, destination, description FROM qr_contents WHERE qr_id = ?')
      .get(qr.id);

    if (current) {
      await db
        .prepare('INSERT INTO qr_content_history (id, qr_id, content_type, destination, description, created_at) VALUES (?, ?, ?, ?, ?, ?)')
        .run(randomUUID(), qr.id, current.content_type, current.destination, current.description, nowIso);
    }

    await db
      .prepare('UPDATE qr_contents SET content_type = ?, destination = ?, description = ?, updated_at = ? WHERE qr_id = ?')
      .run(historyRow.content_type, historyRow.destination, historyRow.description, nowIso, qr.id);

    await db.exec('COMMIT');
  } catch (err) {
    await db.exec('ROLLBACK');
    throw err;
  }

  return res.json({
    success: true,
    message: 'Previous content restored without changing permanent QR.',
    data: {
      qr_id: qr.id,
      slug: qr.slug,
      content_type: historyRow.content_type,
      qr_changed: false,
    },
  });
};

export const getQrAnalytics = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const qr = await db.prepare('SELECT id, title, slug FROM qr_codes WHERE id = ? AND business_id = ?').get(req.params.id, business.id);
  if (!qr) return res.status(404).json({ error: 'QR code not found.' });

  const totalRow = await db.prepare('SELECT COUNT(*) AS total FROM scan_events WHERE qr_code_id = ?').get(qr.id);
  const todayPrefix = new Date().toISOString().slice(0, 10);
  const todayRow = await db
    .prepare('SELECT COUNT(*) AS total FROM scan_events WHERE qr_code_id = ? AND scanned_at LIKE ?')
    .get(qr.id, `${todayPrefix}%`);
  const historyRow = await db.prepare('SELECT COUNT(*) AS total FROM qr_content_history WHERE qr_id = ?').get(qr.id);
  const linksRow = await db
    .prepare('SELECT COUNT(*) AS total FROM qr_link_clicks c JOIN qr_links l ON l.id = c.qr_link_id WHERE l.qr_code_id = ?')
    .get(qr.id);

  const totalScans = Number(totalRow?.total || 0);
  const todayScans = Number(todayRow?.total || 0);
  const contentUpdates = Number(historyRow?.total || 0);
  const linkClicks = Number(linksRow?.total || 0);

  const requestedDays = Number(req.query?.days);
  const periodDays = [7, 30, 90].includes(requestedDays) ? requestedDays : 7;
  const startDate = new Date(Date.now() - (periodDays - 1) * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  const startIso = `${startDate}T00:00:00.000Z`;
  const nowIso = new Date().toISOString();

  const periodEvents = await db.prepare(`
    SELECT scanned_at
    FROM scan_events
    WHERE qr_code_id = ? AND scanned_at >= ? AND scanned_at <= ?
  `).all(qr.id, startIso, nowIso);

  const dailyByDate = new Map();
  const scansByHour = new Map();
  for (const ev of periodEvents) {
    const ts = String(ev.scanned_at || '');
    const isoDay = ts.slice(0, 10);
    if (isoDay) dailyByDate.set(isoDay, (dailyByDate.get(isoDay) || 0) + 1);
    if (isoDay === todayPrefix) {
      const hr = new Date(ts).getUTCHours();
      if (!Number.isNaN(hr)) scansByHour.set(hr, (scansByHour.get(hr) || 0) + 1);
    }
  }

  const dailyScans = [];
  for (let offset = periodDays - 1; offset >= 0; offset -= 1) {
    const dayDate = new Date(Date.now() - offset * 24 * 60 * 60 * 1000);
    const isoDay = dayDate.toISOString().slice(0, 10);
    const day = periodDays === 7
      ? dayDate.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' })
      : dayDate.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric', timeZone: 'UTC' });
    dailyScans.push({ date: isoDay, day, scans: dailyByDate.get(isoDay) || 0 });
  }

  const hourlyScans = Array.from({ length: 24 }, (_value, hour) => ({
    hour,
    label: hour === 0 ? '12a' : hour < 12 ? `${hour}a` : hour === 12 ? '12p' : `${hour - 12}p`,
    scans: scansByHour.get(hour) || 0,
  }));

  const deviceRows = await db.prepare(`
    SELECT COALESCE(device_type, 'Unknown') AS label, COUNT(*) AS count
    FROM scan_events
    WHERE qr_code_id = ? AND scanned_at >= ? AND scanned_at <= ?
    GROUP BY COALESCE(device_type, 'Unknown')
    ORDER BY count DESC
  `).all(qr.id, startIso, nowIso);
  const browserRows = await db.prepare(`
    SELECT COALESCE(browser_type, 'Unknown') AS label, COUNT(*) AS count
    FROM scan_events
    WHERE qr_code_id = ? AND scanned_at >= ? AND scanned_at <= ?
    GROUP BY COALESCE(browser_type, 'Unknown')
    ORDER BY count DESC
  `).all(qr.id, startIso, nowIso);

  return res.json({
    success: true,
    qr,
    statistics: {
      total_scans: totalScans,
      today_scans: todayScans,
      unique_visitors_estimate: null,
      link_clicks: linkClicks,
      content_updates: contentUpdates,
    },
    periodDays,
    dailyScans,
    hourlyScans,
    deviceBreakdown: deviceRows.map((row) => ({ label: row.label, count: Number(row.count || 0) })),
    browserBreakdown: browserRows.map((row) => ({ label: row.label, count: Number(row.count || 0) })),
  });
};
