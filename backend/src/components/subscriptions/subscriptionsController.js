import { randomUUID } from 'node:crypto';
import { getPlanById, PLANS } from '../../config/plans.js';
import { checkQrEligibility } from '../../service/subscription/index.js';
import { createRazorpayPaymentLink, razorpayIsConfigured, RazorpayError } from '../../service/payments/razorpay.js';
import { refreshRazorpayCheckout } from '../payments/paymentsController.js';

export const getPlans = async (_req, res) => {
  return res.json({
    success: true,
    currency: 'INR',
    payment_providers: { razorpay: razorpayIsConfigured() },
    data: PLANS.map((p) => ({
      id: p.id,
      name: p.name,
      monthly_price: p.monthlyPrice,
      yearly_price: p.yearlyPrice,
      qr_limit: p.qrLimit,
      shop_limit: p.shopLimit,
      scan_limit: p.scanLimit,
      content_schedule_limit: p.contentScheduleLimit,
      features: p.features,
    })),
  });
};

export const getPlanDetails = async (req, res) => {
  const plan = PLANS.find((p) => p.id === (req.params.id || '').toLowerCase());
  if (!plan) return res.status(404).json({ success: false, error: 'Plan not found.' });

  return res.json({
    success: true,
    data: {
      id: plan.id,
      name: plan.name,
      monthly_price: plan.monthlyPrice,
      yearly_price: plan.yearlyPrice,
      qr_limit: plan.qrLimit,
      shop_limit: plan.shopLimit,
      scan_limit: plan.scanLimit,
      content_schedule_limit: plan.contentScheduleLimit,
      features: plan.features,
    },
  });
};

export const getCurrentSubscription = async (req, res, _next, db) => {
  const eligibility = await checkQrEligibility(db, req.userId);
  const plan = getPlanById(eligibility.plan_id);

  return res.json({
    success: true,
    data: {
      subscription_id: eligibility.subscription_id,
      plan_id: plan.id,
      plan_name: plan.name,
      status: eligibility.is_expired ? 'expired' : 'active',
      billing_cycle: eligibility.billing_cycle,
      provider: eligibility.provider,
      start_date: eligibility.starts_at,
      expires_at: eligibility.expires_at,
      auto_renew: eligibility.auto_renew,
      is_expired: eligibility.is_expired,
      usage: {
        qr_limit: eligibility.qr_limit,
        qr_used: eligibility.qr_used,
        qr_remaining: eligibility.qr_remaining,
      },
      permissions: {
        can_create_qr: eligibility.allowed,
        can_edit_qr: true,
        can_view_qr: true,
        can_download_qr: true,
        can_use_custom_logo: plan.features.custom_logo,
      },
    },
  });
};

export const getUsage = async (req, res, _next, db) => {
  const eligibility = await checkQrEligibility(db, req.userId);
  return res.json({
    success: true,
    data: {
      plan_id: eligibility.plan_id,
      plan_name: eligibility.plan_name,
      qr_limit: eligibility.qr_limit,
      qr_used: eligibility.qr_used,
      qr_remaining: eligibility.qr_remaining,
      usage_percentage: eligibility.usage_percentage,
      limit_reached: !eligibility.allowed,
    },
  });
};

export const checkEligibility = async (req, res, _next, db) => {
  const eligibility = await checkQrEligibility(db, req.userId);
  return res.json({
    success: true,
    data: eligibility,
  });
};

export const getFeatures = async (req, res, _next, db) => {
  const business = await db.prepare('SELECT plan FROM business_profiles WHERE user_id = ?').get(req.userId);
  const plan = getPlanById(business?.plan);

  return res.json({
    success: true,
    data: {
      plan_id: plan.id,
      features: plan.features,
    },
  });
};

export const upgradePlan = async (req, res, _next, db) => {
  const planId = String(req.body?.planId || req.body?.plan_id || '').trim().toLowerCase();
  const targetPlan = PLANS.find((p) => p.id === planId);
  if (!targetPlan) {
    return res.status(400).json({ success: false, error: 'Invalid subscription plan ID.' });
  }
  return res.status(409).json({
    success: false,
    code: 'PAYMENT_REQUIRED',
    error: `Complete a verified Razorpay checkout to activate the ${targetPlan.name} plan.`,
  });
};

export const cancelSubscription = async (req, res, _next, db) => {
  const nowIso = new Date().toISOString();
  const activeSub = await db
    .prepare(`
      SELECT id, plan_id, expires_at
      FROM subscriptions
      WHERE user_id = ? AND status = 'active' AND expires_at > ?
      ORDER BY created_at DESC
      LIMIT 1
    `)
    .get(req.userId, nowIso);

  if (activeSub) {
    // Keep paid access active until expires_at; only disable auto_renew
    await db
      .prepare('UPDATE subscriptions SET auto_renew = 0, updated_at = ? WHERE id = ?')
      .run(nowIso, activeSub.id);

    await db
      .prepare('INSERT INTO subscription_history (id, user_id, from_plan, to_plan, action, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(randomUUID(), req.userId, activeSub.plan_id, activeSub.plan_id, 'auto_renew_cancelled', nowIso);

    return res.json({
      success: true,
      message: 'No future renewal will be charged. Your paid plan remains active until its expiry date.',
      data: {
        auto_renew: false,
        status: 'active',
        access_until: activeSub.expires_at,
      },
    });
  }

  return res.json({
    success: true,
    message: 'Auto-renewal is already disabled.',
    data: {
      auto_renew: false,
      status: 'active',
      access_until: null,
    },
  });
};

export const createCheckout = async (req, res, _next, db) => {
  const planId = String(req.body?.plan_id || req.body?.planId || '').trim().toLowerCase();
  const billingCycle = String(req.body?.billing_cycle || 'monthly').trim().toLowerCase();
  const provider = String(req.body?.provider || 'razorpay').trim().toLowerCase();

  const plan = PLANS.find((p) => p.id === planId);
  if (!plan) return res.status(400).json({ success: false, error: 'Invalid plan selected.' });
  if (!['monthly', 'yearly'].includes(billingCycle)) return res.status(400).json({ success: false, error: 'Choose a valid billing cycle.' });
  if (provider !== 'razorpay') return res.status(400).json({ success: false, code: 'PAYMENT_PROVIDER_UNAVAILABLE', error: 'Only Razorpay checkout is currently supported.' });
  if (plan.id === 'free') return res.status(400).json({ success: false, error: 'The Free plan does not require checkout.' });

  const amountRupees = billingCycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
  const amountPaise = amountRupees * 100;
  const checkoutId = `chk_${randomUUID()}`;
  const createdAt = new Date().toISOString();
  const customer = await db.prepare('SELECT full_name AS name, email, phone FROM users WHERE id = ?').get(req.userId);
  if (!customer) return res.status(404).json({ success: false, error: 'Account not found.' });

  await db.prepare(`
    INSERT INTO subscription_checkouts (id, user_id, plan_id, billing_cycle, provider, provider_subscription_id, amount_paise, currency, status, created_at)
    VALUES (?, ?, ?, ?, ?, '', ?, 'INR', 'creating', ?)
  `).run(checkoutId, req.userId, plan.id, billingCycle, provider, amountPaise, createdAt);

  let paymentLink;
  try {
    paymentLink = await createRazorpayPaymentLink({
      checkoutId,
      amountPaise,
      planName: plan.name,
      billingCycle,
      customer,
    });
  } catch (error) {
    await db.prepare("UPDATE subscription_checkouts SET status = 'failed' WHERE id = ? AND user_id = ?")
      .run(checkoutId, req.userId);
    if (error instanceof RazorpayError) {
      return res.status(error.status).json({ success: false, code: error.code, error: error.message });
    }
    return res.status(502).json({ success: false, code: 'PAYMENT_PROVIDER_ERROR', error: 'Could not start payment. Please try again.' });
  }
  if (!paymentLink?.id || !paymentLink?.short_url) {
    await db.prepare("UPDATE subscription_checkouts SET status = 'failed' WHERE id = ? AND user_id = ?")
      .run(checkoutId, req.userId);
    return res.status(502).json({ success: false, code: 'PAYMENT_PROVIDER_ERROR', error: 'Razorpay returned an incomplete checkout link.' });
  }
  await db.prepare(`
    UPDATE subscription_checkouts SET status = 'pending', payment_link_id = ?, payment_url = ?
    WHERE id = ? AND user_id = ?
  `).run(paymentLink.id, paymentLink.short_url, checkoutId, req.userId);

  return res.status(201).json({
    success: true,
    data: {
      checkout_id: checkoutId,
      payment_link_id: paymentLink.id,
      payment_url: paymentLink.short_url,
      amount: amountPaise,
      currency: 'INR',
      status: 'pending',
      plan_name: plan.name,
      billing_cycle: billingCycle,
    },
  });
};

export const getCheckoutStatus = async (req, res, _next, db) => {
  const row = await db.prepare('SELECT * FROM subscription_checkouts WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.userId);
  if (!row) return res.status(404).json({ success: false, error: 'Checkout not found.' });

  let verified;
  try {
    verified = await refreshRazorpayCheckout(db, req.userId, row);
  } catch (error) {
    if (error instanceof RazorpayError) {
      return res.status(error.status).json({ success: false, code: error.code, error: error.message });
    }
    return res.status(503).json({ success: false, code: 'PAYMENT_STATUS_UNAVAILABLE', error: 'Payment status is temporarily unavailable. Please retry.' });
  }

  return res.json({
    success: true,
    data: {
      checkout_id: row.id,
      status: verified.status,
      subscription_status: verified.paymentVerified ? 'active' : verified.status,
      payment_verified: verified.paymentVerified,
      payment_id: verified.paymentId || '',
      plan_id: row.plan_id,
      amount_paise: row.amount_paise,
      qr_limit: verified.eligibility?.qr_limit,
      qr_used: verified.eligibility?.qr_used,
      qr_remaining: verified.eligibility?.qr_remaining,
      can_create_qr: verified.eligibility?.allowed,
    },
  });
};

export const restorePurchase = async (req, res, _next, db) => {
  return res.status(501).json({ success: false, code: 'PAYMENT_PROVIDER_UNAVAILABLE', error: 'Store purchase restoration is not configured.' });
};

export const downgradePlan = async (req, res, _next, db) => {
  const planId = String(req.body?.plan_id || req.body?.planId || 'free').trim().toLowerCase();
  const targetPlan = getPlanById(planId);
  if (targetPlan.id !== 'free') return res.status(409).json({ success: false, code: 'PAYMENT_REQUIRED', error: 'Paid plan changes must be completed through a verified checkout.' });
  const business = await db.prepare('SELECT id, plan FROM business_profiles WHERE user_id = ?').get(req.userId);
  if (!business) return res.status(404).json({ success: false, error: 'Business profile not found.' });

  const now = new Date().toISOString();
  const activeSub = await db.prepare(`
    SELECT id, plan_id, expires_at FROM subscriptions
    WHERE user_id = ? AND status IN ('active', 'cancelled') AND expires_at > ?
    ORDER BY created_at DESC LIMIT 1
  `).get(req.userId, now);
  if (activeSub) {
    await db.prepare('UPDATE subscriptions SET auto_renew = 0, status = ?, updated_at = ? WHERE id = ?')
      .run('cancelled', now, activeSub.id);
  }
  await db.prepare('UPDATE business_profiles SET plan = ? WHERE id = ?').run(targetPlan.id, business.id);
  await db.prepare('INSERT INTO subscription_history (id, user_id, from_plan, to_plan, action, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(randomUUID(), req.userId, business.plan || 'free', targetPlan.id, 'downgraded', now);

  return res.json({
    success: true,
    message: activeSub
      ? `Your ${getPlanById(activeSub.plan_id).name} access remains active until ${activeSub.expires_at}. You will then move to ${targetPlan.name}.`
      : `Plan changed to ${targetPlan.name}.`,
    data: { plan_id: activeSub?.plan_id || targetPlan.id, scheduled_plan_id: targetPlan.id, status: activeSub ? 'cancelled' : 'active', access_until: activeSub?.expires_at || null },
  });
};

export const renewPlan = async (req, res, _next, db) => {
  return res.status(400).json({ success: false, code: 'CHECKOUT_REQUIRED', error: 'Start a new verified checkout to renew your plan.' });
};

export const getHistory = async (req, res, _next, db) => {
  const rows = await db.prepare(`
    SELECT id, from_plan AS fromPlan, to_plan AS toPlan, action, created_at AS createdAt
    FROM subscription_history
    WHERE user_id = ?
    ORDER BY created_at DESC
    LIMIT 30
  `).all(req.userId);

  return res.json({ success: true, data: rows });
};

export const getPreferences = async (req, res, _next, db) => {
  const row = await db
    .prepare('SELECT renewal_reminders, expiry_notifications, payment_notifications FROM subscription_preferences WHERE user_id = ?')
    .get(req.userId);

  return res.json({
    success: true,
    data: {
      renewal_reminders: row ? Boolean(row.renewal_reminders) : true,
      expiry_notifications: row ? Boolean(row.expiry_notifications) : true,
      payment_notifications: row ? Boolean(row.payment_notifications) : true,
    },
  });
};

export const updatePreferences = async (req, res, _next, db) => {
  const renewal = req.body?.renewal_reminders === false ? 0 : 1;
  const expiry = req.body?.expiry_notifications === false ? 0 : 1;
  const payment = req.body?.payment_notifications === false ? 0 : 1;
  const nowIso = new Date().toISOString();

  await db.prepare(`
    INSERT INTO subscription_preferences (user_id, renewal_reminders, expiry_notifications, payment_notifications, updated_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      renewal_reminders = excluded.renewal_reminders,
      expiry_notifications = excluded.expiry_notifications,
      payment_notifications = excluded.payment_notifications,
      updated_at = excluded.updated_at
  `).run(req.userId, renewal, expiry, payment, nowIso);

  return res.json({
    success: true,
    data: {
      renewal_reminders: Boolean(renewal),
      expiry_notifications: Boolean(expiry),
      payment_notifications: Boolean(payment),
    },
  });
};
