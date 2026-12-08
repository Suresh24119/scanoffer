import { randomUUID } from 'node:crypto';
import { getPlanById } from '../../config/plans.js';
import { checkQrEligibility } from '../../service/subscription/index.js';
import { cleanString } from '../../utils/helpers.js';
import { recordQrContentMutation } from './qrContentService.js';

export const LINK_TYPES = [
  { id: 'website', name: 'Website', icon: 'globe', placeholder: 'https://yourstore.com' },
  { id: 'instagram', name: 'Instagram', icon: 'camera', placeholder: 'https://instagram.com/yourhandle' },
  { id: 'facebook', name: 'Facebook', icon: 'people', placeholder: 'https://facebook.com/yourpage' },
  { id: 'youtube', name: 'YouTube', icon: 'play', placeholder: 'https://youtube.com/@yourchannel' },
  { id: 'whatsapp', name: 'WhatsApp', icon: 'chat', placeholder: 'https://wa.me/919876543210' },
  { id: 'location', name: 'Google Maps', icon: 'place', placeholder: 'https://maps.google.com/?q=...' },
  { id: 'pdf', name: 'PDF', icon: 'description', placeholder: 'https://yourstore.com/catalog.pdf' },
  { id: 'products', name: 'Products', icon: 'shopping_bag', placeholder: 'https://yourstore.com/products' },
  { id: 'offers', name: 'Offers', icon: 'sell', placeholder: 'https://yourstore.com/offers' },
  { id: 'app_store', name: 'App Store', icon: 'get_app', placeholder: 'https://play.google.com/store/apps/...' },
  { id: 'feedback', name: 'Feedback', icon: 'star', placeholder: 'https://g.page/r/.../review' },
  { id: 'custom', name: 'Custom Link', icon: 'link', placeholder: 'https://...' },
];

const SAFE_PROTOCOLS = ['https:', 'http:', 'tel:', 'mailto:'];

function isSafeDestinationUrl(raw) {
  const trimmed = (raw || '').trim();
  if (!trimmed) return false;
  if (/^\+?\d{8,15}$/.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed.startsWith('www.') ? `https://${trimmed}` : trimmed);
    if (!SAFE_PROTOCOLS.includes(parsed.protocol)) return false;
    if (['http:', 'https:'].includes(parsed.protocol)) {
      return Boolean(parsed.hostname) && !parsed.username && !parsed.password;
    }
    if (parsed.protocol === 'tel:') return /^tel:\+?[0-9(). -]{7,24}$/i.test(trimmed);
    if (parsed.protocol === 'mailto:') return /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(trimmed);
    return false;
  } catch {
    return false;
  }
}

function isSafeHttpUrl(raw) {
  try {
    const parsed = new URL((raw || '').trim());
    return ['https:', 'http:'].includes(parsed.protocol) && Boolean(parsed.hostname) && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

export const getLinkTypes = async (_req, res) => {
  return res.json({ success: true, linkTypes: LINK_TYPES });
};

export const listQrLinks = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const qr = await db
    .prepare(`
      SELECT q.id, q.title, q.slug, q.status,
             COALESCE(c.content_type, 'multiple_links') AS contentType,
             COALESCE(c.content_version, 1) AS contentVersion,
             COALESCE(c.destination, '') AS destination,
             COALESCE(c.description, '') AS description,
             COALESCE(d.logo_url, '') AS logoUrl,
             COALESCE(d.background_color, '#111827') AS backgroundColor,
             COALESCE(d.foreground_color, '#BEF264') AS buttonColor
      FROM qr_codes q
      LEFT JOIN qr_contents c ON c.qr_id = q.id
      LEFT JOIN qr_designs d ON d.qr_id = q.id
      WHERE q.id = ? AND q.business_id = ?
    `)
    .get(req.params.id, business.id);
  if (!qr) return res.status(404).json({ error: 'QR code not found.' });

  const rows = await db
    .prepare(`
      SELECT id, qr_code_id AS qrCodeId, title, link_type AS type, destination_url AS url,
             sort_order AS sortOrder, is_active AS isActive, created_at AS createdAt, updated_at AS updatedAt,
             (SELECT COUNT(*) FROM qr_link_clicks c WHERE c.qr_link_id = qr_links.id) AS clicks
      FROM qr_links
      WHERE qr_code_id = ?
      ORDER BY sort_order ASC, created_at ASC
    `)
    .all(qr.id);

  const eligibility = await checkQrEligibility(db, req.userId);
  const plan = getPlanById(eligibility.plan_id);

  return res.json({
    success: true,
    qr,
    links: rows.map((r) => ({ ...r, isActive: Boolean(r.isActive), clicks: Number(r.clicks || 0) })),
    linkLimit: plan.linkLimit || 5,
  });
};

export const addQrLink = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const qr = await db.prepare('SELECT id FROM qr_codes WHERE id = ? AND business_id = ?').get(req.params.id, business.id);
  if (!qr) return res.status(404).json({ error: 'QR code not found.' });

  const title = cleanString(req.body?.title, 150);
  const linkType = cleanString(req.body?.type || req.body?.link_type, 50) || 'website';
  const url = cleanString(req.body?.url || req.body?.destination_url, 500);
  const isActive = req.body?.is_active === false || req.body?.isActive === false ? 0 : 1;

  if (!title) return res.status(400).json({ error: 'Link title is required.' });
  if (!isSafeDestinationUrl(url)) {
    return res.status(400).json({ error: 'Please enter a valid http/https/tel/mailto destination URL.' });
  }

  const eligibility = await checkQrEligibility(db, req.userId);
  const plan = getPlanById(eligibility.plan_id);
  const maxLinks = plan.linkLimit || 5;

  const countRow = await db.prepare('SELECT COUNT(*) AS total FROM qr_links WHERE qr_code_id = ?').get(qr.id);
  const currentTotal = countRow?.total || 0;
  if (currentTotal >= maxLinks) {
    return res.status(403).json({
      success: false,
      code: 'LINK_LIMIT_REACHED',
      error: `Your ${plan.name} plan allows up to ${maxLinks} links per QR code. Upgrade to add more.`,
      data: { ...eligibility, link_limit: maxLinks, links_used: currentTotal },
    });
  }

  const linkId = randomUUID();
  const nowIso = new Date().toISOString();

  await recordQrContentMutation(db, qr.id, () => db
    .prepare(`
      INSERT INTO qr_links (id, qr_code_id, title, link_type, destination_url, sort_order, is_active, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(linkId, qr.id, title, linkType, url, currentTotal + 1, isActive, nowIso, nowIso));

  return res.status(201).json({
    success: true,
    message: 'Link added successfully',
    data: {
      id: linkId,
      qrCodeId: qr.id,
      title,
      type: linkType,
      url,
      sortOrder: currentTotal + 1,
      isActive: Boolean(isActive),
      clicks: 0,
      total_links: currentTotal + 1,
      qr_changed: false,
    },
  });
};

export const updateQrLink = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const qr = await db.prepare('SELECT id FROM qr_codes WHERE id = ? AND business_id = ?').get(req.params.id, business.id);
  if (!qr) return res.status(404).json({ error: 'QR code not found.' });

  const existing = await db.prepare('SELECT * FROM qr_links WHERE id = ? AND qr_code_id = ?').get(req.params.linkId, qr.id);
  if (!existing) return res.status(404).json({ error: 'Link not found.' });

  const title = cleanString(req.body?.title, 150) || existing.title;
  const linkType = cleanString(req.body?.type || req.body?.link_type, 50) || existing.link_type;
  const url = cleanString(req.body?.url || req.body?.destination_url, 500) || existing.destination_url;
  const isActive =
    req.body?.isActive !== undefined
      ? req.body.isActive ? 1 : 0
      : req.body?.is_active !== undefined
        ? req.body.is_active ? 1 : 0
        : existing.is_active;

  if (!isSafeDestinationUrl(url)) {
    return res.status(400).json({ error: 'Please enter a valid http/https/tel/mailto destination URL.' });
  }

  const nowIso = new Date().toISOString();
  await recordQrContentMutation(db, qr.id, () => db
    .prepare('UPDATE qr_links SET title = ?, link_type = ?, destination_url = ?, is_active = ?, updated_at = ? WHERE id = ? AND qr_code_id = ?')
    .run(title, linkType, url, isActive, nowIso, existing.id, qr.id));

  return res.json({ success: true, message: 'Link updated successfully.' });
};

export const toggleQrLinkStatus = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const qr = await db.prepare('SELECT id FROM qr_codes WHERE id = ? AND business_id = ?').get(req.params.id, business.id);
  if (!qr) return res.status(404).json({ error: 'QR code not found.' });

  const isActive = req.body?.is_active === false || req.body?.isActive === false ? 0 : 1;
  const existing = await db.prepare('SELECT id FROM qr_links WHERE id = ? AND qr_code_id = ?').get(req.params.linkId, qr.id);
  if (!existing) return res.status(404).json({ error: 'Link not found.' });
  await recordQrContentMutation(db, qr.id, () => db
    .prepare('UPDATE qr_links SET is_active = ?, updated_at = ? WHERE id = ? AND qr_code_id = ?')
    .run(isActive, new Date().toISOString(), req.params.linkId, qr.id));

  return res.json({ success: true, isActive: Boolean(isActive) });
};

export const reorderQrLinks = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const qr = await db.prepare('SELECT id FROM qr_codes WHERE id = ? AND business_id = ?').get(req.params.id, business.id);
  if (!qr) return res.status(404).json({ error: 'QR code not found.' });

  const items = Array.isArray(req.body?.links) ? req.body.links : [];
  const nowIso = new Date().toISOString();

  await recordQrContentMutation(db, qr.id, async () => {
    for (const item of items) {
      if (item?.id) {
        await db
          .prepare('UPDATE qr_links SET sort_order = ?, updated_at = ? WHERE id = ? AND qr_code_id = ?')
          .run(Number(item.sort_order ?? item.sortOrder ?? 0), nowIso, item.id, qr.id);
      }
    }
  });

  return res.json({ success: true, message: 'Links reordered successfully.' });
};

export const deleteQrLink = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const qr = await db.prepare('SELECT id FROM qr_codes WHERE id = ? AND business_id = ?').get(req.params.id, business.id);
  if (!qr) return res.status(404).json({ error: 'QR code not found.' });

  const existing = await db.prepare('SELECT id FROM qr_links WHERE id = ? AND qr_code_id = ?').get(req.params.linkId, qr.id);
  if (!existing) return res.status(404).json({ error: 'Link not found.' });
  await recordQrContentMutation(db, qr.id, () => db
    .prepare('DELETE FROM qr_links WHERE id = ? AND qr_code_id = ?')
    .run(req.params.linkId, qr.id));

  return res.json({ success: true, message: 'Link removed.' });
};

export const updateQrLandingTheme = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const qr = await db.prepare('SELECT id FROM qr_codes WHERE id = ? AND business_id = ?').get(req.params.id, business.id);
  if (!qr) return res.status(404).json({ error: 'QR code not found.' });

  const body = req.body || {};
  const pageTitle = cleanString(body.pageTitle || body.page_title, 150);
  const description = cleanString(body.description, 400);
  const logoUrl = cleanString(body.logoUrl || body.logo_url, 500);
  const bgColor = cleanString(body.backgroundColor || body.background_color, 20) || '#111827';
  const btnColor = cleanString(body.buttonColor || body.button_color, 20) || '#BEF264';
  if (!/^#[0-9a-fA-F]{6}$/.test(bgColor) || !/^#[0-9a-fA-F]{6}$/.test(btnColor)) {
    return res.status(400).json({ success: false, code: 'INVALID_DESIGN_COLOR', error: 'Theme colors must use #RRGGBB format.' });
  }
  if (logoUrl && !isSafeHttpUrl(logoUrl)) {
    return res.status(400).json({ success: false, code: 'INVALID_LOGO_URL', error: 'Logo links must use a valid http or https URL.' });
  }
  const nowIso = new Date().toISOString();

  await recordQrContentMutation(db, qr.id, async () => {
    if (pageTitle) {
      await db.prepare('UPDATE qr_codes SET title = ? WHERE id = ?').run(pageTitle, qr.id);
    }
    if (description !== undefined) {
      await db.prepare('UPDATE qr_contents SET description = ?, updated_at = ? WHERE qr_id = ?').run(description, nowIso, qr.id);
    }
    await db
      .prepare('UPDATE qr_designs SET background_color = ?, foreground_color = ?, logo_url = ?, updated_at = ? WHERE qr_id = ?')
      .run(bgColor, btnColor, logoUrl || '', nowIso, qr.id);
  });

  return res.json({ success: true, message: 'Landing page theme updated.' });
};

export const getQrLinkAnalytics = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const qr = await db.prepare('SELECT id, title FROM qr_codes WHERE id = ? AND business_id = ?').get(req.params.id, business.id);
  if (!qr) return res.status(404).json({ error: 'QR code not found.' });

  const requestedDays = Number(req.query?.days);
  const periodDays = [7, 30, 90].includes(requestedDays) ? requestedDays : 7;
  const startDate = new Date(Date.now() - (periodDays - 1) * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  const startIso = `${startDate}T00:00:00.000Z`;
  const nowIso = new Date().toISOString();

  const links = await db
    .prepare(`
      SELECT l.id, l.title, l.link_type AS type, l.destination_url AS url,
             COUNT(c.id) AS clicks
      FROM qr_links l
      LEFT JOIN qr_link_clicks c
        ON c.qr_link_id = l.id AND c.clicked_at >= ? AND c.clicked_at <= ?
      WHERE l.qr_code_id = ?
      GROUP BY l.id
      ORDER BY clicks DESC, l.sort_order ASC
    `)
    .all(startIso, nowIso, qr.id);

  const totalClicks = links.reduce((sum, l) => sum + Number(l.clicks || 0), 0);

  return res.json({
    success: true,
    qr,
    periodDays,
    totalClicks,
    links: links.map((l) => {
      const clicks = Number(l.clicks || 0);
      return {
        ...l,
        clicks,
        percentage: totalClicks > 0 ? Math.round((clicks / totalClicks) * 100) : 0,
      };
    }),
  });
};
