import { randomUUID } from 'node:crypto';
import { cleanString } from '../../utils/helpers.js';
import { checkQrEligibility } from '../../service/subscription/index.js';

function extractPublicId(rawValue) {
  const value = String(rawValue || '').trim();
  if (!value) return null;
  try {
    const parsed = new URL(value);
    const match = parsed.pathname.match(/\/(?:q|offer)\/([a-zA-Z0-9_-]{3,80})\/?$/);
    if (match?.[1]) return match[1];
  } catch {
    // Not a full URL
  }
  const pathMatch = value.match(/^(?:\/?(?:q|offer)\/)?([a-zA-Z0-9_-]{3,80})$/);
  if (pathMatch?.[1] && !/^https?:/i.test(value)) {
    return pathMatch[1];
  }
  return null;
}

export const resolveScannedQr = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) {
    return res.status(404).json({ success: false, error: 'Business profile not found.' });
  }

  const rawValue = cleanString(req.body?.qr_value || req.body?.qrValue, 1000);
  if (!rawValue) {
    return res.status(400).json({ success: false, code: 'INVALID_QR', error: 'QR value is required.' });
  }

  const publicId = extractPublicId(rawValue);
  if (publicId) {
    const qr = await db.prepare(`
      SELECT q.id, q.slug, q.title, q.status, q.is_archived AS isArchived, q.business_id AS businessId,
             COALESCE(c.content_type, 'offer') AS contentType
      FROM qr_codes q
      LEFT JOIN qr_contents c ON c.qr_id = q.id
      WHERE q.slug = ?
    `).get(publicId);

    if (qr) {
      const owned = qr.businessId === business.id;
      return res.json({
        success: true,
        data: {
          qr_type: 'scanoffer_dynamic',
          qr_id: owned ? qr.id : undefined,
          public_id: qr.slug,
          content_type: qr.contentType,
          title: qr.title,
          status: qr.isArchived ? 'archived' : qr.status,
          is_owned_by_current_business: owned,
          permissions: {
            can_manage: owned,
            can_edit: owned,
            can_preview: true,
          },
        },
      });
    }
  }

  // Check if it looks like a coupon code (e.g. "COUPON:SAVE30" or matching business coupon)
  const claimMatch = rawValue.match(/^COUPONCLAIM:([A-F0-9]{32})$/i);
  if (claimMatch?.[1]) {
    return res.json({
      success: true,
      data: {
        qr_type: 'coupon',
        coupon_token: claimMatch[1].toUpperCase(),
        coupon_claim: true,
        title: 'Saved coupon claim',
        status: 'pending_verification',
        is_owned_by_current_business: false,
        permissions: { can_manage: false, can_edit: false, can_preview: false },
      },
    });
  }

  const couponMatch = rawValue.match(/^COUPON:([A-Z0-9_-]{3,32})$/i);
  if (couponMatch?.[1]) {
    return res.json({
      success: true,
      data: {
        qr_type: 'coupon',
        coupon_token: couponMatch[1].toUpperCase(),
        title: `Coupon ${couponMatch[1].toUpperCase()}`,
        status: 'pending_verification',
        is_owned_by_current_business: false,
        permissions: { can_manage: false, can_edit: false, can_preview: false },
      },
    });
  }

  const rewardMatch = rawValue.match(/^LOYALTYREWARD:([A-F0-9]{32})$/i);
  if (rewardMatch?.[1]) {
    return res.json({
      success: true,
      data: {
        qr_type: 'loyalty_reward',
        reward_token: rewardMatch[1].toUpperCase(),
        reward_claim: true,
        title: 'Loyalty reward claim',
        status: 'pending_verification',
        is_owned_by_current_business: false,
        permissions: { can_manage: false, can_edit: false, can_preview: false },
      },
    });
  }

  const isHttp = /^https?:\/\//i.test(rawValue);
  return res.json({
    success: true,
    data: {
      qr_type: isHttp ? 'external_url' : 'text',
      public_id: null,
      destination: rawValue,
      is_safe_url: isHttp,
      is_owned_by_current_business: false,
      permissions: { can_manage: false, can_edit: false, can_preview: false },
    },
  });
};

export const saveScanHistory = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) {
    return res.status(404).json({ success: false, error: 'Business profile not found.' });
  }
  const qrType = cleanString(req.body?.qr_type || req.body?.qrType || 'external_url', 50);
  const publicId = cleanString(req.body?.public_id || req.body?.publicId, 100);
  const label = cleanString(req.body?.label, 140);
  const source = req.body?.source === 'gallery' ? 'gallery' : 'camera';
  const resultStatus = cleanString(req.body?.result_status || req.body?.resultStatus || 'resolved', 30);
  const isPrivateClaim = qrType === 'coupon_claim' || qrType === 'loyalty_reward';

  const id = randomUUID();
  const scannedAt = new Date().toISOString();
  await db.prepare(`
    INSERT INTO merchant_scan_history (id, user_id, business_id, qr_type, public_id, label, source, result_status, scanned_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, req.userId, business.id, qrType, isPrivateClaim ? '' : publicId, label, source, resultStatus, scannedAt);

  return res.status(201).json({
    success: true,
    data: { id, qr_type: qrType, public_id: publicId, label, source, result_status: resultStatus, scanned_at: scannedAt },
  });
};

export const getScanHistory = async (req, res, _next, db) => {
  const eligibility = await checkQrEligibility(db, req.userId).catch(() => ({ plan_id: 'free' }));
  const planId = eligibility?.plan_id || 'free';
  const maxRows = planId === 'free' ? 20 : planId === 'starter' ? 100 : planId === 'business' ? 1000 : 5000;
  const rawLimit = Number(req.query?.limit ?? maxRows);
  if (!Number.isSafeInteger(rawLimit) || rawLimit < 1) {
    return res.status(400).json({ success: false, code: 'INVALID_LIMIT', error: 'Limit must be a positive integer.' });
  }
  const requestedLimit = Math.min(maxRows, rawLimit);

  const rows = await db.prepare(`
    SELECT id, qr_type AS qrType, public_id AS publicId, label, source, result_status AS resultStatus, scanned_at AS scannedAt
    FROM merchant_scan_history
    WHERE user_id = ?
    ORDER BY scanned_at DESC
    LIMIT ?
  `).all(req.userId, requestedLimit);

  return res.json({
    success: true,
    data: {
      items: rows,
      total: rows.length,
      plan_limit: planId === 'enterprise' ? null : maxRows,
    },
  });
};

export const deleteScanHistoryItem = async (req, res, _next, db) => {
  await db.prepare('DELETE FROM merchant_scan_history WHERE id = ? AND user_id = ?').run(req.params.id, req.userId);
  return res.json({ success: true, message: 'History entry removed.' });
};

export const clearScanHistory = async (req, res, _next, db) => {
  await db.prepare('DELETE FROM merchant_scan_history WHERE user_id = ?').run(req.userId);
  return res.json({ success: true, message: 'Scan history cleared.' });
};
