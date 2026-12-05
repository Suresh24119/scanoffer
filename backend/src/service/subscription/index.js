import { getPlanById } from '../../config/plans.js';

/**
 * Checks whether the merchant user is eligible to create another QR code
 * based on their active subscription (including cancelled plans still within paid period)
 * or fallback Free plan limit. Automatically downgrades expired paid plans to Free
 * without deleting any existing QR codes.
 */
export async function checkQrEligibility(db, userId) {
  const business = await db
    .prepare('SELECT id, plan, status FROM business_profiles WHERE user_id = ?')
    .get(userId);

  if (!business) {
    return {
      allowed: false,
      show_upgrade_modal: false,
      reason: 'BUSINESS_NOT_FOUND',
      message: 'Business profile not found.',
      plan_id: 'free',
      plan_name: 'Free',
      qr_limit: 0,
      qr_used: 0,
      qr_remaining: 0,
      recommended_plan: 'starter',
      auto_renew: false,
      is_expired: false,
      expires_at: null,
    };
  }

  const nowIso = new Date().toISOString();

  // Check active subscription record (even if auto_renew=0 / cancelled, paid access stays until expires_at)
  const activeSub = await db
    .prepare(`
      SELECT id, plan_id, status, billing_cycle, provider, starts_at, expires_at, auto_renew
      FROM subscriptions
      WHERE user_id = ? AND status IN ('active', 'cancelled') AND expires_at > ?
      ORDER BY created_at DESC
      LIMIT 1
    `)
    .get(userId, nowIso);

  let isExpired = false;
  let expiredAt = null;
  let effectivePlanId = activeSub ? activeSub.plan_id : 'free';

  if (!activeSub) {
    const latestSub = await db
      .prepare(`
        SELECT id, plan_id, status, expires_at
        FROM subscriptions
        WHERE user_id = ?
        ORDER BY created_at DESC
        LIMIT 1
      `)
      .get(userId);

    if (latestSub && latestSub.expires_at && latestSub.expires_at <= nowIso) {
      isExpired = true;
      expiredAt = latestSub.expires_at;
      if (latestSub.status !== 'expired') {
        await db
          .prepare("UPDATE subscriptions SET status = 'expired', updated_at = ? WHERE id = ?")
          .run(nowIso, latestSub.id);
      }
      if (business.plan && business.plan !== 'free') {
        await db
          .prepare("UPDATE business_profiles SET plan = 'free' WHERE id = ?")
          .run(business.id);
      }
    } else if (!latestSub && business.plan && business.plan !== 'free') {
      // Legacy/manual plan assignment on business_profiles without a subscriptions row
      effectivePlanId = business.plan;
    }
  }

  const plan = getPlanById(effectivePlanId);

  const countRow = await db
    .prepare('SELECT COUNT(*) AS total FROM qr_codes WHERE business_id = ?')
    .get(business.id);

  const qrUsed = Number(countRow?.total || 0);
  const qrLimit = plan.qrLimit;
  const allowed = qrUsed < qrLimit;

  const recommendedPlan =
    plan.id === 'free'
      ? 'starter'
      : plan.id === 'starter'
        ? 'business'
        : 'enterprise';

  return {
    allowed,
    show_upgrade_modal: !allowed,
    reason: allowed ? null : isExpired ? 'SUBSCRIPTION_EXPIRED' : 'QR_LIMIT_REACHED',
    message: allowed
      ? null
      : isExpired
        ? `Your paid subscription expired. Free plan allows ${qrLimit} QR code (you have ${qrUsed}). Renew or upgrade to create more.`
        : `You have used ${qrUsed} of ${qrLimit} QR codes on the ${plan.name} plan. Upgrade your plan to create more.`,
    subscription_id: activeSub?.id || null,
    plan_id: plan.id,
    plan_name: plan.name,
    billing_cycle: activeSub?.billing_cycle || 'monthly',
    provider: activeSub?.provider || 'local',
    starts_at: activeSub?.starts_at || null,
    expires_at: activeSub?.expires_at || expiredAt,
    auto_renew: activeSub ? Boolean(activeSub.auto_renew) : false,
    is_expired: isExpired,
    qr_limit: qrLimit,
    qr_used: qrUsed,
    qr_remaining: Math.max(0, qrLimit - qrUsed),
    usage_percentage: qrLimit > 0 ? Math.min(100, Math.round((qrUsed / qrLimit) * 100)) : 100,
    recommended_plan: recommendedPlan,
  };
}
