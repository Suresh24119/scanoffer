import { randomUUID } from 'node:crypto';
import { cleanString } from '../../utils/helpers.js';
import { getPublicQrUrl } from '../../utils/publicQrUrl.js';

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
  const claimLimit = Math.max(maxRedemptions, Number(req.body?.claim_limit ?? maxRedemptions));
  const minimumPurchase = Math.max(0, Number(req.body?.minimum_purchase ?? 0));
  const maximumDiscount = Math.max(0, Number(req.body?.maximum_discount ?? 0));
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
  if (!Number.isFinite(discountValue) || discountValue <= 0 || (discountType === 'percentage' && discountValue > 100) || (discountType === 'flat' && discountValue > 10_000_000)) {
    return res.status(400).json({ error: discountType === 'percentage' ? 'Percentage discount must be from 0.01 to 100.' : 'Flat discount must be a valid positive amount.' });
  }
  if (!Number.isInteger(maxRedemptions) || maxRedemptions < 1 || maxRedemptions > 1_000_000) {
    return res.status(400).json({ error: 'Maximum redemptions must be an integer from 1 to 1,000,000.' });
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
  const rawPurchaseAmount = req.body?.purchaseAmount ?? req.body?.purchase_amount ?? req.body?.order_amount;
  const purchaseAmount = Number(rawPurchaseAmount);
  const idempotencyKey = cleanString(req.get('idempotency-key') || req.body?.idempotency_key, 100);

  if (!code) return res.status(400).json({ error: 'Coupon code is required.' });
  if (!Number.isFinite(purchaseAmount) || purchaseAmount <= 0 || purchaseAmount > 100_000_000) {
    return res.status(400).json({ error: 'Enter a valid purchase amount greater than zero.' });
  }

  if (idempotencyKey) {
    const existing = await db.prepare(`
      SELECT id AS redemption_id, order_amount, discount_amount, final_amount, redeemed_at
      FROM coupon_redemptions WHERE business_id = ? AND idempotency_key = ?
    `).get(business.id, idempotencyKey);
    if (existing) {
      return res.json({
        success: true,
        message: `Coupon ${code} already redeemed for this request.`,
        data: { ...existing, code, status: 'redeemed', idempotent: true },
      });
    }
  }

  const coupon = await db.prepare('SELECT * FROM coupons WHERE business_id = ? AND UPPER(code) = ? AND is_active = 1')
    .get(business.id, code);
  if (!coupon) return res.status(404).json({ error: 'Active coupon not found.' });

  if (coupon.expires_at) {
    const expiryMs = parseCouponExpiry(coupon.expires_at);
    if (!Number.isFinite(expiryMs) || expiryMs <= Date.now()) {
      return res.status(410).json({ error: 'This coupon has expired.' });
    }
  }

  if (coupon.used_count >= coupon.max_redemptions) {
    return res.status(409).json({ error: 'Coupon redemption limit reached.' });
  }

  // Keep the capacity check and increment in one SQLite write. Concurrent
  // requests for the last redemption can no longer both pass a read-then-write check.
  const redeemed = await db.prepare(`
    UPDATE coupons
    SET used_count = used_count + 1
    WHERE id = ? AND business_id = ? AND is_active = 1 AND used_count < max_redemptions
    RETURNING used_count AS usedCount
  `).get(coupon.id, business.id);
  if (!redeemed) {
    return res.status(409).json({ error: 'Coupon redemption limit reached.' });
  }

  const discountAmount = coupon.discount_type === 'percentage'
    ? Math.round((purchaseAmount * coupon.discount_value) / 100)
    : Math.min(purchaseAmount, coupon.discount_value);
  const finalAmount = Math.max(0, purchaseAmount - discountAmount);
  const redemptionId = randomUUID();
  const redeemedAt = new Date().toISOString();

  await db.prepare(`
    INSERT INTO coupon_redemptions (id, coupon_id, business_id, redeemed_by, order_amount, discount_amount, final_amount, idempotency_key, redeemed_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(redemptionId, coupon.id, business.id, req.userId, purchaseAmount, discountAmount, finalAmount, idempotencyKey || redemptionId, redeemedAt);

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
};

export const verifyCoupon = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });

  const token = cleanString(req.body?.coupon_token || req.body?.code || req.body?.redemption_code, 40).toUpperCase();
  if (!token) {
    return res.status(400).json({ success: false, code: 'INVALID_COUPON_TOKEN', error: 'Coupon token or code is required.' });
  }

  const coupon = await db.prepare('SELECT * FROM coupons WHERE business_id = ? AND UPPER(code) = ?').get(business.id, token);
  if (!coupon) {
    return res.status(404).json({ success: false, code: 'COUPON_NOT_FOUND', error: 'No matching coupon found for your business.' });
  }

  let status = 'valid';
  if (!coupon.is_active) status = 'inactive';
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
  await db.prepare('UPDATE coupons SET status = ?, is_active = ? WHERE id = ? AND business_id = ?').run(status, isActive, req.params.id, business.id);
  return res.json({ success: true, data: { id: req.params.id, status, isActive: Boolean(isActive) } });
};

export const publishCoupon = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ error: 'Business profile not found.' });
  await db.prepare("UPDATE coupons SET status = 'active', is_active = 1 WHERE id = ? AND business_id = ?").run(req.params.id, business.id);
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
  const discountType = coupon?.discount_type || (req.body?.discount_type === 'fixed' || req.body?.discount_type === 'flat' ? 'flat' : 'percentage');
  const discountValue = Number(coupon?.discount_value ?? req.body?.discount_value ?? 0);
  const minPurchase = Number(coupon?.minimum_purchase ?? req.body?.minimum_purchase ?? 0);
  const maxDiscount = Number(coupon?.maximum_discount ?? req.body?.maximum_discount ?? 0);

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
