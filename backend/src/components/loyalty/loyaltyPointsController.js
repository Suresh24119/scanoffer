import { randomUUID } from 'node:crypto';
import { cleanString } from '../../utils/helpers.js';

const TIER_MULTIPLIERS = {
  bronze: 1,
  silver: 1.25,
  gold: 1.5,
  platinum: 2,
};

function resolveMembershipLevel(qualifyingPoints) {
  const pts = Number(qualifyingPoints || 0);
  if (pts >= 5000) return 'platinum';
  if (pts >= 2000) return 'gold';
  if (pts >= 500) return 'silver';
  return 'bronze';
}

function calculateEarnedPoints(purchaseAmount, amountPerPoint, membershipLevel, extraBonus = 0) {
  const basePoints = Math.floor(Number(purchaseAmount) / Math.max(1, Number(amountPerPoint || 10)));
  const multiplier = TIER_MULTIPLIERS[membershipLevel] || 1;
  const totalWithTier = Math.floor(basePoints * multiplier);
  const membershipBonus = Math.max(0, totalWithTier - basePoints);
  return {
    base_points: basePoints,
    tier_multiplier: multiplier,
    bonus_points: membershipBonus,
    total_earnable_points: totalWithTier + Math.max(0, Math.trunc(Number(extraBonus || 0))),
  };
}

export const getLoyaltyDashboard = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id, business_name AS name FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });

  const program = await db.prepare('SELECT * FROM loyalty_programs WHERE business_id = ? ORDER BY created_at DESC LIMIT 1').get(business.id);
  const membersCountRow = await db.prepare('SELECT COUNT(*) AS count FROM loyalty_memberships WHERE business_id = ?').get(business.id);
  const issuedRow = await db.prepare(`
    SELECT COALESCE(SUM(CASE WHEN t.points_change > 0 THEN t.points_change ELSE 0 END), 0) AS totalIssued
    FROM loyalty_point_transactions t
    JOIN loyalty_memberships m ON m.id = t.membership_id
    WHERE m.business_id = ?
  `).get(business.id);
  const redeemedRow = await db.prepare(`
    SELECT COUNT(*) AS count, COALESCE(SUM(r.points_used), 0) AS pointsRedeemed
    FROM loyalty_redemptions r
    JOIN loyalty_memberships m ON m.id = r.membership_id
    WHERE m.business_id = ?
  `).get(business.id);
  const topMembers = await db.prepare(`
    SELECT id, customer_name AS customerName, customer_phone AS customerPhone, membership_number AS membershipNumber,
           available_points AS availablePoints, lifetime_qualifying_points AS lifetimeQualifyingPoints,
           membership_level AS membershipLevel
    FROM loyalty_memberships WHERE business_id = ?
    ORDER BY available_points DESC LIMIT 10
  `).all(business.id);

  return res.json({
    success: true,
    data: {
      business_name: business.name,
      program: program ? {
        id: program.id,
        name: program.name,
        purchase_amount_per_point: Number(program.purchase_amount_per_point || 10),
        welcome_bonus_points: Number(program.welcome_bonus_points || 0),
        minimum_purchase: Number(program.minimum_purchase || 0),
        is_active: Boolean(program.is_active),
      } : null,
      stats: {
        loyalty_members: Number(membersCountRow?.count || 0),
        points_issued: Number(issuedRow?.totalIssued ?? issuedRow?.totalissued ?? 0),
        rewards_redeemed: Number(redeemedRow?.count || 0),
        points_redeemed: Number(redeemedRow?.pointsRedeemed ?? redeemedRow?.pointsredeemed ?? 0),
      },
      top_customers: topMembers,
    },
  });
};

export const upsertPointsProgram = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });

  const name = cleanString(req.body?.name, 140) || 'Customer Rewards';
  const amountPerPoint = Math.max(1, Number(req.body?.purchase_amount_per_point || 10));
  const minimumPurchase = Math.max(0, Number(req.body?.minimum_purchase || 0));
  const welcomeBonus = Math.max(0, Math.trunc(Number(req.body?.welcome_bonus_points || 0)));
  const referralBonus = Math.max(0, Math.trunc(Number(req.body?.referral_bonus_points || 0)));
  const expiryDays = Math.max(1, Math.trunc(Number(req.body?.points_expiry_days || 365)));

  const existing = await db.prepare('SELECT id FROM loyalty_programs WHERE business_id = ? ORDER BY created_at DESC LIMIT 1').get(business.id);
  if (existing) {
    await db.prepare(`
      UPDATE loyalty_programs
      SET name = ?, purchase_amount_per_point = ?, minimum_purchase = ?, welcome_bonus_points = ?,
          referral_bonus_points = ?, points_expiry_days = ?, is_active = 1
      WHERE id = ?
    `).run(name, amountPerPoint, minimumPurchase, welcomeBonus, referralBonus, expiryDays, existing.id);
    return res.json({ success: true, data: { program_id: existing.id, name, purchase_amount_per_point: amountPerPoint, status: 'active' } });
  }

  const id = randomUUID();
  await db.prepare(`
    INSERT INTO loyalty_programs (id, business_id, name, reward_type, required_stamps, reward_description, purchase_amount_per_point, minimum_purchase, welcome_bonus_points, referral_bonus_points, points_expiry_days, is_active, created_at)
    VALUES (?, ?, ?, 'purchase_based', 5, 'Earn points on every purchase', ?, ?, ?, ?, ?, 1, ?)
  `).run(id, business.id, name, amountPerPoint, minimumPurchase, welcomeBonus, referralBonus, expiryDays, new Date().toISOString());

  return res.status(201).json({ success: true, data: { program_id: id, name, purchase_amount_per_point: amountPerPoint, status: 'active' } });
};

export const listMembers = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });
  const rows = await db.prepare(`
    SELECT id, program_id AS programId, customer_phone AS customerPhone, customer_name AS customerName,
           membership_number AS membershipNumber, available_points AS availablePoints,
           lifetime_earned_points AS lifetimeEarnedPoints, lifetime_qualifying_points AS lifetimeQualifyingPoints,
           membership_level AS membershipLevel, status, joined_at AS joinedAt
    FROM loyalty_memberships WHERE business_id = ?
    ORDER BY joined_at DESC LIMIT 100
  `).all(business.id);
  return res.json({ success: true, data: rows });
};

export const enrollMember = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });

  let program = await db.prepare('SELECT * FROM loyalty_programs WHERE business_id = ? ORDER BY created_at DESC LIMIT 1').get(business.id);
  if (!program) {
    const pid = randomUUID();
    await db.prepare(`
      INSERT INTO loyalty_programs (id, business_id, name, reward_type, required_stamps, reward_description, purchase_amount_per_point, welcome_bonus_points, is_active, created_at)
      VALUES (?, ?, 'Shop Rewards', 'purchase_based', 5, 'Earn points on purchases', 10, 50, 1, ?)
    `).run(pid, business.id, new Date().toISOString());
    program = await db.prepare('SELECT * FROM loyalty_programs WHERE id = ?').get(pid);
  }

  const phone = cleanString(req.body?.customer_phone || req.body?.customerPhone, 32);
  const name = cleanString(req.body?.customer_name || req.body?.customerName, 100) || 'Customer';
  if (!phone) return res.status(400).json({ success: false, error: 'Customer phone is required.' });

  const existing = await db.prepare('SELECT * FROM loyalty_memberships WHERE program_id = ? AND customer_phone = ?').get(program.id, phone);
  if (existing) {
    return res.json({
      success: true,
      data: {
        membership_id: existing.id,
        membership_number: existing.membership_number,
        membership_level: existing.membership_level,
        available_points: Number(existing.available_points),
        welcome_bonus_credited: false,
      },
    });
  }

  const countRow = await db.prepare('SELECT COUNT(*) AS count FROM loyalty_memberships WHERE business_id = ?').get(business.id);
  const seq = String(Number(countRow?.count || 0) + 1).padStart(4, '0');
  const membershipNumber = `SO-${seq}-${randomUUID().slice(0, 4).toUpperCase()}`;
  const welcomeBonus = Number(program.welcome_bonus_points || 0);
  const id = randomUUID();
  const now = new Date().toISOString();

  await db.prepare(`
    INSERT INTO loyalty_memberships (id, program_id, business_id, customer_phone, customer_name, membership_number, available_points, lifetime_earned_points, lifetime_qualifying_points, membership_level, status, joined_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)
  `).run(id, program.id, business.id, phone, name, membershipNumber, welcomeBonus, welcomeBonus, welcomeBonus, resolveMembershipLevel(welcomeBonus), now, now);

  if (welcomeBonus > 0) {
    await db.prepare(`
      INSERT INTO loyalty_point_transactions (id, membership_id, transaction_type, points_change, balance_after, source_event_id, description, performed_by, created_at)
      VALUES (?, ?, 'welcome_bonus', ?, ?, ?, 'Welcome bonus points', ?, ?)
    `).run(randomUUID(), id, welcomeBonus, welcomeBonus, `welcome:${id}`, req.userId, now);
  }

  return res.status(201).json({
    success: true,
    data: {
      membership_id: id,
      membership_number: membershipNumber,
      membership_level: resolveMembershipLevel(welcomeBonus),
      available_points: welcomeBonus,
      welcome_bonus_credited: welcomeBonus > 0,
    },
  });
};

export const calculatePoints = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });
  const program = await db.prepare('SELECT * FROM loyalty_programs WHERE business_id = ? ORDER BY created_at DESC LIMIT 1').get(business.id);
  const memberId = cleanString(req.body?.membership_id || req.body?.membershipId, 80);
  const member = memberId ? await db.prepare('SELECT * FROM loyalty_memberships WHERE id = ? AND business_id = ?').get(memberId, business.id) : null;
  const purchaseAmount = Number(req.body?.purchase_amount ?? req.body?.purchaseAmount ?? 0);
  const level = member?.membership_level || cleanString(req.body?.membership_level || 'bronze', 20);
  const calc = calculateEarnedPoints(purchaseAmount, program?.purchase_amount_per_point || 10, level, req.body?.bonus_points || 0);
  return res.json({
    success: true,
    data: {
      purchase_amount: purchaseAmount,
      membership_level: level,
      ...calc,
    },
  });
};

export const earnPoints = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });

  const membershipId = cleanString(req.body?.membership_id || req.body?.membershipId, 80);
  const purchaseAmount = Number(req.body?.purchase_amount ?? req.body?.purchaseAmount ?? 0);
  const orderRef = cleanString(req.body?.order_reference || req.body?.orderReference || req.get('idempotency-key') || randomUUID(), 120);
  if (!membershipId || !Number.isFinite(purchaseAmount) || purchaseAmount <= 0) {
    return res.status(400).json({ success: false, error: 'Membership ID and positive purchase amount are required.' });
  }

  const member = await db.prepare('SELECT * FROM loyalty_memberships WHERE id = ? AND business_id = ?').get(membershipId, business.id);
  if (!member) return res.status(404).json({ success: false, error: 'Loyalty member not found.' });
  const program = await db.prepare('SELECT * FROM loyalty_programs WHERE id = ?').get(member.program_id);

  const sourceEventId = `order:${orderRef}`;
  const existingTxn = await db.prepare('SELECT * FROM loyalty_point_transactions WHERE membership_id = ? AND source_event_id = ?').get(member.id, sourceEventId);
  if (existingTxn) {
    return res.json({
      success: true,
      message: 'Points already credited for this order.',
      data: {
        transaction_id: existingTxn.id,
        previous_balance: Number(existingTxn.balance_after) - Number(existingTxn.points_change),
        earned_points: Number(existingTxn.points_change),
        new_balance: Number(existingTxn.balance_after),
        transaction_type: 'earn',
      },
    });
  }

  const calc = calculateEarnedPoints(purchaseAmount, program?.purchase_amount_per_point || 10, member.membership_level);
  if (calc.total_earnable_points <= 0) {
    return res.status(400).json({ success: false, error: 'Purchase amount does not qualify for points yet.' });
  }

  const prevBalance = Number(member.available_points || 0);
  const newBalance = prevBalance + calc.total_earnable_points;
  const newLifetimeEarned = Number(member.lifetime_earned_points || 0) + calc.total_earnable_points;
  const newQualifying = Number(member.lifetime_qualifying_points || 0) + calc.total_earnable_points;
  const newLevel = resolveMembershipLevel(newQualifying);
  const txnId = randomUUID();
  const now = new Date().toISOString();

  await db.exec('BEGIN IMMEDIATE');
  try {
    await db.prepare(`
      UPDATE loyalty_memberships
      SET available_points = ?, lifetime_earned_points = ?, lifetime_qualifying_points = ?, membership_level = ?, updated_at = ?
      WHERE id = ?
    `).run(newBalance, newLifetimeEarned, newQualifying, newLevel, now, member.id);

    await db.prepare(`
      INSERT INTO loyalty_point_transactions (id, membership_id, transaction_type, points_change, balance_after, order_reference, source_event_id, description, performed_by, created_at)
      VALUES (?, ?, 'earn', ?, ?, ?, ?, ?, ?, ?)
    `).run(txnId, member.id, calc.total_earnable_points, newBalance, orderRef, sourceEventId, `Earned on ₹${purchaseAmount} purchase`, req.userId, now);

    await db.exec('COMMIT');
  } catch (err) {
    await db.exec('ROLLBACK');
    throw err;
  }

  return res.status(201).json({
    success: true,
    message: 'Loyalty points credited successfully',
    data: {
      transaction_id: txnId,
      previous_balance: prevBalance,
      earned_points: calc.total_earnable_points,
      new_balance: newBalance,
      membership_level: newLevel,
      transaction_type: 'earn',
    },
  });
};

export const listRewards = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });
  const rows = await db.prepare(`
    SELECT id, program_id AS programId, name, reward_type AS rewardType, reward_value AS rewardValue,
           required_points AS requiredPoints, minimum_purchase AS minimumPurchase,
           stock_limit AS stockLimit, redeemed_count AS redeemedCount, is_active AS isActive, created_at AS createdAt
    FROM loyalty_rewards WHERE business_id = ? AND is_active = 1
    ORDER BY required_points ASC
  `).all(business.id);
  return res.json({ success: true, data: rows.map((r) => ({ ...r, isActive: Boolean(r.isActive) })) });
};

export const createReward = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });
  let program = await db.prepare('SELECT id FROM loyalty_programs WHERE business_id = ? ORDER BY created_at DESC LIMIT 1').get(business.id);
  if (!program) {
    const pid = randomUUID();
    await db.prepare(`
      INSERT INTO loyalty_programs (id, business_id, name, reward_type, required_stamps, reward_description, is_active, created_at)
      VALUES (?, ?, 'Shop Rewards', 'purchase_based', 5, 'Earn points on purchases', 1, ?)
    `).run(pid, business.id, new Date().toISOString());
    program = { id: pid };
  }

  const name = cleanString(req.body?.name, 140);
  const requiredPoints = Math.trunc(Number(req.body?.required_points ?? req.body?.requiredPoints ?? 0));
  if (!name || requiredPoints <= 0) {
    return res.status(400).json({ success: false, error: 'Reward name and positive required points are required.' });
  }
  const rewardType = cleanString(req.body?.reward_type || 'fixed_discount', 30);
  const rewardValue = Math.max(0, Number(req.body?.reward_value || 0));
  const minimumPurchase = Math.max(0, Number(req.body?.minimum_purchase || 0));
  const stockLimit = req.body?.stock_limit ? Math.max(1, Math.trunc(Number(req.body.stock_limit))) : null;
  const id = randomUUID();

  await db.prepare(`
    INSERT INTO loyalty_rewards (id, program_id, business_id, name, reward_type, reward_value, required_points, minimum_purchase, stock_limit, redeemed_count, is_active, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1, ?)
  `).run(id, program.id, business.id, name, rewardType, rewardValue, requiredPoints, minimumPurchase, stockLimit, new Date().toISOString());

  return res.status(201).json({
    success: true,
    data: { id, name, rewardType, rewardValue, requiredPoints, minimumPurchase, stockLimit, redeemedCount: 0 },
  });
};

export const redeemReward = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });

  const membershipId = cleanString(req.body?.membership_id || req.body?.membershipId, 80);
  const rewardId = cleanString(req.body?.reward_id || req.body?.rewardId, 80);
  const idempotencyKey = cleanString(req.get('idempotency-key') || req.body?.idempotency_key || randomUUID(), 120);
  const orderRef = cleanString(req.body?.order_reference || '', 120);
  const purchaseAmount = Number(req.body?.purchase_amount ?? 0);

  if (!membershipId || !rewardId) {
    return res.status(400).json({ success: false, error: 'Membership ID and reward ID are required.' });
  }

  const existingRedemption = await db.prepare('SELECT * FROM loyalty_redemptions WHERE membership_id = ? AND idempotency_key = ?').get(membershipId, idempotencyKey);
  if (existingRedemption) {
    return res.json({ success: true, message: 'Reward already redeemed.', data: { redemption_id: existingRedemption.id, status: 'redeemed' } });
  }

  const member = await db.prepare('SELECT * FROM loyalty_memberships WHERE id = ? AND business_id = ?').get(membershipId, business.id);
  if (!member) return res.status(404).json({ success: false, error: 'Loyalty member not found.' });
  const reward = await db.prepare('SELECT * FROM loyalty_rewards WHERE id = ? AND business_id = ? AND is_active = 1').get(rewardId, business.id);
  if (!reward) return res.status(404).json({ success: false, error: 'Reward not found.' });

  if (reward.stock_limit !== null && Number(reward.redeemed_count) >= Number(reward.stock_limit)) {
    return res.status(409).json({ success: false, code: 'REWARD_OUT_OF_STOCK', error: 'This reward is out of stock.' });
  }
  const available = Number(member.available_points || 0);
  const required = Number(reward.required_points);
  if (available < required) {
    return res.status(409).json({
      success: false,
      code: 'INSUFFICIENT_LOYALTY_POINTS',
      message: 'Not enough points to redeem this reward.',
      data: {
        available_points: available,
        required_points: required,
        additional_points_required: required - available,
      },
    });
  }

  const remaining = available - required;
  const txnId = randomUUID();
  const redemptionId = randomUUID();
  const now = new Date().toISOString();

  await db.exec('BEGIN IMMEDIATE');
  try {
    await db.prepare('UPDATE loyalty_memberships SET available_points = ?, updated_at = ? WHERE id = ?').run(remaining, now, member.id);
    await db.prepare('UPDATE loyalty_rewards SET redeemed_count = redeemed_count + 1 WHERE id = ?').run(reward.id);
    await db.prepare(`
      INSERT INTO loyalty_point_transactions (id, membership_id, transaction_type, points_change, balance_after, order_reference, source_event_id, description, performed_by, created_at)
      VALUES (?, ?, 'redeem', ?, ?, ?, ?, ?, ?, ?)
    `).run(txnId, member.id, -required, remaining, orderRef, `redeem:${redemptionId}`, `Redeemed ${reward.name}`, req.userId, now);
    await db.prepare(`
      INSERT INTO loyalty_redemptions (id, membership_id, reward_id, points_transaction_id, points_used, order_reference, redeemed_by, idempotency_key, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(redemptionId, member.id, reward.id, txnId, required, orderRef, req.userId, idempotencyKey, now);
    await db.exec('COMMIT');
  } catch (err) {
    await db.exec('ROLLBACK');
    throw err;
  }

  const discountAmount = reward.reward_type === 'percentage_discount'
    ? Math.round((purchaseAmount * Number(reward.reward_value || 0)) / 100)
    : Number(reward.reward_value || 0);

  return res.status(201).json({
    success: true,
    message: 'Reward redeemed successfully',
    data: {
      redemption_id: redemptionId,
      previous_balance: available,
      points_deducted: required,
      remaining_points: remaining,
      discount_amount: discountAmount,
      final_order_amount: Math.max(0, purchaseAmount - discountAmount),
      status: 'redeemed',
    },
  });
};

export const getMemberTransactions = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });
  const member = await db.prepare('SELECT id FROM loyalty_memberships WHERE id = ? AND business_id = ?').get(req.params.id, business.id);
  if (!member) return res.status(404).json({ success: false, error: 'Member not found.' });

  const rows = await db.prepare(`
    SELECT id, transaction_type AS transactionType, points_change AS pointsChange, balance_after AS balanceAfter,
           order_reference AS orderReference, description, created_at AS createdAt
    FROM loyalty_point_transactions WHERE membership_id = ?
    ORDER BY created_at DESC LIMIT 50
  `).all(member.id);
  return res.json({ success: true, data: rows });
};

export const reversePoints = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });

  const membershipId = cleanString(req.body?.membership_id || req.body?.membershipId, 80);
  const orderRef = cleanString(req.body?.order_reference || req.body?.orderReference, 120);
  const points = Math.trunc(Number(req.body?.points || 0));
  if (!membershipId || !orderRef || points <= 0) {
    return res.status(400).json({ success: false, error: 'Membership ID, order reference, and positive points are required.' });
  }

  const member = await db.prepare('SELECT * FROM loyalty_memberships WHERE id = ? AND business_id = ?').get(membershipId, business.id);
  if (!member) return res.status(404).json({ success: false, error: 'Loyalty member not found.' });

  const sourceEventId = `reverse:${orderRef}`;
  const existing = await db.prepare('SELECT id FROM loyalty_point_transactions WHERE membership_id = ? AND source_event_id = ?').get(member.id, sourceEventId);
  if (existing) return res.json({ success: true, message: 'Points already reversed for this order.' });

  const deduct = Math.min(Number(member.available_points || 0), points);
  if (deduct <= 0) return res.status(409).json({ success: false, error: 'No available points to reverse.' });

  const nextBalance = Number(member.available_points || 0) - deduct;
  const now = new Date().toISOString();
  const txnId = randomUUID();

  await db.exec('BEGIN IMMEDIATE');
  try {
    await db.prepare('UPDATE loyalty_memberships SET available_points = ?, updated_at = ? WHERE id = ?').run(nextBalance, now, member.id);
    await db.prepare(`
      INSERT INTO loyalty_point_transactions (id, membership_id, transaction_type, points_change, balance_after, order_reference, source_event_id, description, performed_by, created_at)
      VALUES (?, ?, 'reversal', ?, ?, ?, ?, ?, ?, ?)
    `).run(txnId, member.id, -deduct, nextBalance, orderRef, sourceEventId, `Reversed points for ${orderRef}`, req.userId, now);
    await db.exec('COMMIT');
  } catch (err) {
    await db.exec('ROLLBACK');
    throw err;
  }

  return res.json({ success: true, data: { transaction_id: txnId, reversed_points: deduct, new_balance: nextBalance } });
};

export const adjustPoints = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });

  const membershipId = cleanString(req.body?.membership_id || req.body?.membershipId, 80);
  const delta = Math.trunc(Number(req.body?.points_change ?? req.body?.points ?? 0));
  const reason = cleanString(req.body?.description || req.body?.reason || 'Manual adjustment', 200);
  if (!membershipId || delta === 0) {
    return res.status(400).json({ success: false, error: 'Membership ID and non-zero points change are required.' });
  }

  const member = await db.prepare('SELECT * FROM loyalty_memberships WHERE id = ? AND business_id = ?').get(membershipId, business.id);
  if (!member) return res.status(404).json({ success: false, error: 'Loyalty member not found.' });

  const nextBalance = Number(member.available_points || 0) + delta;
  if (nextBalance < 0) {
    return res.status(409).json({ success: false, code: 'INSUFFICIENT_LOYALTY_POINTS', error: 'Adjustment would result in negative balance.' });
  }

  const now = new Date().toISOString();
  const txnId = randomUUID();
  await db.exec('BEGIN IMMEDIATE');
  try {
    await db.prepare('UPDATE loyalty_memberships SET available_points = ?, updated_at = ? WHERE id = ?').run(nextBalance, now, member.id);
    await db.prepare(`
      INSERT INTO loyalty_point_transactions (id, membership_id, transaction_type, points_change, balance_after, order_reference, source_event_id, description, performed_by, created_at)
      VALUES (?, ?, 'adjustment', ?, ?, '', ?, ?, ?, ?)
    `).run(txnId, member.id, delta, nextBalance, `adjust:${txnId}`, reason, req.userId, now);
    await db.exec('COMMIT');
  } catch (err) {
    await db.exec('ROLLBACK');
    throw err;
  }

  return res.json({ success: true, data: { transaction_id: txnId, points_change: delta, new_balance: nextBalance } });
};

export const updateReward = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });
  const existing = await db.prepare('SELECT * FROM loyalty_rewards WHERE id = ? AND business_id = ?').get(req.params.id, business.id);
  if (!existing) return res.status(404).json({ success: false, error: 'Reward not found.' });

  const name = cleanString(req.body?.name || existing.name, 140);
  const requiredPoints = Math.max(1, Math.trunc(Number(req.body?.required_points ?? existing.required_points)));
  const rewardValue = Math.max(0, Number(req.body?.reward_value ?? existing.reward_value));
  await db.prepare('UPDATE loyalty_rewards SET name = ?, required_points = ?, reward_value = ? WHERE id = ?')
    .run(name, requiredPoints, rewardValue, existing.id);
  return res.json({ success: true, message: 'Reward updated.' });
};

export const archiveReward = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });
  await db.prepare('UPDATE loyalty_rewards SET is_active = 0 WHERE id = ? AND business_id = ?').run(req.params.id, business.id);
  return res.json({ success: true, message: 'Reward archived.' });
};

export const listRedemptions = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT id FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });
  const rows = await db.prepare(`
    SELECT r.id, r.points_used AS pointsUsed, r.order_reference AS orderReference, r.created_at AS createdAt,
           rw.name AS rewardName, m.customer_name AS customerName, m.membership_number AS membershipNumber
    FROM loyalty_redemptions r
    JOIN loyalty_rewards rw ON rw.id = r.reward_id
    JOIN loyalty_memberships m ON m.id = r.membership_id
    WHERE m.business_id = ?
    ORDER BY r.created_at DESC LIMIT 50
  `).all(business.id);
  return res.json({ success: true, data: rows });
};
