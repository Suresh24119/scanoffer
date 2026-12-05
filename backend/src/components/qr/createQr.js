import { randomUUID } from 'node:crypto';
import { getPlanById } from '../../config/plans.js';
import { checkQrEligibility } from '../../service/subscription/index.js';
import { cleanString } from '../../utils/helpers.js';
import { getPublicQrUrl } from '../../utils/publicQrUrl.js';

export const controller = async (req, res, _next, db) => {
  const body = req.body || {};
  const title = cleanString(body.title || body.name, 100) || 'Store Dynamic QR';
  const contentType = cleanString(body.contentType || body.content_type, 40) || 'offer';
  const contentObj = body.content && typeof body.content === 'object' ? body.content : null;

  const destination =
    cleanString(
      body.destination ||
        contentObj?.destination ||
        contentObj?.url ||
        contentObj?.banner_url ||
        contentObj?.title,
      500
    ) || '';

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
  const frameText = cleanString(designInput.frame_text || designInput.frameText, 60) || 'Scan For Offers';
  const requestedLogoUrl = cleanString(designInput.logo_url || designInput.logoUrl, 500) || '';
  const size = Math.min(2048, Math.max(256, Number(designInput.size) || 1024));

  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const qrId = randomUUID();
  const slug = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'qr'}-${randomUUID().slice(0, 8)}`;
  const createdAt = new Date().toISOString();
  const permanentUrl = getPublicQrUrl(slug);

  let updatedEligibility = null;

  await db.exec('BEGIN IMMEDIATE');
  try {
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

    await db
      .prepare('INSERT INTO qr_codes (id, business_id, title, slug, status, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(qrId, business.id, title, slug, 'active', createdAt);

    await db
      .prepare('INSERT INTO qr_contents (qr_id, content_type, destination, description, is_dynamic, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(qrId, contentType, destination, description, isDynamic, createdAt);

    await db
      .prepare('INSERT INTO qr_designs (qr_id, foreground_color, background_color, logo_url, frame_text, size, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(qrId, foregroundColor, backgroundColor, logoUrl, frameText, size, createdAt);

    if (contentType === 'multiple_links' && Array.isArray(contentObj?.links)) {
      const maxLinks = plan.linkLimit || 5;
      const linksToInsert = contentObj.links.slice(0, maxLinks);
      for (let i = 0; i < linksToInsert.length; i += 1) {
        const item = linksToInsert[i];
        const linkTitle = cleanString(item?.title, 150);
        const linkUrl = cleanString(item?.url, 500);
        if (linkTitle && linkUrl) {
          await db
            .prepare(`
              INSERT INTO qr_links (id, qr_code_id, title, link_type, destination_url, sort_order, is_active, created_at, updated_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            `)
            .run(
              randomUUID(),
              qrId,
              linkTitle,
              cleanString(item?.type, 50) || 'website',
              linkUrl,
              Number(item?.sort_order ?? i + 1),
              item?.is_active === false ? 0 : 1,
              createdAt,
              createdAt
            );
        }
      }
    }

    if ((contentType === 'pdf' || contentType === 'gallery') && Array.isArray(contentObj?.files)) {
      const maxFiles = plan.filesPerQr || 3;
      const filesToAttach = contentObj.files.slice(0, maxFiles);
      for (let i = 0; i < filesToAttach.length; i += 1) {
        const f = filesToAttach[i];
        const fUrl = cleanString(f?.fileUrl || f?.file_url, 500);
        if (fUrl) {
          await db
            .prepare(`
              INSERT INTO qr_files (id, qr_code_id, upload_id, title, file_url, mime_type, size_bytes, sort_order, created_at, updated_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `)
            .run(
              randomUUID(),
              qrId,
              cleanString(f?.uploadId || f?.file_id, 80),
              cleanString(f?.title, 150) || `File ${i + 1}`,
              fUrl,
              cleanString(f?.mimeType || f?.mime_type, 100) || (contentType === 'pdf' ? 'application/pdf' : 'image/jpeg'),
              Number(f?.sizeBytes || f?.size_bytes || 0),
              Number(f?.sort_order ?? i + 1),
              createdAt,
              createdAt
            );
        }
      }
    }

    await db.exec('COMMIT');

    updatedEligibility = await checkQrEligibility(db, req.userId);
  } catch (err) {
    await db.exec('ROLLBACK');
    throw err;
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
      contentType,
      destination,
      description,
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
