import { randomUUID } from 'node:crypto';
import { cleanString } from '../../utils/helpers.js';
import { getPublicQrUrl } from '../../utils/publicQrUrl.js';
import { checkQrEligibility } from '../../service/subscription/index.js';
import * as publicProducts from '../products/publicProductsController.js';

const ALLOWED_EVENTS = new Set([
  'qr_visit',
  'page_view',
  'offer_click',
  'website_click',
  'whatsapp_click',
  'call_click',
  'map_click',
  'pdf_view',
  'pdf_download',
  'product_view',
  'coupon_claim',
  'coupon_redeem',
  'feedback_submit',
]);

function parseJson(raw) {
  try {
    const parsed = JSON.parse(raw || '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

async function loadPublicQr(db, publicId) {
  const slug = cleanString(publicId, 120);
  if (!slug) return null;
  return db.prepare(`
    SELECT q.id, q.slug, q.title, q.status, q.is_archived AS isArchived, q.business_id AS businessId,
           COALESCE(c.content_type, 'offer') AS contentType,
           COALESCE(c.destination, '') AS destination,
           COALESCE(c.description, '') AS description,
           COALESCE(c.content_version, 1) AS contentVersion,
           COALESCE(c.content_json, '{}') AS contentJson,
           COALESCE(c.expires_at, '') AS expiresAt,
           COALESCE(c.fallback_mode, 'business_page') AS fallbackMode,
           b.user_id AS ownerUserId,
           b.business_name AS businessName,
           b.category,
           b.location,
           b.phone,
           b.logo_url AS logoUrl,
           b.description AS businessDescription
    FROM qr_codes q
    LEFT JOIN qr_contents c ON c.qr_id = q.id
    JOIN business_profiles b ON b.id = q.business_id
    WHERE q.slug = ?
  `).get(slug);
}

function isExpired(qr) {
  if (!qr?.expiresAt) return false;
  const ms = Date.parse(qr.expiresAt);
  return Number.isFinite(ms) && ms <= Date.now();
}

export const getPublicQrContent = async (req, res, _next, db) => {
  const qr = await loadPublicQr(db, req.params.publicId);
  if (!qr) {
    return res.status(404).json({ success: false, code: 'QR_NOT_FOUND', error: 'Invalid or unavailable QR.' });
  }
  if (qr.isArchived || qr.status !== 'active') {
    return res.json({
      success: true,
      data: {
        public_id: qr.slug,
        status: qr.isArchived ? 'archived' : qr.status,
        content_status: 'inactive',
        content_type: 'inactive',
        title: 'Temporarily Unavailable',
        message: 'This QR code is currently paused or unavailable.',
        business: { name: qr.businessName },
      },
    });
  }

  const content = parseJson(qr.contentJson);
  const expired = isExpired(qr);
  const eligibility = await checkQrEligibility(db, qr.ownerUserId).catch(() => ({ plan_id: 'free' }));
  const planId = eligibility?.plan_id || 'free';
  const showScanOfferBranding = !['business', 'enterprise'].includes(planId);
  const supportedLanguages = planId === 'free' ? ['en'] : ['en', 'hi', 'gu'];

  if (expired && qr.fallbackMode === 'business_page') {
    return res.json({
      success: true,
      data: {
        public_id: qr.slug,
        permanent_url: getPublicQrUrl(qr.slug),
        status: 'active',
        content_status: 'expired',
        content_type: 'business_page',
        content_version: Number(qr.contentVersion || 1),
        title: 'New Offers Coming Soon',
        message: 'Contact our store for latest offers.',
        business: {
          name: qr.businessName,
          logo_url: planId === 'free' ? null : (qr.logoUrl || null),
          description: qr.businessDescription || '',
          phone: qr.phone || null,
          address: qr.location || null,
        },
        theme: {
          background_color: '#F7FEE7',
          primary_color: '#111827',
          accent_color: '#BEF264',
          show_scanoffer_branding: showScanOfferBranding,
        },
        supported_languages: supportedLanguages,
      },
    });
  }

  return res.json({
    success: true,
    data: {
      public_id: qr.slug,
      permanent_url: getPublicQrUrl(qr.slug),
      status: 'active',
      content_status: expired ? 'expired' : 'published',
      content_type: qr.contentType,
      content_version: Number(qr.contentVersion || 1),
      business: {
        name: qr.businessName,
        logo_url: planId === 'free' ? null : (qr.logoUrl || null),
        description: qr.businessDescription || '',
        phone: qr.phone || null,
        whatsapp: content.phone || content.whatsapp || qr.phone || null,
        address: qr.location || null,
        category: qr.category || null,
      },
      content: {
        title: content.title || qr.title,
        description: qr.description || content.description || '',
        destination: qr.destination || content.url || '',
        expires_at: qr.expiresAt || null,
        ...content,
      },
      theme: {
        background_color: '#F7FEE7',
        primary_color: '#111827',
        accent_color: '#BEF264',
        show_scanoffer_branding: showScanOfferBranding,
      },
      supported_languages: supportedLanguages,
    },
  });
};

export const getPublicBusiness = async (req, res, _next, db) => {
  const qr = await loadPublicQr(db, req.params.publicId);
  if (!qr || qr.isArchived) {
    return res.status(404).json({ success: false, code: 'QR_NOT_FOUND', error: 'QR code not found.' });
  }
  return res.json({
    success: true,
    data: {
      public_id: qr.slug,
      name: qr.businessName,
      category: qr.category || null,
      description: qr.businessDescription || '',
      phone: qr.phone || null,
      address: qr.location || null,
      logo_url: qr.logoUrl || null,
    },
  });
};

export const getPublicOffer = async (req, res, _next, db) => {
  const qr = await loadPublicQr(db, req.params.publicId);
  if (!qr || qr.isArchived || qr.status !== 'active') {
    return res.status(404).json({ success: false, code: 'OFFER_UNAVAILABLE', error: 'Offer not available.' });
  }
  const content = parseJson(qr.contentJson);
  return res.json({
    success: true,
    data: {
      public_id: qr.slug,
      content_version: Number(qr.contentVersion || 1),
      title: content.title || qr.title,
      description: qr.description || content.description || '',
      discount_type: content.discount_type || 'percentage',
      discount_value: content.discount_value ?? null,
      minimum_purchase: content.minimum_purchase ?? null,
      terms: content.terms || '',
      expires_at: qr.expiresAt || null,
      expired: isExpired(qr),
    },
  });
};

export const getPublicMenu = async (req, res, _next, db) => {
  const qr = await loadPublicQr(db, req.params.publicId);
  if (!qr || qr.isArchived || qr.status !== 'active') {
    return res.status(404).json({ success: false, code: 'MENU_UNAVAILABLE', error: 'Menu not available.' });
  }
  const content = parseJson(qr.contentJson);
  const items = await db.prepare(`
    SELECT id, category, name, description, price, is_veg AS isVeg, is_available AS isAvailable, image_url AS imageUrl
    FROM menu_items WHERE business_id = ? AND is_available = 1
    ORDER BY category ASC, name ASC
  `).all(qr.businessId).catch(() => []);
  return res.json({
    success: true,
    data: {
      public_id: qr.slug,
      business_name: qr.businessName,
      items: items.length ? items : (Array.isArray(content.items) ? content.items : []),
    },
  });
};

export const getPublicFiles = async (req, res, _next, db) => {
  const qr = await loadPublicQr(db, req.params.publicId);
  if (!qr || qr.isArchived || qr.status !== 'active') {
    return res.status(404).json({ success: false, code: 'FILES_UNAVAILABLE', error: 'Files not available.' });
  }
  const content = parseJson(qr.contentJson);
  const files = await db.prepare(`
    SELECT id, title, file_url AS fileUrl, mime_type AS mimeType, file_size AS fileSize, sort_order AS sortOrder
    FROM qr_files WHERE qr_code_id = ? ORDER BY sort_order ASC, created_at ASC
  `).all(qr.id).catch(() => []);
  return res.json({
    success: true,
    data: {
      public_id: qr.slug,
      files: files.length ? files : (Array.isArray(content.files) ? content.files : []),
    },
  });
};

export const getPublicLinks = async (req, res, _next, db) => {
  const qr = await loadPublicQr(db, req.params.publicId);
  if (!qr || qr.isArchived || qr.status !== 'active') {
    return res.status(404).json({ success: false, code: 'LINKS_UNAVAILABLE', error: 'Links not available.' });
  }
  const content = parseJson(qr.contentJson);
  const dbLinks = await db.prepare(`
    SELECT id, title, link_type AS type, destination_url AS url, sort_order AS sortOrder
    FROM qr_links WHERE qr_code_id = ? AND is_active = 1 ORDER BY sort_order ASC, created_at ASC
  `).all(qr.id).catch(() => []);
  const contentLinks = Array.isArray(content.links)
    ? content.links.filter((l) => l?.is_active !== false && l?.isActive !== false && /^(https?:\/\/|tel:|mailto:)/i.test(String(l?.url || '')))
    : [];
  return res.json({
    success: true,
    data: {
      public_id: qr.slug,
      links: dbLinks.length ? dbLinks : contentLinks,
    },
  });
};

export const trackLinkRedirect = async (req, res, _next, db) => {
  const qr = await loadPublicQr(db, req.params.publicId);
  if (!qr || qr.isArchived || qr.status !== 'active') {
    return res.status(404).send('Link not available');
  }
  const linkId = cleanString(req.params.linkId, 120);
  const dbLink = await db.prepare(`
    SELECT id, destination_url AS url FROM qr_links
    WHERE qr_code_id = ? AND id = ? AND is_active = 1
  `).get(qr.id, linkId).catch(() => null);
  const content = parseJson(qr.contentJson);
  const fallbackLink = Array.isArray(content.links)
    ? content.links.find((l) => String(l?.id || '') === linkId)
    : null;
  const targetUrl = String(dbLink?.url || fallbackLink?.url || '').trim();
  if (!/^(https?:\/\/|tel:|mailto:)/i.test(targetUrl)) {
    return res.status(404).send('Invalid destination link');
  }

  await db.prepare(`
    INSERT INTO qr_interaction_events (id, qr_code_id, visit_id, content_version, event_type, target_id, created_at)
    VALUES (?, ?, ?, ?, 'website_click', ?, ?)
  `).run(randomUUID(), qr.id, randomUUID(), Number(qr.contentVersion || 1), linkId, new Date().toISOString());

  res.setHeader('Cache-Control', 'no-store');
  return res.redirect(302, targetUrl);
};

export const recordPublicInteraction = async (req, res, next, db) => {
  const eventType = cleanString(req.body?.event_type || req.body?.eventType, 50);
  if (['enquiry', 'share'].includes(eventType)) {
    return publicProducts.recordPublicProductEvent(req, res, next, db);
  }
  if (!ALLOWED_EVENTS.has(eventType)) {
    return res.status(400).json({ success: false, code: 'INVALID_EVENT_TYPE', error: 'Unsupported public interaction event type.' });
  }
  const qr = await loadPublicQr(db, req.params.publicId);
  if (!qr || qr.isArchived || qr.status !== 'active') {
    return res.status(404).json({ success: false, code: 'QR_UNAVAILABLE', error: 'QR code is unavailable.' });
  }
  const visitId = cleanString(req.body?.visit_id || req.body?.visitId, 100) || randomUUID();
  const targetId = cleanString(req.body?.target_id || req.body?.targetId, 120);
  const contentVersion = Number(qr.contentVersion || 1);

  await db.prepare(`
    INSERT INTO qr_interaction_events (id, qr_code_id, visit_id, content_version, event_type, target_id, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(randomUUID(), qr.id, visitId, contentVersion, eventType, targetId, new Date().toISOString());

  return res.status(201).json({ success: true, message: 'Event accepted' });
};

export const submitPublicFeedback = async (req, res, _next, db) => {
  const qr = await loadPublicQr(db, req.params.publicId);
  if (!qr || qr.isArchived || qr.status !== 'active') {
    return res.status(404).json({ success: false, code: 'QR_UNAVAILABLE', error: 'QR code is unavailable.' });
  }
  const rating = Number(req.body?.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ success: false, code: 'INVALID_RATING', error: 'Rating must be between 1 and 5.' });
  }
  const comment = cleanString(req.body?.comment, 600);
  const customerName = cleanString(req.body?.customer_name || req.body?.customerName, 120);
  const visitId = cleanString(req.body?.visit_id || req.body?.visitId, 100) || randomUUID();
  const now = new Date().toISOString();
  const feedbackId = randomUUID();

  await db.prepare(`
    INSERT INTO qr_feedback (id, qr_code_id, visit_id, rating, comment, customer_name, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(feedbackId, qr.id, visitId, rating, comment, customerName, now);

  await db.prepare(`
    INSERT INTO qr_interaction_events (id, qr_code_id, visit_id, content_version, event_type, target_id, created_at)
    VALUES (?, ?, ?, ?, 'feedback_submit', ?, ?)
  `).run(randomUUID(), qr.id, visitId, Number(qr.contentVersion || 1), feedbackId, now);

  return res.status(201).json({ success: true, message: 'Thank you for your feedback!', data: { id: feedbackId } });
};

export const claimPublicCoupon = async (req, res, _next, db) => {
  const qr = await loadPublicQr(db, req.params.publicId);
  if (!qr || qr.isArchived || qr.status !== 'active') {
    return res.status(404).json({ success: false, code: 'QR_UNAVAILABLE', error: 'QR code is unavailable.' });
  }
  if (isExpired(qr)) {
    return res.status(409).json({ success: false, code: 'OFFER_EXPIRED', error: 'This offer has expired.' });
  }
  const content = parseJson(qr.contentJson);
  const couponCode = cleanString(content.coupon_code || `SO-${qr.slug.toUpperCase()}`, 40);
  const visitId = cleanString(req.body?.visit_id || req.body?.visitId, 100) || randomUUID();
  const claimId = randomUUID();

  await db.prepare(`
    INSERT INTO qr_interaction_events (id, qr_code_id, visit_id, content_version, event_type, target_id, created_at)
    VALUES (?, ?, ?, ?, 'coupon_claim', ?, ?)
  `).run(claimId, qr.id, visitId, Number(qr.contentVersion || 1), couponCode, new Date().toISOString());

  return res.status(201).json({
    success: true,
    message: 'Coupon claimed successfully.',
    data: {
      claim_id: claimId,
      coupon_code: couponCode,
      public_id: qr.slug,
    },
  });
};

export const registerPublicCustomer = async (req, res, _next, db) => {
  const qr = await loadPublicQr(db, req.params.publicId);
  if (!qr || qr.isArchived || qr.status !== 'active') {
    return res.status(404).json({ success: false, code: 'QR_UNAVAILABLE', error: 'QR code is unavailable.' });
  }
  const fullName = cleanString(req.body?.full_name || req.body?.fullName, 140);
  const rawPhone = cleanString(req.body?.mobile_number || req.body?.mobileNumber, 24).replace(/\s+/g, '');
  if (!fullName || rawPhone.replace(/\D/g, '').length < 8) {
    return res.status(400).json({ success: false, code: 'INVALID_MOBILE_NUMBER', error: 'Full name and valid mobile number are required.' });
  }
  const mobileE164 = rawPhone.startsWith('+') ? rawPhone : `+91${rawPhone}`;
  const existing = await db.prepare('SELECT id FROM customers WHERE business_id = ? AND mobile_e164 = ?').get(qr.businessId, mobileE164);
  if (existing) {
    return res.json({
      success: true,
      message: 'Customer already registered.',
      data: { customer_id: existing.id, existing_customer: true },
    });
  }

  const countRow = await db.prepare('SELECT COUNT(*) AS count FROM customers WHERE business_id = ?').get(qr.businessId);
  const code = `CUS-${String(Number(countRow?.count || 0) + 1).padStart(3, '0')}-${randomUUID().slice(0, 3).toUpperCase()}`;
  const id = randomUUID();
  const now = new Date().toISOString();
  await db.prepare(`
    INSERT INTO customers (id, business_id, customer_code, full_name, mobile_e164, email, source, customer_group, status, version, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, 'qr_registration', 'new', 'active', 1, ?, ?)
  `).run(id, qr.businessId, code, fullName, mobileE164, cleanString(req.body?.email || '', 160), now, now);

  return res.status(201).json({
    success: true,
    message: 'Customer registration successful',
    data: { customer_id: id, customer_code: code, existing_customer: false },
  });
};
