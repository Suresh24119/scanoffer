import { randomUUID } from 'node:crypto';
import { getPlanById } from '../../config/plans.js';
import { CARD_TYPES, QR_TYPES } from '../../config/qrTypes.js';
import { checkQrEligibility } from '../../service/subscription/index.js';
import { cleanString } from '../../utils/helpers.js';
import { getPublicQrUrl } from '../../utils/publicQrUrl.js';
import { contentErrorResponse, normalizeAndValidateContent } from './qrContentService.js';

const QR_TYPE_ALIASES = { image: 'gallery', images: 'gallery', products: 'product_list', review: 'feedback' };
const VALID_CONTENT_TYPES = new Set([
  ...QR_TYPES.map((item) => item.id),
  ...CARD_TYPES.map((item) => item.contentType),
]);

function isSafeWebUrl(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
}

export const controller = async (req, res, _next, db) => {
  const body = req.body || {};
  const title = cleanString(body.title || body.name, 100) || 'Store Dynamic QR';
  const requestedContentType = cleanString(body.contentType || body.content_type, 40).toLowerCase() || 'offer';
  const contentType = QR_TYPE_ALIASES[requestedContentType] || requestedContentType;
  const contentObj = body.content && typeof body.content === 'object' && !Array.isArray(body.content) ? body.content : null;

  if (!VALID_CONTENT_TYPES.has(contentType)) {
    return res.status(400).json({ success: false, code: 'INVALID_QR_CONTENT_TYPE', error: 'Choose a supported QR content type.' });
  }

  const rawDestination = cleanString(
    body.destination || contentObj?.destination || contentObj?.url || contentObj?.banner_url,
    500
  ) || '';
  const typeLabel = QR_TYPES.find((item) => item.id === contentType)?.name
    || CARD_TYPES.find((item) => item.contentType === contentType)?.name;
  const destination = typeLabel && rawDestination.toLowerCase() === typeLabel.toLowerCase() ? '' : rawDestination;

  const description =
    cleanString(
      body.description ||
        contentObj?.description ||
        contentObj?.terms,
      400
    ) || '';

  const isDynamic = body.qr_mode === 'static' ? 0 : body.isDynamic === false ? 0 : 1;

  const designInput = body.design && typeof body.design === 'object' ? body.design : {};
  const foregroundColor = cleanString(designInput.foreground_color || designInput.foregroundColor, 20) || '#111827';
  const backgroundColor = cleanString(designInput.background_color || designInput.backgroundColor, 20) || '#FFFFFF';
  const validHexColor = /^#[0-9a-fA-F]{6}$/;
  if (!validHexColor.test(foregroundColor) || !validHexColor.test(backgroundColor)) {
    return res.status(400).json({ success: false, code: 'INVALID_DESIGN_COLOR', error: 'Foreground and background colors must use #RRGGBB format.' });
  }
  const frameText = cleanString(designInput.frame_text || designInput.frameText, 60) || 'Scan For Offers';
  const requestedLogoUrl = cleanString(designInput.logo_url || designInput.logoUrl, 500) || '';
  if (requestedLogoUrl && !isSafeWebUrl(requestedLogoUrl)) {
    return res.status(400).json({ success: false, code: 'INVALID_LOGO_URL', error: 'Logo links must use a valid http or https URL.' });
  }
  const requestedSize = Number(designInput.size || 1024);
  const size = Number.isFinite(requestedSize) ? Math.min(2048, Math.max(256, Math.round(requestedSize))) : 1024;

  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const qrId = randomUUID();
  const slug = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'qr'}-${randomUUID().slice(0, 8)}`;
  const createdAt = new Date().toISOString();
  const permanentUrl = getPublicQrUrl(slug);

  let updatedEligibility = null;
  let eligibilityAfterCreate = null;
  let contentSnapshot;

  await db.exec('BEGIN IMMEDIATE');
  try {
    await db.prepare(`SELECT id FROM business_profiles WHERE id = ? ${db.isPostgres ? 'FOR UPDATE' : ''}`).get(business.id);
    const eligibility = await checkQrEligibility(db, req.userId);
    if (!eligibility.allowed) {
      await db.exec('ROLLBACK');
      return res.status(403).json({
        success: false,
        code: eligibility.reason || 'QR_LIMIT_REACHED',
        error: eligibility.message || 'QR code limit reached. Upgrade your subscription plan.',
        message: eligibility.message || 'QR code limit reached. Upgrade your subscription plan.',
        data: eligibility,
      });
    }

    const plan = getPlanById(eligibility.plan_id);
    const logoUrl = plan.features?.custom_logo ? requestedLogoUrl : '';
    contentSnapshot = await normalizeAndValidateContent(db, {
      userId: req.userId,
      businessId: business.id,
      planId: eligibility.plan_id,
      body: {
        ...body,
        title,
        contentType,
        destination,
        description,
        content: { ...(contentObj || {}), destination, description },
      },
      currentQrTitle: title,
      currentContentType: contentType,
      currentDestination: destination,
      currentDescription: description,
      allowIncomplete: true,
    });

    await db
      .prepare('INSERT INTO qr_codes (id, business_id, title, slug, status, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(qrId, business.id, title, slug, 'active', createdAt);

    await db
      .prepare(`
        INSERT INTO qr_contents (qr_id, content_type, destination, description, is_dynamic, content_version, content_json, expires_at, fallback_mode, updated_at)
        VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?)
      `)
      .run(qrId, contentSnapshot.contentType, contentSnapshot.destination, contentSnapshot.description, isDynamic, contentSnapshot.contentJson, contentSnapshot.expiresAt, contentSnapshot.fallbackMode, createdAt);

    await db
      .prepare('INSERT INTO qr_designs (qr_id, foreground_color, background_color, logo_url, frame_text, size, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(qrId, foregroundColor, backgroundColor, logoUrl, frameText, size, createdAt);

    const linksToInsert = Array.isArray(contentSnapshot.content.links) ? contentSnapshot.content.links : [];
    for (let i = 0; i < linksToInsert.length; i += 1) {
      const item = linksToInsert[i];
      await db.prepare(`
        INSERT INTO qr_links (id, qr_code_id, title, link_type, destination_url, sort_order, is_active, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        randomUUID(),
        qrId,
        item.title,
        item.type || 'website',
        item.url,
        Math.max(1, Math.trunc(Number(item.sort_order) || i + 1)),
        item.is_active ? 1 : 0,
        createdAt,
        createdAt
      );
    }

    const filesToAttach = Array.isArray(contentSnapshot.content.files) ? contentSnapshot.content.files : [];
    for (let i = 0; i < filesToAttach.length; i += 1) {
      const file = filesToAttach[i];
      await db.prepare(`
        INSERT INTO qr_files (id, qr_code_id, upload_id, title, file_url, mime_type, size_bytes, sort_order, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        randomUUID(), qrId, file.file_id || '', file.title || `File ${i + 1}`,
        file.file_url, file.mime_type || '', file.size_bytes || 0,
        Math.max(1, Math.trunc(Number(file.sort_order) || i + 1)), createdAt, createdAt
      );
    }

    await db.exec('COMMIT');
    eligibilityAfterCreate = eligibility;
  } catch (err) {
    await db.exec('ROLLBACK').catch(() => {});
    return contentErrorResponse(res, err);
  }

  if (eligibilityAfterCreate) {
    const qrUsed = Number(eligibilityAfterCreate.qr_used || 0) + 1;
    updatedEligibility = {
      ...eligibilityAfterCreate,
      qr_used: qrUsed,
      qr_remaining: Math.max(0, Number(eligibilityAfterCreate.qr_limit || 0) - qrUsed),
    };
  }

  return res.status(201).json({
    success: true,
    message: 'QR Code created successfully',
    qr: {
      id: qrId,
      title,
      slug,
      permanent_url: permanentUrl,
      status: 'active',
      scans: 0,
      contentType: contentSnapshot.contentType,
      destination: contentSnapshot.destination,
      description: contentSnapshot.description,
      isDynamic: Boolean(isDynamic),
      foregroundColor,
      backgroundColor,
      frameText,
      size,
      createdAt,
      updatedAt: createdAt,
    },
    subscription: updatedEligibility
      ? {
          plan_id: updatedEligibility.plan_id,
          plan_name: updatedEligibility.plan_name,
          qr_limit: updatedEligibility.qr_limit,
          qr_used: updatedEligibility.qr_used,
          qr_remaining: updatedEligibility.qr_remaining,
        }
      : undefined,
  });
};
