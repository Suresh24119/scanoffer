import { getPlanById } from '../../config/plans.js';
import { checkQrEligibility } from '../../service/subscription/index.js';
import { getPublicQrUrl } from '../../utils/publicQrUrl.js';
import { cleanString } from '../../utils/helpers.js';
import { recordQrActivity } from './activityLog.js';

function isSafeHttpUrl(raw) {
  try {
    const parsed = new URL(raw);
    return ['http:', 'https:'].includes(parsed.protocol) && Boolean(parsed.hostname) && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

export const controller = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const existing = await db.prepare('SELECT id, slug, is_archived AS isArchived FROM qr_codes WHERE id = ? AND business_id = ?')
    .get(req.params.id, business.id);
  if (!existing) return res.status(404).json({ error: 'QR code not found.' });
  if (existing.isArchived) return res.status(409).json({ success: false, code: 'QR_ARCHIVED', error: 'Restore this QR before editing its design.' });

  const eligibility = await checkQrEligibility(db, req.userId);
  const plan = getPlanById(eligibility.plan_id);

  const foregroundColor = cleanString(req.body?.foregroundColor || req.body?.foreground_color, 20) || '#111827';
  const backgroundColor = cleanString(req.body?.backgroundColor || req.body?.background_color, 20) || '#FFFFFF';
  const validHexColor = /^#[0-9a-fA-F]{6}$/;
  if (!validHexColor.test(foregroundColor) || !validHexColor.test(backgroundColor)) {
    return res.status(400).json({
      success: false,
      code: 'INVALID_DESIGN_COLOR',
      error: 'Foreground and background colors must use #RRGGBB format.',
    });
  }
  const requestedLogo = cleanString(req.body?.logoUrl || req.body?.logo_url, 500);
  if (requestedLogo && !isSafeHttpUrl(requestedLogo)) {
    return res.status(400).json({ success: false, code: 'INVALID_LOGO_URL', error: 'Logo links must use a valid http or https URL.' });
  }
  const logoUrl = plan.features?.custom_logo ? requestedLogo : '';
  const frameText = cleanString(req.body?.frameText || req.body?.frame_text, 80) || 'Scan For Offers';
  const requestedSize = Number(req.body?.size || 1024);
  const maxAllowed = plan.features?.max_export_size || 1024;
  const size = Math.min(maxAllowed, Math.max(512, requestedSize));
  const updatedAt = new Date().toISOString();

  await db.prepare(`
    INSERT INTO qr_designs (qr_id, foreground_color, background_color, logo_url, frame_text, size, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(qr_id) DO UPDATE SET
      foreground_color = excluded.foreground_color,
      background_color = excluded.background_color,
      logo_url = excluded.logo_url,
      frame_text = excluded.frame_text,
      size = excluded.size,
      updated_at = excluded.updated_at
  `).run(existing.id, foregroundColor, backgroundColor, logoUrl, frameText, size, updatedAt);

  await recordQrActivity(db, existing.id, req.userId, 'qr_design_updated', { size });

  return res.json({
    success: true,
    message: 'QR design updated successfully',
    data: {
      qrId: existing.id,
      slug: existing.slug,
      permanent_url: getPublicQrUrl(existing.slug),
      permanent_url_changed: false,
      foregroundColor,
      backgroundColor,
      logoUrl,
      frameText,
      size,
      updatedAt,
    },
  });
};
