import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { cleanString } from '../../utils/helpers.js';
import { findRewardAccess } from './rewardAccessController.js';

const REWARD_TOKEN_PATTERN = /^[A-F0-9]{32}$/;
const REWARD_TOKEN_TTL_MS = 5 * 60 * 1000;

function normalizeRewardToken(value) {
  return cleanString(value, 100).toUpperCase().replace(/^LOYALTYREWARD:/, '');
}

function hashRewardToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

function isExpired(value) {
  const expiresAt = Date.parse(String(value || ''));
  return !Number.isFinite(expiresAt) || expiresAt <= Date.now();
}

export const issueCustomerRewardToken = async (req, res, _next, db) => {
  const accessToken = String(req.get('x-loyalty-access') || '').trim();
  const access = await findRewardAccess(db, accessToken);
  if (!access) {
    return res.status(404).json({ success: false, code: 'REWARD_CARD_UNAVAILABLE', error: 'This rewards link is invalid or expired.' });
  }

  const rewardId = cleanString(req.params.rewardId, 80);
  const now = new Date();
  const createdAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + REWARD_TOKEN_TTL_MS).toISOString();
  const rawToken = randomBytes(16).toString('hex').toUpperCase();

  await db.exec('BEGIN IMMEDIATE');
  try {
    const member = await db.prepare(`
      SELECT id, available_points AS availablePoints
      FROM loyalty_memberships
      WHERE id = ? AND business_id = ? AND status = 'active'
      ${db.isPostgres ? 'FOR UPDATE' : ''}
    `).get(access.membershipId, access.businessId);
    if (!member) {
      await db.exec('ROLLBACK');
      return res.status(404).json({ success: false, error: 'Active rewards member not found.' });
    }

    const reward = await db.prepare(`
      SELECT id, name, required_points AS requiredPoints, is_active AS isActive,
             redeemed_count AS redeemedCount, stock_limit AS stockLimit
      FROM loyalty_rewards
      WHERE id = ? AND business_id = ? AND program_id = ?
      ${db.isPostgres ? 'FOR UPDATE' : ''}
    `).get(rewardId, access.businessId, access.programId);
    if (!reward || !reward.isActive) {
      await db.exec('ROLLBACK');
      return res.status(404).json({ success: false, code: 'REWARD_UNAVAILABLE', error: 'This reward is no longer available.' });
    }
    if (reward.stockLimit !== null && Number(reward.redeemedCount) >= Number(reward.stockLimit)) {
      await db.exec('ROLLBACK');
      return res.status(409).json({ success: false, code: 'REWARD_OUT_OF_STOCK', error: 'This reward is out of stock.' });
    }

    const requiredPoints = Number(reward.requiredPoints);
    const availablePoints = Number(member.availablePoints || 0);
    if (!Number.isSafeInteger(requiredPoints) || requiredPoints <= 0) {
      await db.exec('ROLLBACK');
      return res.status(409).json({ success: false, code: 'REWARD_INVALID', error: 'This reward has an invalid points cost.' });
    }
    if (availablePoints < requiredPoints) {
      await db.exec('ROLLBACK');
      return res.status(409).json({
        success: false,
        code: 'INSUFFICIENT_LOYALTY_POINTS',
        error: `You need ${requiredPoints - availablePoints} more points for this reward.`,
      });
    }

    await db.prepare(`
      UPDATE loyalty_reward_claims
      SET claim_status = CASE WHEN expires_at <= ? THEN 'expired' ELSE 'cancelled' END
      WHERE membership_id = ? AND reward_id = ? AND claim_status = 'pending'
    `).run(createdAt, member.id, reward.id);

    const claimId = randomUUID();
    await db.prepare(`
      INSERT INTO loyalty_reward_claims
        (id, business_id, membership_id, reward_id, claim_token_hash, claim_status, expires_at, created_at)
      VALUES (?, ?, ?, ?, ?, 'pending', ?, ?)
    `).run(claimId, access.businessId, member.id, reward.id, hashRewardToken(rawToken), expiresAt, createdAt);

    await db.exec('COMMIT');
    res.setHeader('Cache-Control', 'no-store');
    return res.status(201).json({
      success: true,
      data: {
        format: `LOYALTYREWARD:${rawToken}`,
        rewardName: reward.name,
        pointsRequired: requiredPoints,
        expiresAt,
      },
    });
  } catch (error) {
    await db.exec('ROLLBACK').catch(() => {});
    throw error;
  }
};

export const verifyCustomerRewardToken = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });

  const token = normalizeRewardToken(req.body?.claim_token || req.body?.qr_value);
  if (!REWARD_TOKEN_PATTERN.test(token)) {
    return res.status(400).json({ success: false, code: 'INVALID_REWARD_CLAIM', error: 'Reward QR is invalid.' });
  }

  const claim = await db.prepare(`
    SELECT rc.id AS claimId, rc.claim_status AS claimStatus, rc.expires_at AS expiresAt,
           rw.id AS rewardId, rw.name AS rewardName, rw.reward_type AS rewardType,
           rw.reward_value AS rewardValue, rw.required_points AS requiredPoints,
           rw.minimum_purchase AS minimumPurchase, rw.is_active AS rewardActive,
           rw.redeemed_count AS redeemedCount, rw.stock_limit AS stockLimit,
           m.available_points AS availablePoints, m.membership_number AS membershipNumber,
           m.status AS membershipStatus
    FROM loyalty_reward_claims rc
    JOIN loyalty_rewards rw ON rw.id = rc.reward_id AND rw.business_id = rc.business_id
    JOIN loyalty_memberships m ON m.id = rc.membership_id AND m.business_id = rc.business_id
    WHERE rc.claim_token_hash = ? AND rc.business_id = ?
    LIMIT 1
  `).get(hashRewardToken(token), business.id);
  if (!claim) {
    return res.status(404).json({ success: false, code: 'REWARD_CLAIM_NOT_FOUND', error: 'This reward QR is invalid or has been replaced.' });
  }

  let status = claim.claimStatus === 'pending' ? 'valid' : claim.claimStatus;
  if (status === 'valid' && isExpired(claim.expiresAt)) {
    status = 'expired';
    await db.prepare("UPDATE loyalty_reward_claims SET claim_status = 'expired' WHERE id = ? AND claim_status = 'pending'")
      .run(claim.claimId);
  } else if (status === 'valid' && (!claim.rewardActive || claim.membershipStatus !== 'active')) {
    status = 'inactive';
  } else if (status === 'valid' && claim.stockLimit !== null && Number(claim.redeemedCount) >= Number(claim.stockLimit)) {
    status = 'out_of_stock';
  } else if (status === 'valid' && Number(claim.availablePoints) < Number(claim.requiredPoints)) {
    status = 'insufficient_points';
  }

  res.setHeader('Cache-Control', 'no-store');
  return res.json({
    success: true,
    data: {
      claimId: claim.claimId,
      rewardId: claim.rewardId,
      rewardName: claim.rewardName,
      rewardType: claim.rewardType,
      rewardValue: Number(claim.rewardValue || 0),
      requiredPoints: Number(claim.requiredPoints || 0),
      availablePoints: Number(claim.availablePoints || 0),
      minimumPurchase: Number(claim.minimumPurchase || 0),
      membershipNumber: claim.membershipNumber,
      expiresAt: claim.expiresAt,
      status,
      canRedeem: status === 'valid',
    },
  });
};
