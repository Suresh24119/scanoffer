import { randomUUID } from 'node:crypto';
import { cleanString } from '../../utils/helpers.js';
import { getPublicQrUrl } from '../../utils/publicQrUrl.js';
import { customerClaimExpiryExpired, hashCustomerClaimToken, isValidCustomerClaimToken } from '../loyalty/customerCouponController.js';

function parseCouponExpiry(value) {
  const text = String(value || '').trim();
  if (!text) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    const startOfDay = Date.parse(`${text}T00:00:00.000Z`);
    if (!Number.isFinite(startOfDay) || new Date(startOfDay).toISOString().slice(0, 10) !== text) return NaN;
    return startOfDay + 86_400_000 - 1;
  }
  return Date.parse(text);
}

export const listCoupons = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const rows = await db.prepare(`
    SELECT id, offer_id AS offerId, name, code, description, discount_type AS discountType,
           discount_value AS discountValue, minimum_purchase AS minimumPurchase,
           maximum_discount AS maximumDiscount, max_redemptions AS maxRedemptions,
           claim_limit AS claimLimit, total_claimed AS totalClaimed,
           used_count AS usedCount, expires_at AS expiresAt, is_active AS isActive,
           COALESCE(NULLIF(status, ''), CASE WHEN is_active = 1 THEN 'active' ELSE 'paused' END) AS status,
           terms, created_at AS createdAt
    FROM coupons
    WHERE business_id = ? AND COALESCE(status, 'active') != 'archived'
    ORDER BY created_at DESC
  `).all(business.id);

  return res.json({
    success: true,
    data: rows.map((r) => ({ ...r, isActive: Boolean(r.isActive) })),
  });
};

export const getCouponDashboard = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const stats = await db.prepare(`
    SELECT
      SUM(CASE WHEN COALESCE(status, 'active') = 'active' AND is_active = 1 THEN 1 ELSE 0 END) AS activeCoupons,
      COALESCE(SUM(total_claimed), 0) AS totalClaimed,
      COALESCE(SUM(used_count), 0) AS totalRedeemed
    FROM coupons WHERE business_id = ? AND COALESCE(status, 'active') != 'archived'
  `).get(business.id);

  return res.json({
    success: true,
    data: {
      active: Number(stats?.activeCoupons ?? stats?.activecoupons ?? 0),
      claimed: Number(stats?.totalClaimed ?? stats?.totalclaimed ?? 0),
      redeemed: Number(stats?.totalRedeemed ?? stats?.totalredeemed ?? 0),
    },
  });
};

export const createCoupon = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const code = cleanString(req.body?.code, 32).toUpperCase();
  if (!/^[A-Z0-9_-]{3,32}$/.test(code)) {
    return res.status(400).json({ error: 'Coupon code must be 3–32 letters, numbers, hyphens, or underscores.' });
  }

  const discountType = req.body?.discountType ?? req.body?.discount_type ?? 'percentage';
  const discountValue = Number(req.body?.discountValue ?? req.body?.discount_value ?? 10);
  const maxRedemptions = Number(req.body?.maxRedemptions ?? req.body?.redemption_limit ?? req.body?.claim_limit ?? 100);
  const claimLimit = Number(req.body?.claim_limit ?? maxRedemptions);
  const minimumPurchase = Number(req.body?.minimum_purchase ?? 0);
  const maximumDiscount = Number(req.body?.maximum_discount ?? 0);
  const name = cleanString(req.body?.name || code, 140);
  const description = cleanString(req.body?.description || '', 400);
  const terms = cleanString(req.body?.terms || '', 500);
  const status = ['draft', 'active', 'paused'].includes(req.body?.status) ? req.body.status : 'active';
  const isActive = status === 'active' ? 1 : 0;
  const rawExpiry = cleanString(req.body?.expiresAt ?? req.body?.expires_at, 40);
  const offerId = cleanString(req.body?.offerId, 80);

  if (discountType !== 'flat' && discountType !== 'fixed' && discountType !== 'percentage') {
    return res.status(400).json({ error: 'Discount type must be percentage or flat.' });
  }
  const normalizedType = discountType === 'fixed' ? 'flat' : discountType;
  if (!Number.isFinite(discountValue) || discountValue <= 0 || (normalizedType === 'percentage' && discountValue > 100) || (normalizedType === 'flat' && discountValue > 10_000_000)) {
    return res.status(400).json({ error: normalizedType === 'percentage' ? 'Percentage discount must be from 0.01 to 100.' : 'Flat discount must be a valid positive amount.' });
  }
  if (!Number.isInteger(maxRedemptions) || maxRedemptions < 1 || maxRedemptions > 1_000_000) {
    return res.status(400).json({ error: 'Maximum redemptions must be an integer from 1 to 1,000,000.' });
  }
  if (!Number.isInteger(claimLimit) || claimLimit < maxRedemptions || claimLimit > 1_000_000) {
    return res.status(400).json({ error: 'Claim limit must be an integer greater than or equal to the redemption limit.' });
  }
  if (!Number.isFinite(minimumPurchase) || minimumPurchase < 0 || minimumPurchase > 100_000_000) {
    return res.status(400).json({ error: 'Minimum purchase must be a valid non-negative amount.' });
  }
  if (!Number.isFinite(maximumDiscount) || maximumDiscount < 0 || maximumDiscount > 10_000_000) {
    return res.status(400).json({ error: 'Maximum discount must be a valid non-negative amount.' });
  }

  let expiresAt = '';
  if (rawExpiry) {
    const expiryMs = parseCouponExpiry(rawExpiry);
    if (!Number.isFinite(expiryMs) || expiryMs <= Date.now()) {
      return res.status(400).json({ error: 'Expiry must be a valid future date or timestamp.' });
    }
    expiresAt = new Date(expiryMs).toISOString();
  }

  if (offerId) {
    const offer = await db.prepare('SELECT id FROM offers WHERE id = ? AND business_id = ?').get(offerId, business.id);
    if (!offer) return res.status(400).json({ error: 'Offer does not belong to this business.' });
  }
  const existing = await db.prepare('SELECT id FROM coupons WHERE business_id = ? AND UPPER(code) = ?').get(business.id, code);
  if (existing) return res.status(409).json({ error: 'A coupon with this code already exists.' });

  const id = randomUUID();
  const createdAt = new Date().toISOString();

  await db.prepare(`
    INSERT INTO coupons (id, business_id, offer_id, name, code, description, discount_type, discount_value, minimum_purchase, maximum_discount, max_redemptions, claim_limit, total_claimed, used_count, expires_at, is_active, status, terms, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?, ?)
  `).run(id, business.id, offerId, name, code, description, normalizedType, discountValue, minimumPurchase, maximumDiscount, maxRedemptions, claimLimit, expiresAt, isActive, status, terms, createdAt);

  return res.status(201).json({
    success: true,
    data: { id, name, code, discountType: normalizedType, discountValue, minimumPurchase, maximumDiscount, maxRedemptions, claimLimit, usedCount: 0, expiresAt, isActive: Boolean(isActive), status, createdAt },
  });
};

export const redeemCoupon = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });

  const code = cleanString(req.body?.code || req.body?.redemption_code || req.body?.coupon_token, 40).toUpperCase();
  const isClaimToken = req.body?.is_claim_token === true;
  const rawPurchaseAmount = req.body?.purchaseAmount ?? req.body?.purchase_amount ?? req.body?.order_amount;
  const purchaseAmount = Number(rawPurchaseAmount);
  const idempotencyKey = cleanString(req.get('idempotency-key') || req.body?.idempotency_key, 100);

  if (!code) return res.status(400).json({ error: 'Coupon code is required.' });
  if (!Number.isFinite(purchaseAmount) || purchaseAmount <= 0 || purchaseAmount > 100_000_000) {
    return res.status(400).json({ error: 'Enter a valid purchase amount greater than zero.' });
  }

  await db.exec('BEGIN IMMEDIATE');
  try {
  let couponClaim = null;
  if (isClaimToken) {
    if (!isValidCustomerClaimToken(code)) {
      await db.exec('ROLLBACK');
      return res.status(400).json({ success: false, code: 'INVALID_COUPON_CLAIM', error: 'Coupon claim QR is invalid.' });
    }
    couponClaim = await db.prepare(`
      SELECT cc.id AS claimId, cc.claim_status AS claimStatus,
             cc.expires_at AS claimExpiresAt, c.*
      FROM coupon_claims cc
      JOIN coupons c ON c.id = cc.coupon_id AND c.business_id = cc.business_id
      WHERE cc.claim_token_hash = ? AND cc.business_id = ?
      ${db.isPostgres ? 'FOR UPDATE' : ''}
    `).get(hashCustomerClaimToken(code), business.id);
    if (!couponClaim) {
      await db.exec('ROLLBACK');
      return res.status(404).json({ success: false, code: 'COUPON_CLAIM_NOT_FOUND', error: 'This coupon claim is invalid or has been replaced.' });
    }
  }
  const couponCode = couponClaim?.code || code;

  if (idempotencyKey) {
    const existing = await db.prepare(`
      SELECT r.id AS redemption_id, r.order_amount, r.discount_amount, r.final_amount,
             r.redeemed_at, c.code
      FROM coupon_redemptions r JOIN coupons c ON c.id = r.coupon_id
      WHERE r.business_id = ? AND r.idempotency_key = ?
    `).get(business.id, idempotencyKey);
    if (existing) {
      if (existing.code !== couponCode || Number(existing.order_amount) !== purchaseAmount) {
        await db.exec('COMMIT');
        return res.status(409).json({ success: false, code: 'IDEMPOTENCY_KEY_REUSED', error: 'This idempotency key was already used for a different coupon or purchase amount.' });
      }
      await db.exec('COMMIT');
      return res.json({
        success: true,
        message: `Coupon ${couponCode} already redeemed for this request.`,
        data: { ...existing, code: couponCode, status: 'redeemed', idempotent: true },
      });
    }
  }

  if (couponClaim && couponClaim.claimStatus !== 'claimed') {
    await db.exec('ROLLBACK');
    return res.status(409).json({ success: false, code: couponClaim.claimStatus === 'redeemed' ? 'COUPON_ALREADY_REDEEMED' : 'COUPON_CLAIM_NOT_ACTIVE', error: 'This coupon claim is no longer active.' });
  }
  if (couponClaim && customerClaimExpiryExpired(couponClaim.claimExpiresAt)) {
    await db.prepare("UPDATE coupon_claims SET claim_status = 'expired' WHERE id = ?").run(couponClaim.claimId);
    await db.exec('COMMIT');
    return res.status(410).json({ success: false, code: 'COUPON_EXPIRED', error: 'This coupon claim has expired.' });
  }

  const coupon = couponClaim || await db.prepare(`SELECT * FROM coupons WHERE business_id = ? AND UPPER(code) = ? AND is_active = 1 AND COALESCE(status, 'active') = 'active' ${db.isPostgres ? 'FOR UPDATE' : ''}`)
    .get(business.id, code);
  if (!coupon) {
    await db.exec('COMMIT');
    return res.status(404).json({ error: 'Active coupon not found.' });
  }
  if (!coupon.is_active || (coupon.status && coupon.status !== 'active')) {
    await db.exec('ROLLBACK');
    return res.status(409).json({ success: false, code: 'COUPON_INACTIVE', error: 'This coupon is no longer active.' });
  }

  if (coupon.expires_at) {
    const expiryMs = parseCouponExpiry(coupon.expires_at);
    if (!Number.isFinite(expiryMs) || expiryMs <= Date.now()) {
      await db.exec('COMMIT');
      return res.status(410).json({ error: 'This coupon has expired.' });
    }
  }

  const minimumPurchase = Number(coupon.minimum_purchase || 0);
  if (purchaseAmount < minimumPurchase) {
    await db.exec('COMMIT');
    return res.status(409).json({ success: false, code: 'COUPON_MINIMUM_NOT_MET', error: `Minimum purchase ₹${minimumPurchase} is required.` });
  }

  if (coupon.used_count >= coupon.max_redemptions) {
    await db.exec('COMMIT');
    return res.status(409).json({ error: 'Coupon redemption limit reached.' });
  }

  // Keep the capacity check and increment in one SQLite write. Concurrent
  // requests for the last redemption can no longer both pass a read-then-write check.
  const redeemed = await db.prepare(`
    UPDATE coupons
    SET used_count = used_count + 1
      WHERE id = ? AND business_id = ? AND is_active = 1 AND COALESCE(status, 'active') = 'active' AND used_count < max_redemptions
    RETURNING used_count AS usedCount
  `).get(coupon.id, business.id);
  if (!redeemed) {
    await db.exec('COMMIT');
    return res.status(409).json({ error: 'Coupon redemption limit reached.' });
  }

  let discountAmount = coupon.discount_type === 'percentage'
    ? Math.round(((purchaseAmount * coupon.discount_value) / 100) * 100) / 100
    : Math.min(purchaseAmount, coupon.discount_value);
  const maximumDiscount = Number(coupon.maximum_discount || 0);
  if (maximumDiscount > 0) discountAmount = Math.min(discountAmount, maximumDiscount);
  discountAmount = Math.min(purchaseAmount, Math.max(0, discountAmount));
  const finalAmount = Math.max(0, purchaseAmount - discountAmount);
  const redemptionId = randomUUID();
  const redeemedAt = new Date().toISOString();

  await db.prepare(`
    INSERT INTO coupon_redemptions (id, coupon_id, business_id, redeemed_by, order_amount, discount_amount, final_amount, idempotency_key, redeemed_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(redemptionId, coupon.id, business.id, req.userId, purchaseAmount, discountAmount, finalAmount, idempotencyKey || redemptionId, redeemedAt);
  if (couponClaim) {
    const claimUpdate = await db.prepare(`
      UPDATE coupon_claims SET claim_status = 'redeemed', redeemed_at = ?
      WHERE id = ? AND claim_status = 'claimed'
    `).run(redeemedAt, couponClaim.claimId);
    if (!claimUpdate.changes) {
      await db.exec('ROLLBACK');
      return res.status(409).json({ success: false, code: 'COUPON_ALREADY_REDEEMED', error: 'This coupon claim was already used.' });
    }
  }
  await db.exec('COMMIT');

  return res.json({
    success: true,
    message: `Coupon ${coupon.code} redeemed!`,
    data: {
      redemption_id: redemptionId,
      code: coupon.code,
      purchaseAmount,
      order_amount: purchaseAmount,
      discountAmount,
      discount_amount: discountAmount,
      finalAmount,
      final_amount: finalAmount,
      status: 'redeemed',
      usedCount: Number(redeemed.usedCount),
      used_count: Number(redeemed.usedCount),
    },
  });
  } catch (error) {
    await db.exec('ROLLBACK').catch(() => {});
    throw error;
  }
};

export const verifyCoupon = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });

  const token = cleanString(req.body?.coupon_token || req.body?.code || req.body?.redemption_code, 40).toUpperCase();
  const isClaimToken = req.body?.is_claim_token === true;
  if (!token) {
    return res.status(400).json({ success: false, code: 'INVALID_COUPON_TOKEN', error: 'Coupon token or code is required.' });
  }

  if (isClaimToken && !isValidCustomerClaimToken(token)) {
    return res.status(400).json({ success: false, code: 'INVALID_COUPON_CLAIM', error: 'Coupon claim QR is invalid.' });
  }
  const couponClaim = isClaimToken
    ? await db.prepare(`
      SELECT cc.id AS claimId, cc.claim_status AS claimStatus,
             cc.expires_at AS claimExpiresAt, c.*
      FROM coupon_claims cc
      JOIN coupons c ON c.id = cc.coupon_id AND c.business_id = cc.business_id
      WHERE cc.claim_token_hash = ? AND cc.business_id = ?
    `).get(hashCustomerClaimToken(token), business.id)
    : null;
  const coupon = isClaimToken
    ? couponClaim
    : await db.prepare('SELECT * FROM coupons WHERE business_id = ? AND UPPER(code) = ?').get(business.id, token);
  if (!coupon) {
    return res.status(404).json({ success: false, code: isClaimToken ? 'COUPON_CLAIM_NOT_FOUND' : 'COUPON_NOT_FOUND', error: isClaimToken ? 'This coupon claim is invalid or has been replaced.' : 'No matching coupon found for your business.' });
  }

  let status = 'valid';
  if (couponClaim && couponClaim.claimStatus !== 'claimed') status = couponClaim.claimStatus === 'redeemed' ? 'already_redeemed' : couponClaim.claimStatus === 'expired' ? 'expired' : 'inactive';
  else if (couponClaim && customerClaimExpiryExpired(couponClaim.claimExpiresAt)) status = 'expired';
  else if (!coupon.is_active || (coupon.status && coupon.status !== 'active')) status = 'inactive';
  else if (coupon.expires_at) {
    const expiryMs = parseCouponExpiry(coupon.expires_at);
    if (!Number.isFinite(expiryMs) || expiryMs <= Date.now()) status = 'expired';
  }
  if (status === 'valid' && coupon.used_count >= coupon.max_redemptions) {
    status = 'already_redeemed';
  }

  return res.json({
    success: true,
    data: {
      coupon_id: coupon.id,
      code: coupon.code,
      title: `Coupon ${coupon.code}`,
      discount_type: coupon.discount_type,
      discount_value: Number(coupon.discount_value),
      status,
      usage_limit: Number(coupon.max_redemptions),
      used_count: Number(coupon.used_count),
      can_redeem: status === 'valid',
      expires_at: coupon.expires_at || null,
      claim_id: couponClaim?.claimId,
      claim_token: isClaimToken ? token : undefined,
    },
  });
};

export const getCouponRedemptions = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });

  const rows = await db.prepare(`
    SELECT r.id, r.coupon_id AS couponId, c.code, r.order_amount AS orderAmount,
           r.discount_amount AS discountAmount, r.final_amount AS finalAmount, r.redeemed_at AS redeemedAt
    FROM coupon_redemptions r
    JOIN coupons c ON c.id = r.coupon_id
    WHERE r.business_id = ?
    ORDER BY r.redeemed_at DESC
    LIMIT 100
  `).all(business.id);

  return res.json({ success: true, data: rows });
};

export const getCouponRedemptionDetail = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });

  const row = await db.prepare(`
    SELECT r.id, r.coupon_id AS couponId, c.code, c.discount_type AS discountType, c.discount_value AS discountValue,
           r.order_amount AS orderAmount, r.discount_amount AS discountAmount, r.final_amount AS finalAmount,
           r.redeemed_at AS redeemedAt
    FROM coupon_redemptions r
    JOIN coupons c ON c.id = r.coupon_id
    WHERE r.id = ? AND r.business_id = ?
  `).get(req.params.id, business.id);
  if (!row) return res.status(404).json({ success: false, error: 'Redemption record not found.' });
  return res.json({ success: true, data: row });
};

export const updateCouponStatus = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });
  const status = ['active', 'paused', 'draft', 'archived'].includes(req.body?.status) ? req.body.status : 'active';
  const isActive = status === 'active' ? 1 : 0;
  const result = await db.prepare('UPDATE coupons SET status = ?, is_active = ? WHERE id = ? AND business_id = ?').run(status, isActive, req.params.id, business.id);
  if (!result.changes) return res.status(404).json({ success: false, error: 'Coupon not found.' });
  return res.json({ success: true, data: { id: req.params.id, status, isActive: Boolean(isActive) } });
};

export const publishCoupon = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });
  const result = await db.prepare("UPDATE coupons SET status = 'active', is_active = 1 WHERE id = ? AND business_id = ?").run(req.params.id, business.id);
  if (!result.changes) return res.status(404).json({ success: false, error: 'Coupon not found.' });
  return res.json({ success: true, message: 'Coupon published successfully', data: { coupon_id: req.params.id, status: 'active', can_claim: true } });
};

export const linkCouponToQr = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });
  const qrId = cleanString(req.body?.qr_id || req.body?.qrId, 80);
  const coupon = await db.prepare('SELECT id FROM coupons WHERE id = ? AND business_id = ?').get(req.params.id, business.id);
  const qr = await db.prepare('SELECT id, slug FROM qr_codes WHERE id = ? AND business_id = ?').get(qrId, business.id);
  if (!coupon || !qr) return res.status(404).json({ success: false, error: 'Coupon or QR code not found.' });

  await db.prepare(`
    INSERT INTO coupon_qr_links (id, coupon_id, qr_code_id, is_active, created_at)
    VALUES (?, ?, ?, 1, ?)
    ON CONFLICT(coupon_id, qr_code_id) DO UPDATE SET is_active = 1
  `).run(randomUUID(), coupon.id, qr.id, new Date().toISOString());

  return res.json({
    success: true,
    data: {
      coupon_id: coupon.id,
      qr_id: qr.id,
      permanent_url: getPublicQrUrl(qr.slug),
      additional_qr_quota_consumed: false,
    },
  });
};

export const calculateCouponDiscount = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });
  const orderAmount = Number(req.body?.order_amount ?? req.body?.orderAmount ?? 0);
  const couponId = cleanString(req.body?.coupon_id || req.body?.couponId, 80);
  const coupon = couponId ? await db.prepare('SELECT * FROM coupons WHERE id = ? AND business_id = ?').get(couponId, business.id) : null;
  if (!Number.isFinite(orderAmount) || orderAmount <= 0 || orderAmount > 100_000_000) {
    return res.status(400).json({ success: false, error: 'Enter a valid purchase amount greater than zero.' });
  }
  if (couponId && !coupon) return res.status(404).json({ success: false, error: 'Coupon not found.' });
  const discountType = coupon?.discount_type || (req.body?.discount_type === 'fixed' || req.body?.discount_type === 'flat' ? 'flat' : 'percentage');
  const discountValue = Number(coupon?.discount_value ?? req.body?.discount_value ?? 0);
  const minPurchase = Number(coupon?.minimum_purchase ?? req.body?.minimum_purchase ?? 0);
  const maxDiscount = Number(coupon?.maximum_discount ?? req.body?.maximum_discount ?? 0);

  if (![discountValue, minPurchase, maxDiscount].every(Number.isFinite) || discountValue < 0 || minPurchase < 0 || maxDiscount < 0) {
    return res.status(400).json({ success: false, error: 'Discount values must be valid non-negative amounts.' });
  }
  if (coupon && (!coupon.is_active || (coupon.status && coupon.status !== 'active'))) {
    return res.json({ success: true, data: { order_amount: orderAmount, discount_amount: 0, final_amount: orderAmount, currency: 'INR', eligible: false, reason: 'This coupon is not active.' } });
  }
  if (coupon?.expires_at) {
    const expiryMs = parseCouponExpiry(coupon.expires_at);
    if (!Number.isFinite(expiryMs) || expiryMs <= Date.now()) {
      return res.json({ success: true, data: { order_amount: orderAmount, discount_amount: 0, final_amount: orderAmount, currency: 'INR', eligible: false, reason: 'This coupon has expired.' } });
    }
  }

  if (orderAmount < minPurchase) {
    return res.json({
      success: true,
      data: { order_amount: orderAmount, discount_amount: 0, final_amount: orderAmount, currency: 'INR', eligible: false, reason: `Minimum purchase ₹${minPurchase} required.` },
    });
  }
  let discountAmount = discountType === 'percentage' ? Math.round(((orderAmount * discountValue) / 100) * 100) / 100 : Math.min(orderAmount, discountValue);
  if (maxDiscount > 0) discountAmount = Math.min(discountAmount, maxDiscount);
  discountAmount = Math.min(orderAmount, Math.max(0, discountAmount));
  return res.json({
    success: true,
    data: {
      order_amount: orderAmount,
      discount_amount: discountAmount,
      final_amount: Math.round((orderAmount - discountAmount) * 100) / 100,
      currency: 'INR',
      eligible: true,
    },
  });
};

export const listCouponClaims = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });
  const rows = await db.prepare(`
    SELECT id, claim_status AS claimStatus, claimed_at AS claimedAt, expires_at AS expiresAt, redeemed_at AS redeemedAt
    FROM coupon_claims WHERE coupon_id = ? AND business_id = ? ORDER BY claimed_at DESC LIMIT 100
  `).all(req.params.id, business.id);
  return res.json({ success: true, data: rows });
};
