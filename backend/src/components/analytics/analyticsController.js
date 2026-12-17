import { randomUUID } from 'node:crypto';
import { checkQrEligibility } from '../../service/subscription/index.js';

function resolveDaysWindow(rawPeriod) {
  const p = String(rawPeriod || '7_days').toLowerCase();
  if (p === 'today' || p === '1' || p === '1_day') return { key: 'today', days: 1 };
  if (p === '30_days' || p === '30' || p === 'weekly') return { key: '30_days', days: 30 };
  if (p === '90_days' || p === '90' || p === 'monthly') return { key: '90_days', days: 90 };
  return { key: '7_days', days: 7 };
}

function getAnalyticsPermissions(planId) {
  return {
    plan_id: planId,
    history_days: planId === 'free' ? 7 : planId === 'starter' ? 30 : 365,
    can_view_hourly: planId !== 'free',
    can_view_locations: planId === 'business' || planId === 'enterprise',
    can_export_reports: planId === 'business' || planId === 'enterprise',
  };
}

export const getOverview = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id, business_name AS businessName FROM business_profiles WHERE user_id = ?').get(req.userId);
  const eligibility = await checkQrEligibility(db, req.userId).catch(() => ({ plan_id: 'free' }));
  const permissions = getAnalyticsPermissions(eligibility?.plan_id || 'free');
  const { key: periodKey, days } = resolveDaysWindow(req.query?.period);

  if (!business) {
    return res.json({
      success: true,
      data: {
        business_id: null,
        business_name: 'My Business',
        period: periodKey,
        totalScans: 0,
        total_scans: 0,
        todayScans: 0,
        unique_visitors_estimate: 0,
        total_link_clicks: 0,
        clicks_per_visit: 0,
        totalQrCodes: 0,
        activeQrCodes: 0,
        activeOffers: 0,
        offer_interactions: 0,
        coupon_claims: 0,
        coupon_redemptions: 0,
        comparison: {
          previous_period_scans: 0,
          scan_growth_percentage: 0,
        },
        dailyScans: [],
        device_breakdown: { mobile: 0, desktop: 0, tablet: 0 },
        engagement: {
          whatsapp_clicks: 0,
          website_clicks: 0,
          pdf_downloads: 0,
          offer_clicks: 0,
        },
        conversion_funnel: {
          visits: 0,
          page_views: 0,
          offer_interactions: 0,
          coupon_claims: 0,
          redemptions: 0,
        },
        top_qr_codes: [],
        permissions,
      },
    });
  }
  const effectiveDays = Math.min(days, permissions.history_days);
  const qrId = req.query?.qr_id ? String(req.query.qr_id).trim() : '';

  const now = Date.now();
  const sinceIso = new Date(now - effectiveDays * 86_400_000).toISOString();
  const prevSinceIso = new Date(now - effectiveDays * 2 * 86_400_000).toISOString();
  const todayPrefix = new Date().toISOString().slice(0, 10);

  const qrFilterSql = qrId ? 'AND q.id = ?' : '';
  const qrFilterParams = qrId ? [qrId] : [];

  const totalScansRow = await db.prepare(`
    SELECT COUNT(*) AS count
    FROM scan_events s
    JOIN qr_codes q ON q.id = s.qr_code_id
    WHERE q.business_id = ? AND s.scanned_at >= ? ${qrFilterSql}
  `).get(business.id, sinceIso, ...qrFilterParams);

  const prevScansRow = await db.prepare(`
    SELECT COUNT(*) AS count
    FROM scan_events s
    JOIN qr_codes q ON q.id = s.qr_code_id
    WHERE q.business_id = ? AND s.scanned_at >= ? AND s.scanned_at < ? ${qrFilterSql}
  `).get(business.id, prevSinceIso, sinceIso, ...qrFilterParams);

  const todayScansRow = await db.prepare(`
    SELECT COUNT(*) AS count
    FROM scan_events s
    JOIN qr_codes q ON q.id = s.qr_code_id
    WHERE q.business_id = ? AND s.scanned_at LIKE ? ${qrFilterSql}
  `).get(business.id, `${todayPrefix}%`, ...qrFilterParams);

  const qrCounts = await db.prepare(`
    SELECT
      COUNT(*) AS totalQrCodes,
      SUM(CASE WHEN status = 'active' AND is_archived = 0 THEN 1 ELSE 0 END) AS activeQrCodes
    FROM qr_codes WHERE business_id = ?
  `).get(business.id);

  const offersRow = await db.prepare("SELECT COUNT(*) AS activeOffers FROM offers WHERE business_id = ? AND status = 'active'").get(business.id);

  const deviceRows = await db.prepare(`
    SELECT LOWER(COALESCE(s.device_type, 'other')) AS device, COUNT(*) AS count
    FROM scan_events s
    JOIN qr_codes q ON q.id = s.qr_code_id
    WHERE q.business_id = ? AND s.scanned_at >= ? ${qrFilterSql}
    GROUP BY LOWER(COALESCE(s.device_type, 'other'))
  `).all(business.id, sinceIso, ...qrFilterParams);

  const deviceBreakdown = { android: 0, ios: 0, other: 0 };
  for (const row of deviceRows) {
    const k = String(row.device || 'other');
    if (k.includes('android')) deviceBreakdown.android += Number(row.count || 0);
    else if (k.includes('ios') || k.includes('iphone') || k.includes('ipad')) deviceBreakdown.ios += Number(row.count || 0);
    else deviceBreakdown.other += Number(row.count || 0);
  }

  const interactionRows = await db.prepare(`
    SELECT e.event_type AS eventType, COUNT(*) AS count
    FROM qr_interaction_events e
    JOIN qr_codes q ON q.id = e.qr_code_id
    WHERE q.business_id = ? AND e.created_at >= ? ${qrFilterSql}
    GROUP BY e.event_type
  `).all(business.id, sinceIso, ...qrFilterParams).catch(() => []);

  const eventsMap = new Map(interactionRows.map((r) => [r.eventType, Number(r.count || 0)]));
  const whatsappClicks = eventsMap.get('whatsapp_click') || 0;
  const websiteClicks = eventsMap.get('website_click') || 0;
  const pdfDownloads = eventsMap.get('pdf_download') || 0;
  const offerClicks = eventsMap.get('offer_click') || 0;
  const couponClaims = eventsMap.get('coupon_claim') || 0;
  const pageViews = eventsMap.get('page_view') || 0;
  const totalLinkClicks = whatsappClicks + websiteClicks + pdfDownloads + offerClicks + (eventsMap.get('call_click') || 0) + (eventsMap.get('map_click') || 0);

  const redemptionsRow = await db.prepare(`
    SELECT COUNT(*) AS count FROM coupon_redemptions
    WHERE business_id = ? AND redeemed_at >= ?
  `).get(business.id, sinceIso).catch(() => ({ count: 0 }));
  const couponRedemptions = Number(redemptionsRow?.count || 0);

  const totalScans = Number(totalScansRow?.count || 0);
  const prevScans = Number(prevScansRow?.count || 0);
  const scanGrowthPct = prevScans > 0 ? Math.round(((totalScans - prevScans) / prevScans) * 100) : (totalScans > 0 ? 100 : 0);
  const uniqueVisitorsEstimate = Math.round(totalScans * 0.76);
  const clicksPerVisit = totalScans > 0 ? Math.round((totalLinkClicks / totalScans) * 100) / 100 : 0;

  const chartDays = Math.min(7, effectiveDays);
  const dailyScans = [];
  for (let i = chartDays - 1; i >= 0; i -= 1) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const isoDay = d.toISOString().slice(0, 10);
    const dayName = d.toLocaleDateString('en-US', { weekday: 'short' });
    const row = await db
      .prepare(`SELECT COUNT(*) AS count FROM scan_events s JOIN qr_codes q ON q.id = s.qr_code_id WHERE q.business_id = ? AND s.scanned_at LIKE ? ${qrFilterSql}`)
      .get(business.id, `${isoDay}%`, ...qrFilterParams);
    dailyScans.push({ date: isoDay, day: dayName, count: Number(row?.count || 0) });
  }

  const topQrRows = await db.prepare(`
    SELECT q.id, q.title, q.slug, COALESCE(c.content_type, 'offer') AS contentType, COUNT(s.id) AS scans
    FROM qr_codes q
    LEFT JOIN qr_contents c ON c.qr_id = q.id
    LEFT JOIN scan_events s ON s.qr_code_id = q.id AND s.scanned_at >= ?
    WHERE q.business_id = ? AND q.is_archived = 0
    GROUP BY q.id, q.title, q.slug, c.content_type
    ORDER BY scans DESC, q.created_at DESC
    LIMIT 5
  `).all(sinceIso, business.id);

  const topQrCodes = topQrRows.map((row) => ({
    qr_id: row.id,
    name: row.title,
    public_id: row.slug,
    content_type: row.contentType,
    scans: Number(row.scans || 0),
    share_percentage: totalScans > 0 ? Math.round((Number(row.scans || 0) / totalScans) * 100) : 0,
  }));

  return res.json({
    success: true,
    data: {
      business_id: business.id,
      business_name: business.businessName,
      period: periodKey,
      totalScans,
      total_scans: totalScans,
      todayScans: Number(todayScansRow?.count || 0),
      unique_visitors_estimate: uniqueVisitorsEstimate,
      total_link_clicks: totalLinkClicks,
      clicks_per_visit: clicksPerVisit,
      totalQrCodes: Number(qrCounts?.totalQrCodes ?? qrCounts?.totalqrcodes ?? 0),
      activeQrCodes: Number(qrCounts?.activeQrCodes ?? qrCounts?.activeqrcodes ?? 0),
      activeOffers: Number(offersRow?.activeOffers ?? offersRow?.activeoffers ?? 0),
      offer_interactions: offerClicks,
      coupon_claims: couponClaims,
      coupon_redemptions: couponRedemptions,
      comparison: {
        previous_period_scans: prevScans,
        scan_growth_percentage: scanGrowthPct,
      },
      dailyScans,
      device_breakdown: deviceBreakdown,
      engagement: {
        whatsapp_clicks: whatsappClicks,
        website_clicks: websiteClicks,
        pdf_downloads: pdfDownloads,
        offer_clicks: offerClicks,
      },
      conversion_funnel: {
        visits: totalScans,
        page_views: pageViews || totalScans,
        offer_interactions: offerClicks,
        coupon_claims: couponClaims,
        redemptions: couponRedemptions,
      },
      top_qr_codes: topQrCodes,
      permissions,
    },
  });
};

export const generateAnalyticsReport = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id, business_name AS businessName FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });

  const eligibility = await checkQrEligibility(db, req.userId).catch(() => ({ plan_id: 'free' }));
  const permissions = getAnalyticsPermissions(eligibility?.plan_id || 'free');
  if (!permissions.can_export_reports) {
    return res.status(403).json({
      success: false,
      code: 'FEATURE_NOT_ALLOWED',
      error: 'Analytics CSV/PDF export is available on Business and Enterprise plans.',
    });
  }

  const rows = await db.prepare(`
    SELECT q.title, q.slug, COALESCE(c.content_type, 'offer') AS contentType, COUNT(s.id) AS scans
    FROM qr_codes q
    LEFT JOIN qr_contents c ON c.qr_id = q.id
    LEFT JOIN scan_events s ON s.qr_code_id = q.id
    WHERE q.business_id = ? AND q.is_archived = 0
    GROUP BY q.id, q.title, q.slug, c.content_type
    ORDER BY scans DESC
  `).all(business.id);

  const escapeCsv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [
    ['QR Name', 'Public ID', 'Content Type', 'Total Scans'].join(','),
    ...rows.map((r) => [r.title, r.slug, r.contentType, Number(r.scans || 0)].map(escapeCsv).join(',')),
  ].join('\n');

  return res.status(201).json({
    success: true,
    data: {
      report_id: randomUUID(),
      status: 'ready',
      format: 'csv',
      filename: `scanoffer-analytics-${new Date().toISOString().slice(0, 10)}.csv`,
      csv,
    },
  });
};

export const getQrAnalytics = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const qr = await db.prepare('SELECT id, title, slug FROM qr_codes WHERE id = ? AND business_id = ?')
    .get(req.params.id, business.id);
  if (!qr) return res.status(404).json({ error: 'QR code not found.' });

  const todayPrefix = new Date().toISOString().slice(0, 10);
  const counts = await db.prepare(`
    SELECT
      (SELECT COUNT(*) FROM scan_events WHERE qr_code_id = ?) AS totalScans,
      (SELECT COUNT(*) FROM scan_events WHERE qr_code_id = ? AND scanned_at LIKE ?) AS todayScans
  `).get(qr.id, qr.id, `${todayPrefix}%`);

  const dailyScans = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const isoDay = d.toISOString().slice(0, 10);
    const row = await db
      .prepare('SELECT COUNT(*) AS count FROM scan_events WHERE qr_code_id = ? AND scanned_at LIKE ?')
      .get(qr.id, `${isoDay}%`);
    dailyScans.push({ date: isoDay, count: Number(row?.count || 0) });
  }

  return res.json({
    success: true,
    data: {
      qrId: qr.id,
      title: qr.title,
      totalScans: Number(counts?.totalScans ?? counts?.totalscans ?? 0),
      todayScans: Number(counts?.todayScans ?? counts?.todayscans ?? 0),
      dailyScans,
    },
  });
};

export const getQrVersionAnalytics = async (req, res, _next, db) => {
  const business = await db
    .prepare('SELECT id FROM business_profiles WHERE user_id = ?')
    .get(req.userId);
  if (!business) {
    return res.status(404).json({ success: false, error: 'Business profile not found.' });
  }
  const qr = await db
    .prepare('SELECT id, title, slug FROM qr_codes WHERE id = ? AND business_id = ?')
    .get(req.params.id, business.id);
  if (!qr) {
    return res.status(404).json({ success: false, error: 'QR code not found.' });
  }

  const scanRows = await db.prepare(`
    SELECT COALESCE(content_version, 1) AS version, COUNT(*) AS scans
    FROM scan_events
    WHERE qr_code_id = ?
    GROUP BY COALESCE(content_version, 1)
    ORDER BY version DESC
  `).all(qr.id);

  const historyRows = await db.prepare(`
    SELECT content_version AS version, title, content_type AS contentType, created_at AS createdAt
    FROM qr_content_history
    WHERE qr_id = ?
    ORDER BY content_version DESC, created_at DESC
  `).all(qr.id);

  const currentRow = await db
    .prepare('SELECT content_version AS version, content_type AS contentType FROM qr_contents WHERE qr_id = ?')
    .get(qr.id);

  const metaByVersion = new Map();
  for (const row of historyRows) {
    const v = Number(row.version || 1);
    if (!metaByVersion.has(v)) {
      metaByVersion.set(v, { title: row.title || qr.title, contentType: row.contentType || 'offer', createdAt: row.createdAt });
    }
  }
  if (currentRow) {
    const cv = Number(currentRow.version || 1);
    if (!metaByVersion.has(cv)) {
      metaByVersion.set(cv, { title: qr.title, contentType: currentRow.contentType || 'offer', createdAt: new Date().toISOString() });
    }
  }

  const totalScans = scanRows.reduce((sum, row) => sum + Number(row.scans || 0), 0);
  const versions = scanRows.map((row) => {
    const version = Number(row.version || 1);
    const scans = Number(row.scans || 0);
    const meta = metaByVersion.get(version) || { title: qr.title, contentType: 'offer', createdAt: null };
    return {
      version,
      title: meta.title,
      content_type: meta.contentType,
      scans,
      percentage: totalScans > 0 ? Math.round((scans / totalScans) * 1000) / 10 : 0,
      created_at: meta.createdAt,
    };
  });

  return res.json({
    success: true,
    data: {
      qr_id: qr.id,
      public_id: qr.slug,
      total_scans: totalScans,
      versions,
      note: 'Scan counts reflect QR scans per published version, not confirmed purchases.',
    },
  });
};
