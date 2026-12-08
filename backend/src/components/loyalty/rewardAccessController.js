import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { cleanString } from '../../utils/helpers.js';

const ACCESS_TOKEN_TTL_DAYS = 180;
const ACCESS_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

export async function findRewardAccess(db, token) {
  if (!ACCESS_TOKEN_PATTERN.test(token)) return null;
  return db.prepare(`
    SELECT m.id AS membershipId, m.business_id AS businessId, m.program_id AS programId,
           m.membership_number AS membershipNumber, m.available_points AS availablePoints,
           m.lifetime_earned_points AS lifetimeEarnedPoints,
           m.lifetime_qualifying_points AS lifetimeQualifyingPoints,
           m.membership_level AS membershipLevel, m.joined_at AS joinedAt,
           b.business_name AS businessName, p.name AS programName
    FROM loyalty_reward_access_tokens a
    JOIN loyalty_memberships m ON m.id = a.membership_id
    JOIN business_profiles b ON b.id = a.business_id AND b.id = m.business_id
    JOIN loyalty_programs p ON p.id = m.program_id AND p.business_id = b.id
    WHERE a.token_hash = ? AND a.revoked_at = '' AND a.expires_at > ?
      AND m.status = 'active' AND b.status = 'active'
    LIMIT 1
  `).get(hashToken(token), new Date().toISOString());
}

export const issueRewardAccess = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });

  const membershipId = cleanString(req.params.id, 80);
  const token = randomBytes(32).toString('base64url');
  const now = new Date();
  const createdAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + ACCESS_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000).toISOString();

  await db.exec('BEGIN IMMEDIATE');
  try {
    const membership = await db.prepare(`
      SELECT id FROM loyalty_memberships
      WHERE id = ? AND business_id = ? AND status = 'active'
      ${db.isPostgres ? 'FOR UPDATE' : ''}
    `).get(membershipId, business.id);
    if (!membership) {
      await db.exec('ROLLBACK');
      return res.status(404).json({ success: false, error: 'Active loyalty member not found.' });
    }

    await db.prepare(`
      UPDATE loyalty_reward_access_tokens
      SET revoked_at = ?
      WHERE membership_id = ? AND revoked_at = ''
    `).run(createdAt, membership.id);
    await db.prepare(`
      INSERT INTO loyalty_reward_access_tokens
        (id, membership_id, business_id, token_hash, expires_at, revoked_at, created_by, created_at)
      VALUES (?, ?, ?, ?, ?, '', ?, ?)
    `).run(randomUUID(), membership.id, business.id, hashToken(token), expiresAt, req.userId, createdAt);
    await db.exec('COMMIT');
  } catch (error) {
    await db.exec('ROLLBACK').catch(() => {});
    throw error;
  }

  return res.status(201).json({
    success: true,
    data: { access_token: token, expires_at: expiresAt },
  });
};

export const getCustomerRewards = async (req, res, _next, db) => {
  const token = String(req.get('x-loyalty-access') || '').trim();
  const access = await findRewardAccess(db, token);

  if (!access) {
    return res.status(404).json({ success: false, code: 'REWARD_CARD_UNAVAILABLE', error: 'This rewards link is invalid or expired.' });
  }

  const today = new Date().toISOString().slice(0, 10);
  const [rewards, transactions, redemptions, availableCoupons, savedCoupons] = await Promise.all([
    db.prepare(`
      SELECT id, name, reward_type AS rewardType, reward_value AS rewardValue,
             required_points AS requiredPoints, minimum_purchase AS minimumPurchase,
             stock_limit AS stockLimit, redeemed_count AS redeemedCount
      FROM loyalty_rewards
      WHERE business_id = ? AND program_id = ? AND is_active = 1
        AND (stock_limit IS NULL OR redeemed_count < stock_limit)
      ORDER BY required_points ASC, created_at DESC LIMIT 50
    `).all(access.businessId, access.programId),
    db.prepare(`
      SELECT id, transaction_type AS transactionType, points_change AS pointsChange,
             balance_after AS balanceAfter, created_at AS createdAt
      FROM loyalty_point_transactions
      WHERE membership_id = ?
      ORDER BY created_at DESC LIMIT 20
    `).all(access.membershipId),
    db.prepare(`
      SELECT r.id, r.points_used AS pointsUsed, r.created_at AS createdAt,
             rw.name AS rewardName
      FROM loyalty_redemptions r
      JOIN loyalty_rewards rw ON rw.id = r.reward_id
      WHERE r.membership_id = ?
      ORDER BY r.created_at DESC LIMIT 20
    `).all(access.membershipId),
    db.prepare(`
      SELECT id, name, code, description, discount_type AS discountType,
             discount_value AS discountValue, minimum_purchase AS minimumPurchase,
             maximum_discount AS maximumDiscount, expires_at AS expiresAt, terms
      FROM coupons
      WHERE business_id = ? AND is_active = 1 AND COALESCE(status, 'active') = 'active'
        AND total_claimed < claim_limit
        AND (expires_at = '' OR substr(expires_at, 1, 10) >= ?)
        AND NOT EXISTS (
          SELECT 1 FROM coupon_claims cc
          WHERE cc.coupon_id = coupons.id AND cc.membership_id = ?
            AND (cc.claim_status = 'redeemed' OR (
              cc.claim_status = 'claimed' AND (cc.expires_at = '' OR substr(cc.expires_at, 1, 10) >= ?)
            ))
        )
      ORDER BY created_at DESC LIMIT 50
    `).all(access.businessId, today, access.membershipId, today),
    db.prepare(`
      SELECT cc.id AS id, cc.id AS claimId, cc.claim_status AS claimStatus,
             cc.claimed_at AS claimedAt, cc.expires_at AS expiresAt,
             cc.redeemed_at AS redeemedAt, c.id AS couponId, c.name, c.code,
             c.description, c.discount_type AS discountType,
             c.discount_value AS discountValue, c.minimum_purchase AS minimumPurchase,
             c.maximum_discount AS maximumDiscount, c.terms
      FROM coupon_claims cc
      JOIN coupons c ON c.id = cc.coupon_id AND c.business_id = cc.business_id
      WHERE cc.membership_id = ?
      ORDER BY cc.claimed_at DESC LIMIT 50
    `).all(access.membershipId),
  ]);

  res.setHeader('Cache-Control', 'no-store');
  return res.json({
    success: true,
    data: {
      businessName: access.businessName,
      programName: access.programName,
      membership: {
        membershipNumber: access.membershipNumber,
        availablePoints: Number(access.availablePoints || 0),
        lifetimeEarnedPoints: Number(access.lifetimeEarnedPoints || 0),
        lifetimeQualifyingPoints: Number(access.lifetimeQualifyingPoints || 0),
        membershipLevel: access.membershipLevel,
        joinedAt: access.joinedAt,
      },
      rewards: rewards.map((reward) => ({
        ...reward,
        rewardValue: Number(reward.rewardValue || 0),
        requiredPoints: Number(reward.requiredPoints || 0),
        minimumPurchase: Number(reward.minimumPurchase || 0),
        stockLimit: reward.stockLimit === null ? null : Number(reward.stockLimit),
        redeemedCount: Number(reward.redeemedCount || 0),
      })),
      transactions: transactions.map((transaction) => ({
        ...transaction,
        pointsChange: Number(transaction.pointsChange || 0),
        balanceAfter: Number(transaction.balanceAfter || 0),
      })),
      redemptions: redemptions.map((redemption) => ({
        ...redemption,
        pointsUsed: Number(redemption.pointsUsed || 0),
      })),
      availableCoupons: availableCoupons.map((coupon) => ({
        ...coupon,
        discountValue: Number(coupon.discountValue || 0),
        minimumPurchase: Number(coupon.minimumPurchase || 0),
        maximumDiscount: Number(coupon.maximumDiscount || 0),
      })),
      savedCoupons: savedCoupons.map((coupon) => {
        const expiry = String(coupon.expiresAt || '').trim();
        const expiryMs = expiry ? Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(expiry) ? `${expiry}T23:59:59.999Z` : expiry) : null;
        const claimStatus = coupon.claimStatus === 'claimed' && expiryMs !== null && (!Number.isFinite(expiryMs) || expiryMs <= Date.now())
          ? 'expired'
          : coupon.claimStatus;
        return {
          ...coupon,
          claimStatus,
          discountValue: Number(coupon.discountValue || 0),
          minimumPurchase: Number(coupon.minimumPurchase || 0),
          maximumDiscount: Number(coupon.maximumDiscount || 0),
        };
      }),
    },
  });
};
