import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { cleanString } from '../../utils/helpers.js';
import { findRewardAccess } from './rewardAccessController.js';

const CLAIM_TOKEN_PATTERN = /^[A-F0-9]{32}$/;

function hashClaimToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

function getExpiryMs(value) {
  const text = String(value || '').trim();
  if (!text) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return Date.parse(`${text}T23:59:59.999Z`);
  return Date.parse(text);
}

function isExpired(value) {
  const expiry = getExpiryMs(value);
  return expiry !== null && (!Number.isFinite(expiry) || expiry <= Date.now());
}

export const claimCustomerCoupon = async (req, res, _next, db) => {
  const accessToken = String(req.get('x-loyalty-access') || '').trim();
  const access = await findRewardAccess(db, accessToken);
  if (!access) return res.status(404).json({ success: false, code: 'REWARD_CARD_UNAVAILABLE', error: 'This rewards link is invalid or expired.' });

  const couponId = cleanString(req.params.couponId, 80);
  const now = new Date().toISOString();
  await db.exec('BEGIN IMMEDIATE');
  try {
    const member = await db.prepare(`
      SELECT id FROM loyalty_memberships
      WHERE id = ? AND business_id = ? AND status = 'active'
      ${db.isPostgres ? 'FOR UPDATE' : ''}
    `).get(access.membershipId, access.businessId);
    if (!member) {
      await db.exec('ROLLBACK');
      return res.status(404).json({ success: false, error: 'Active rewards member not found.' });
    }

    const coupon = await db.prepare(`
      SELECT * FROM coupons
      WHERE id = ? AND business_id = ? AND is_active = 1
        AND COALESCE(status, 'active') = 'active'
      ${db.isPostgres ? 'FOR UPDATE' : ''}
    `).get(couponId, access.businessId);
    if (!coupon) {
      await db.exec('ROLLBACK');
      return res.status(404).json({ success: false, error: 'This coupon is no longer available.' });
    }
    if (isExpired(coupon.expires_at)) {
      await db.exec('ROLLBACK');
      return res.status(410).json({ success: false, code: 'COUPON_EXPIRED', error: 'This coupon has expired.' });
    }

    const previousClaim = await db.prepare(`
      SELECT id, claim_status AS claimStatus, claimed_at AS claimedAt,
             expires_at AS expiresAt, redeemed_at AS redeemedAt
      FROM coupon_claims
      WHERE membership_id = ? AND coupon_id = ?
      ORDER BY claimed_at DESC LIMIT 1
      ${db.isPostgres ? 'FOR UPDATE' : ''}
    `).get(member.id, coupon.id);
    if (previousClaim?.claimStatus === 'redeemed') {
      await db.exec('ROLLBACK');
      return res.status(409).json({ success: false, code: 'COUPON_ALREADY_USED', error: 'This coupon has already been used on this rewards card.' });
    }
    if (previousClaim?.claimStatus === 'claimed' && !isExpired(previousClaim.expiresAt)) {
      await db.exec('COMMIT');
      return res.json({ success: true, message: 'Coupon is already saved.', data: { claimId: previousClaim.id, claimStatus: previousClaim.claimStatus, claimedAt: previousClaim.claimedAt, expiresAt: previousClaim.expiresAt } });
    }
    if (previousClaim?.claimStatus === 'claimed') {
      await db.prepare("UPDATE coupon_claims SET claim_status = 'expired' WHERE id = ?").run(previousClaim.id);
    }

    const incremented = await db.prepare(`
      UPDATE coupons SET total_claimed = total_claimed + 1
      WHERE id = ? AND business_id = ? AND is_active = 1
        AND COALESCE(status, 'active') = 'active' AND total_claimed < claim_limit
      RETURNING total_claimed AS totalClaimed
    `).get(coupon.id, access.businessId);
    if (!incremented) {
      await db.exec('ROLLBACK');
      return res.status(409).json({ success: false, code: 'COUPON_CLAIM_LIMIT_REACHED', error: 'This coupon has reached its claim limit.' });
    }

    const claimId = randomUUID();
    const snapshot = JSON.stringify({
      name: coupon.name,
      code: coupon.code,
      discount_type: coupon.discount_type,
      discount_value: Number(coupon.discount_value || 0),
      minimum_purchase: Number(coupon.minimum_purchase || 0),
      maximum_discount: Number(coupon.maximum_discount || 0),
      terms: coupon.terms || '',
    });
    await db.prepare(`
      INSERT INTO coupon_claims
        (id, coupon_id, business_id, membership_id, claim_token_hash, claim_status, rules_snapshot, claimed_at, expires_at)
      VALUES (?, ?, ?, ?, ?, 'claimed', ?, ?, ?)
    `).run(claimId, coupon.id, access.businessId, member.id, hashClaimToken(randomBytes(16).toString('hex').toUpperCase()), snapshot, now, coupon.expires_at || '');
    await db.exec('COMMIT');

    return res.status(201).json({
      success: true,
      message: 'Coupon saved to your rewards card.',
      data: {
        claimId,
        couponId: coupon.id,
        claimStatus: 'claimed',
        claimedAt: now,
        expiresAt: coupon.expires_at || '',
      },
    });
  } catch (error) {
    await db.exec('ROLLBACK').catch(() => {});
    throw error;
  }
};

export const issueCustomerCouponToken = async (req, res, _next, db) => {
  const accessToken = String(req.get('x-loyalty-access') || '').trim();
  const access = await findRewardAccess(db, accessToken);
  if (!access) return res.status(404).json({ success: false, code: 'REWARD_CARD_UNAVAILABLE', error: 'This rewards link is invalid or expired.' });

  const claimId = cleanString(req.params.claimId, 80);
  const now = new Date().toISOString();
  await db.exec('BEGIN IMMEDIATE');
  try {
    const claim = await db.prepare(`
      SELECT cc.id, cc.claim_status AS claimStatus, cc.expires_at AS expiresAt,
             c.is_active AS couponActive, c.status AS couponStatus,
             c.expires_at AS couponExpiresAt, c.used_count AS usedCount,
             c.max_redemptions AS maxRedemptions
      FROM coupon_claims cc
      JOIN coupons c ON c.id = cc.coupon_id AND c.business_id = cc.business_id
      WHERE cc.id = ? AND cc.membership_id = ? AND cc.business_id = ?
      ${db.isPostgres ? 'FOR UPDATE' : ''}
    `).get(claimId, access.membershipId, access.businessId);
    if (!claim) {
      await db.exec('ROLLBACK');
      return res.status(404).json({ success: false, error: 'Saved coupon not found.' });
    }
    if (claim.claimStatus !== 'claimed' || !claim.couponActive || (claim.couponStatus && claim.couponStatus !== 'active')) {
      await db.exec('ROLLBACK');
      return res.status(409).json({ success: false, code: 'COUPON_NOT_REDEEMABLE', error: 'This saved coupon cannot be redeemed.' });
    }
    if (isExpired(claim.expiresAt) || isExpired(claim.couponExpiresAt)) {
      await db.prepare("UPDATE coupon_claims SET claim_status = 'expired' WHERE id = ?").run(claim.id);
      await db.exec('COMMIT');
      return res.status(410).json({ success: false, code: 'COUPON_EXPIRED', error: 'This saved coupon has expired.' });
    }
    if (Number(claim.usedCount) >= Number(claim.maxRedemptions)) {
      await db.exec('ROLLBACK');
      return res.status(409).json({ success: false, code: 'COUPON_REDEMPTION_LIMIT_REACHED', error: 'This coupon has no redemptions remaining.' });
    }

    const token = randomBytes(16).toString('hex').toUpperCase();
    await db.prepare('UPDATE coupon_claims SET claim_token_hash = ? WHERE id = ?')
      .run(hashClaimToken(token), claim.id);
    await db.exec('COMMIT');
    return res.json({ success: true, data: { claimToken: token, format: `COUPONCLAIM:${token}`, expiresAt: claim.expiresAt } });
  } catch (error) {
    await db.exec('ROLLBACK').catch(() => {});
    throw error;
  }
};

export function isValidCustomerClaimToken(token) {
  return CLAIM_TOKEN_PATTERN.test(token);
}

export function hashCustomerClaimToken(token) {
  return hashClaimToken(token);
}

export function customerClaimExpiryExpired(value) {
  return isExpired(value);
}
