import { createHash, randomUUID } from 'node:crypto';
import { cleanString, normalizePhone } from '../../utils/helpers.js';
import { getPublicQrUrl } from '../../utils/publicQrUrl.js';
import { recordQrScan } from '../../utils/recordQrScan.js';
import { checkQrEligibility } from '../../service/subscription/index.js';
import * as publicProducts from '../products/publicProductsController.js';

function normalizeSafePublicLinkTarget(value) {
  const rawTarget = String(value || '').trim();
  if (!rawTarget) return '';
  const target = /^www\./i.test(rawTarget) ? `https://${rawTarget}` : rawTarget;
  try {
    const url = new URL(target);
    if (['http:', 'https:'].includes(url.protocol)) {
      return Boolean(url.hostname) && !url.username && !url.password ? url.href : '';
    }
  } catch {
    // tel: and mailto: URLs are validated below.
  }
  return /^tel:\+?[0-9(). -]{7,24}$/i.test(target)
    || /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(target)
    ? target
    : '';
}

function isSafePublicFileUrl(value) {
  const raw = String(value || '').trim();
  if (/^\/uploads\/[0-9a-f-]{36}\.(?:pdf|jpg|jpeg|png|webp)$/i.test(raw)) return true;
  try {
    const url = new URL(raw);
    return ['http:', 'https:'].includes(url.protocol) && Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
}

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
    SELECT q.id, q.slug, q.title, q.status, q.is_archived AS isArchived,
           COALESCE(q.moderation_status, 'active') AS moderationStatus, q.business_id AS businessId,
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

function getCouponExpiry(value) {
  const text = String(value || '').trim();
  if (!text) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return Date.parse(`${text}T23:59:59.999Z`);
  return Date.parse(text);
}

function isQrAvailable(qr) {
  return Boolean(qr && !qr.isArchived && qr.status === 'active' && qr.moderationStatus === 'active');
}

export const getPublicQrContent = async (req, res, _next, db) => {
  const qr = await loadPublicQr(db, req.params.publicId);
  if (!qr) {
    return res.status(404).json({ success: false, code: 'QR_NOT_FOUND', error: 'Invalid or unavailable QR.' });
  }
  if (!isQrAvailable(qr)) {
    return res.json({
      success: true,
      data: {
        public_id: qr.slug,
        status: qr.isArchived ? 'archived' : (qr.moderationStatus !== 'active' ? 'blocked' : qr.status),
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
  if (!isQrAvailable(qr)) {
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
  if (!isQrAvailable(qr)) {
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
  if (!isQrAvailable(qr)) {
    return res.status(404).json({ success: false, code: 'MENU_UNAVAILABLE', error: 'Menu not available.' });
  }
  const content = parseJson(qr.contentJson);
  const publishedMenu = await db.prepare("SELECT id FROM menus WHERE qr_code_id = ? AND status = 'active' LIMIT 1")
    .get(qr.id);
  const items = await db.prepare(`
    SELECT i.id, c.name AS category, i.name, i.description, i.price,
           CASE WHEN i.food_type = 'veg' THEN 1 ELSE 0 END AS isVeg,
           i.is_available AS isAvailable, i.image_url AS imageUrl
    FROM menu_items i
    JOIN menus m ON m.id = i.menu_id
    LEFT JOIN menu_categories c ON c.id = i.category_id
    WHERE m.qr_code_id = ? AND m.status = 'active' AND i.is_available = 1
      AND (c.id IS NULL OR c.is_active = 1)
    ORDER BY c.sort_order ASC, i.sort_order ASC, i.name ASC
  `).all(qr.id);
  return res.json({
    success: true,
    data: {
      public_id: qr.slug,
      business_name: qr.businessName,
      items: publishedMenu ? items : (Array.isArray(content.items) ? content.items : []),
    },
  });
};

export const getPublicFiles = async (req, res, _next, db) => {
  const qr = await loadPublicQr(db, req.params.publicId);
  if (!isQrAvailable(qr)) {
    return res.status(404).json({ success: false, code: 'FILES_UNAVAILABLE', error: 'Files not available.' });
  }
  const content = parseJson(qr.contentJson);
  const files = await db.prepare(`
    SELECT id, title, file_url AS fileUrl, mime_type AS mimeType, size_bytes AS fileSize, sort_order AS sortOrder
    FROM qr_files WHERE qr_code_id = ? ORDER BY sort_order ASC, created_at ASC
  `).all(qr.id);
  const databaseFiles = files
    .filter((file) => isSafePublicFileUrl(file.fileUrl))
    .map((file) => ({
      ...file,
      title: cleanString(file.title, 150),
      mimeType: cleanString(file.mimeType, 100),
      fileSize: Math.max(0, Number(file.fileSize) || 0),
      sortOrder: Number(file.sortOrder) || 0,
    }));
  const contentFiles = Array.isArray(content.files)
    ? content.files.filter((file) => isSafePublicFileUrl(file?.file_url || file?.fileUrl))
      .map((file) => ({
        id: cleanString(file?.file_id || file?.id, 80),
        title: cleanString(file?.title, 150),
        fileUrl: String(file?.file_url || file?.fileUrl || '').trim(),
        mimeType: cleanString(file?.mime_type || file?.mimeType, 100),
        fileSize: Math.max(0, Number(file?.size_bytes ?? file?.fileSize) || 0),
        sortOrder: Number(file?.sort_order ?? file?.sortOrder) || 0,
      }))
    : [];
  return res.json({
    success: true,
    data: {
      public_id: qr.slug,
      files: files.length ? databaseFiles : contentFiles,
    },
  });
};

export const getPublicLinks = async (req, res, _next, db) => {
  const qr = await loadPublicQr(db, req.params.publicId);
  if (!isQrAvailable(qr)) {
    return res.status(404).json({ success: false, code: 'LINKS_UNAVAILABLE', error: 'Links not available.' });
  }
  const content = parseJson(qr.contentJson);
  const dbLinks = await db.prepare(`
    SELECT id, title, link_type AS type, destination_url AS url, sort_order AS sortOrder, is_active AS isActive
    FROM qr_links WHERE qr_code_id = ? ORDER BY sort_order ASC, created_at ASC
  `).all(qr.id);
  const contentLinks = Array.isArray(content.links)
    ? content.links.filter((l) => l?.is_active !== false && l?.isActive !== false && normalizeSafePublicLinkTarget(l?.url))
      .map((link) => ({ ...link, url: normalizeSafePublicLinkTarget(link.url) }))
    : [];
  const safeDbLinks = dbLinks
    .filter((link) => Boolean(link.isActive))
    .map((link) => ({ ...link, url: normalizeSafePublicLinkTarget(link.url) }))
    .filter((link) => link.url);
  return res.json({
    success: true,
    data: {
      public_id: qr.slug,
      links: dbLinks.length ? safeDbLinks : contentLinks,
    },
  });
};

export const trackLinkRedirect = async (req, res, _next, db) => {
  const qr = await loadPublicQr(db, req.params.publicId);
  if (!isQrAvailable(qr)) {
    return res.status(404).send('Link not available');
  }
  const linkId = cleanString(req.params.linkId, 120);
  const dbLink = await db.prepare(`
    SELECT id, destination_url AS url, is_active AS isActive FROM qr_links
    WHERE qr_code_id = ? AND id = ?
  `).get(qr.id, linkId);
  const content = parseJson(qr.contentJson);
  const fallbackLink = !dbLink && Array.isArray(content.links)
    ? content.links.find((l) =>
        String(l?.id || '') === linkId
        && l?.is_active !== false
        && l?.isActive !== false
      )
    : null;
  const targetUrl = String(dbLink ? (dbLink.isActive ? dbLink.url : '') : (fallbackLink?.url || '')).trim();
  const safeTargetUrl = normalizeSafePublicLinkTarget(targetUrl);
  if (!safeTargetUrl) {
    return res.status(404).send('Invalid destination link');
  }

  await db.prepare(`
    INSERT INTO qr_interaction_events (id, qr_code_id, visit_id, content_version, event_type, target_id, created_at)
    VALUES (?, ?, ?, ?, 'website_click', ?, ?)
  `).run(randomUUID(), qr.id, randomUUID(), Number(qr.contentVersion || 1), linkId, new Date().toISOString());

  res.setHeader('Cache-Control', 'no-store');
  return res.redirect(302, safeTargetUrl);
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
  if (!isQrAvailable(qr)) {
    return res.status(404).json({ success: false, code: 'QR_UNAVAILABLE', error: 'QR code is unavailable.' });
  }
  const visitId = cleanString(req.body?.visit_id || req.body?.visitId, 100) || randomUUID();
  const targetId = cleanString(req.body?.target_id || req.body?.targetId, 120);
  const contentVersion = Number(qr.contentVersion || 1);

  if (eventType === 'page_view') {
    const inserted = await recordQrScan(db, { ...qr, contentVersion }, {
      visitId,
      userAgent: req.get('user-agent') || '',
    });
    if (!inserted) {
      return res.json({ success: true, message: 'Event already accepted.', deduplicated: true });
    }
  }

  await db.prepare(`
    INSERT INTO qr_interaction_events (id, qr_code_id, visit_id, content_version, event_type, target_id, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(randomUUID(), qr.id, visitId, contentVersion, eventType, targetId, new Date().toISOString());

  return res.status(201).json({ success: true, message: 'Event accepted' });
};

export const submitPublicFeedback = async (req, res, _next, db) => {
  const qr = await loadPublicQr(db, req.params.publicId);
  if (!isQrAvailable(qr)) {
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
  await db.exec('BEGIN IMMEDIATE');
  try {
    await db.prepare(`SELECT id FROM qr_codes WHERE id = ? ${db.isPostgres ? 'FOR UPDATE' : ''}`).get(qr.id);
    const existing = await db.prepare('SELECT id FROM qr_feedback WHERE qr_code_id = ? AND visit_id = ? LIMIT 1')
      .get(qr.id, visitId);
    if (existing) {
      await db.exec('COMMIT');
      return res.json({ success: true, message: 'Feedback was already received for this visit.', data: { id: existing.id, idempotent: true } });
    }

    await db.prepare(`
      INSERT INTO qr_feedback (id, qr_code_id, visit_id, rating, comment, customer_name, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(feedbackId, qr.id, visitId, rating, comment, customerName, now);

    await db.prepare(`
      INSERT INTO qr_interaction_events (id, qr_code_id, visit_id, content_version, event_type, target_id, created_at)
      VALUES (?, ?, ?, ?, 'feedback_submit', ?, ?)
    `).run(randomUUID(), qr.id, visitId, Number(qr.contentVersion || 1), feedbackId, now);
    await db.exec('COMMIT');
    return res.status(201).json({ success: true, message: 'Thank you for your feedback!', data: { id: feedbackId } });
  } catch (error) {
    await db.exec('ROLLBACK').catch(() => {});
    throw error;
  }
};

export const claimPublicCoupon = async (req, res, _next, db) => {
  const qr = await loadPublicQr(db, req.params.publicId);
  if (!isQrAvailable(qr)) {
    return res.status(404).json({ success: false, code: 'QR_UNAVAILABLE', error: 'QR code is unavailable.' });
  }
  if (isExpired(qr)) {
    return res.status(409).json({ success: false, code: 'OFFER_EXPIRED', error: 'This offer has expired.' });
  }
  const content = parseJson(qr.contentJson);
  const configuredCode = cleanString(content.coupon_code, 32).toUpperCase();
  const visitId = cleanString(req.body?.visit_id || req.body?.visitId, 100) || randomUUID();
  await db.exec('BEGIN IMMEDIATE');
  try {
    const priorClaim = await db.prepare(`
      SELECT id, target_id AS couponCode FROM qr_interaction_events
      WHERE qr_code_id = ? AND visit_id = ? AND event_type = 'coupon_claim'
      ORDER BY created_at DESC LIMIT 1
    `).get(qr.id, visitId);
    if (priorClaim) {
      await db.exec('COMMIT');
      return res.json({
        success: true,
        message: 'Coupon was already claimed for this visit.',
        data: { claim_id: priorClaim.id, coupon_code: priorClaim.couponCode, public_id: qr.slug, idempotent: true },
      });
    }

    const lockClause = db.isPostgres ? ' FOR UPDATE' : '';
    const coupon = configuredCode
      ? await db.prepare('SELECT * FROM coupons WHERE business_id = ? AND UPPER(code) = ?' + lockClause).get(qr.businessId, configuredCode)
      : await db.prepare("SELECT c.* FROM coupons c JOIN coupon_qr_links l ON l.coupon_id = c.id WHERE l.qr_code_id = ? AND l.is_active = 1 AND c.business_id = ? ORDER BY l.created_at ASC LIMIT 1" + lockClause).get(qr.id, qr.businessId);
    const concurrentClaim = await db.prepare(`
      SELECT id, target_id AS couponCode FROM qr_interaction_events
      WHERE qr_code_id = ? AND visit_id = ? AND event_type = 'coupon_claim'
      ORDER BY created_at DESC LIMIT 1
    `).get(qr.id, visitId);
    if (concurrentClaim) {
      await db.exec('COMMIT');
      return res.json({
        success: true,
        message: 'Coupon was already claimed for this visit.',
        data: { claim_id: concurrentClaim.id, coupon_code: concurrentClaim.couponCode, public_id: qr.slug, idempotent: true },
      });
    }
    if (!coupon || !coupon.is_active || (coupon.status && coupon.status !== 'active')) {
      await db.exec('COMMIT');
      return res.status(409).json({ success: false, code: 'COUPON_UNAVAILABLE', error: 'There is no active coupon linked to this QR code.' });
    }

    if (coupon.expires_at) {
      const expiryMs = getCouponExpiry(coupon.expires_at);
      if (!Number.isFinite(expiryMs) || expiryMs <= Date.now()) {
        await db.exec('COMMIT');
        return res.status(409).json({ success: false, code: 'COUPON_EXPIRED', error: 'This coupon has expired.' });
      }
    }

    const claimId = randomUUID();
    const claimSecret = randomUUID();
    const claimedAt = new Date().toISOString();
    const updated = await db.prepare(`
      UPDATE coupons SET total_claimed = total_claimed + 1
      WHERE id = ? AND business_id = ? AND is_active = 1
        AND COALESCE(status, 'active') = 'active' AND total_claimed < claim_limit
      RETURNING total_claimed AS totalClaimed
    `).get(coupon.id, qr.businessId);
    if (!updated) {
      await db.exec('COMMIT');
      return res.status(409).json({ success: false, code: 'COUPON_CLAIM_LIMIT_REACHED', error: 'This coupon has reached its claim limit.' });
    }

    await db.prepare(`
      INSERT INTO coupon_claims (id, coupon_id, business_id, claim_token_hash, claim_status, rules_snapshot, claimed_at, expires_at)
      VALUES (?, ?, ?, ?, 'claimed', ?, ?, ?)
    `).run(
      claimId,
      coupon.id,
      qr.businessId,
      createHash('sha256').update(claimSecret).digest('hex'),
      JSON.stringify({ code: coupon.code, discount_type: coupon.discount_type, discount_value: coupon.discount_value }),
      claimedAt,
      coupon.expires_at || '',
    );
    await db.prepare(`
      INSERT INTO qr_interaction_events (id, qr_code_id, visit_id, content_version, event_type, target_id, created_at)
      VALUES (?, ?, ?, ?, 'coupon_claim', ?, ?)
    `).run(claimId, qr.id, visitId, Number(qr.contentVersion || 1), coupon.code, claimedAt);
    await db.exec('COMMIT');

    return res.status(201).json({
      success: true,
      message: 'Coupon claimed successfully.',
      data: { claim_id: claimId, coupon_code: coupon.code, public_id: qr.slug },
    });
  } catch (error) {
    await db.exec('ROLLBACK').catch(() => {});
    throw error;
  }
};

export const registerPublicCustomer = async (req, res, _next, db) => {
  const qr = await loadPublicQr(db, req.params.publicId);
  if (!isQrAvailable(qr)) {
    return res.status(404).json({ success: false, code: 'QR_UNAVAILABLE', error: 'QR code is unavailable.' });
  }
  const fullName = cleanString(req.body?.full_name || req.body?.fullName, 140);
  const rawPhone = cleanString(req.body?.mobile_number || req.body?.mobileNumber, 32);
  const digits = rawPhone.replace(/\D/g, '');
  const phoneCandidate = rawPhone.trim().startsWith('+') ? rawPhone : (digits.length === 10 ? `+91${digits}` : `+${digits}`);
  const mobileE164 = /^\+?[0-9\s().-]+$/.test(rawPhone) ? normalizePhone(phoneCandidate) : null;
  const email = cleanString(req.body?.email || '', 160).toLowerCase();
  if (!fullName || !mobileE164 || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    return res.status(400).json({ success: false, code: 'INVALID_MOBILE_NUMBER', error: 'Full name and valid mobile number are required.' });
  }
  const id = randomUUID();
  const now = new Date().toISOString();
  await db.exec('BEGIN IMMEDIATE');
  try {
    await db.prepare(`SELECT id FROM business_profiles WHERE id = ? ${db.isPostgres ? 'FOR UPDATE' : ''}`).get(qr.businessId);
    const existing = await db.prepare('SELECT id FROM customers WHERE business_id = ? AND mobile_e164 = ?')
      .get(qr.businessId, mobileE164);
    if (existing) {
      await db.exec('COMMIT');
      return res.json({
        success: true,
        message: 'Customer already registered.',
        data: { customer_id: existing.id, existing_customer: true },
      });
    }

    const countRow = await db.prepare('SELECT COUNT(*) AS count FROM customers WHERE business_id = ?').get(qr.businessId);
    const code = `CUS-${String(Number(countRow?.count || 0) + 1).padStart(3, '0')}-${randomUUID().slice(0, 3).toUpperCase()}`;
    await db.prepare(`
      INSERT INTO customers (id, business_id, customer_code, full_name, mobile_e164, email, source, customer_group, status, version, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, 'qr_registration', 'new', 'active', 1, ?, ?)
    `).run(id, qr.businessId, code, fullName, mobileE164, email, now, now);
    await db.exec('COMMIT');
    return res.status(201).json({
      success: true,
      message: 'Customer registration successful',
      data: { customer_id: id, customer_code: code, existing_customer: false },
    });
  } catch (error) {
    await db.exec('ROLLBACK').catch(() => {});
    throw error;
  }
};
