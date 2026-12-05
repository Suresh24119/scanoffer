import { getPlanById } from '../../config/plans.js';
import { checkQrEligibility } from '../../service/subscription/index.js';
import { getPublicQrUrl } from '../../utils/publicQrUrl.js';

function hexToLuminance(hex) {
  const clean = (hex || '#111827').replace('#', '');
  if (clean.length !== 6) return 0;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function getContrastRatio(fg, bg) {
  const l1 = hexToLuminance(fg);
  const l2 = hexToLuminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export const getDesignOptions = async (_req, res) => {
  return res.json({
    success: true,
    data: {
      patterns: ['square', 'rounded', 'dots'],
      eye_shapes: ['square', 'rounded'],
      formats: ['png', 'svg', 'pdf'],
      sizes: [512, 1024, 2048, 4096],
      default_design: {
        foreground_color: '#111827',
        background_color: '#FFFFFF',
        pattern: 'square',
        error_correction: 'M',
        quiet_zone_modules: 4,
      },
    },
  });
};

export const validateDesign = async (req, res, _next, db) => {
  const body = req.body || {};
  const fg = body.foregroundColor || body.foreground_color || '#111827';
  const bg = body.backgroundColor || body.background_color || '#FFFFFF';
  const contrast = getContrastRatio(fg, bg);
  const quietZone = Number(body.quietZoneModules || body.quiet_zone_modules || 4);

  const eligibility = await checkQrEligibility(db, req.userId);
  const plan = getPlanById(eligibility.plan_id);

  const issues = [];
  if (contrast < 3.0) {
    issues.push('Increase contrast between foreground and background for reliable scanning.');
  }
  if (quietZone < 4) {
    issues.push('Quiet zone must be at least 4 modules.');
  }

  return res.json({
    success: issues.length === 0,
    valid: issues.length === 0,
    contrastRatio: Number(contrast.toFixed(2)),
    issues,
    permissions: plan.features,
  });
};

export const getQrDesign = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const qr = await db.prepare('SELECT id, title, slug FROM qr_codes WHERE id = ? AND business_id = ?').get(req.params.id, business.id);
  if (!qr) return res.status(404).json({ error: 'QR code not found.' });

  const design = await db
    .prepare('SELECT foreground_color AS foregroundColor, background_color AS backgroundColor, logo_url AS logoUrl, frame_text AS frameText, size, updated_at AS updatedAt FROM qr_designs WHERE qr_id = ?')
    .get(qr.id);

  const eligibility = await checkQrEligibility(db, req.userId);
  const plan = getPlanById(eligibility.plan_id);

  return res.json({
    success: true,
    qr: { ...qr, permanent_url: getPublicQrUrl(qr.slug) },
    design: design || {
      foregroundColor: '#111827',
      backgroundColor: '#FFFFFF',
      logoUrl: '',
      frameText: 'Scan For Offers',
      size: 1024,
    },
    permissions: plan.features,
  });
};

export const downloadQrMetadata = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const qr = await db.prepare('SELECT id, title, slug FROM qr_codes WHERE id = ? AND business_id = ?').get(req.params.id, business.id);
  if (!qr) return res.status(404).json({ error: 'QR code not found.' });

  const format = String(req.query?.format || 'png').toLowerCase();
  const size = Number(req.query?.size || 1024);
  const allowedSizes = [512, 1024, 2048, 4096];

  if (!['png', 'svg', 'pdf'].includes(format)) {
    return res.status(400).json({ success: false, code: 'INVALID_EXPORT_FORMAT', error: 'Choose PNG, SVG, or PDF format.' });
  }

  if (!Number.isInteger(size) || !allowedSizes.includes(size)) {
    return res.status(400).json({ success: false, code: 'INVALID_EXPORT_SIZE', error: `Choose an export size of ${allowedSizes.join(', ')} pixels.` });
  }

  const eligibility = await checkQrEligibility(db, req.userId);
  const plan = getPlanById(eligibility.plan_id);

  if ((format === 'svg' && !plan.features?.svg_export) || (format === 'pdf' && !plan.features?.pdf_export)) {
    return res.status(403).json({
      success: false,
      code: 'PREMIUM_DESIGN_LOCKED',
      error: `${format.toUpperCase()} export requires a Starter or higher plan.`,
    });
  }

  if (size > (plan.features?.max_export_size || 1024)) {
    return res.status(403).json({
      success: false,
      code: 'PREMIUM_DESIGN_LOCKED',
      error: `High-resolution ${size}px export requires a paid plan.`,
    });
  }

  return res.json({
    success: true,
    data: {
      file_name: `scanoffer-${qr.slug}.${format}`,
      format,
      width: size,
      height: size,
      permanent_url: getPublicQrUrl(qr.slug),
    },
  });
};

export const getGenerationStatus = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const qr = await db.prepare('SELECT id, slug FROM qr_codes WHERE id = ? AND business_id = ?').get(req.params.id, business.id);
  if (!qr) return res.status(404).json({ error: 'QR code not found.' });

  return res.json({
    success: true,
    data: {
      qr_id: qr.id,
      generation_status: 'ready',
      progress: 100,
      scan_validation: { device_scan_required: true, physical_print_verified: false, url_matches: true },
      permanent_url: getPublicQrUrl(qr.slug),
      can_download: true,
      can_share: true,
      can_print: true,
    },
  });
};

export const regenerateQr = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const qr = await db.prepare('SELECT id, slug FROM qr_codes WHERE id = ? AND business_id = ?').get(req.params.id, business.id);
  if (!qr) return res.status(404).json({ error: 'QR code not found.' });

  return res.json({
    success: true,
    message: 'The existing permanent QR URL is retained. Scan a print sample with a phone to verify readability.',
    data: {
      qr_id: qr.id,
      public_id: qr.slug,
      permanent_url: getPublicQrUrl(qr.slug),
      generation_status: 'ready',
      new_qr_created: false,
      additional_quota_consumed: false,
    },
  });
};
