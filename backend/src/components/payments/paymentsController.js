import { createHash, randomUUID } from 'node:crypto';
import { getPlanById } from '../../config/plans.js';
import { checkQrEligibility } from '../../service/subscription/index.js';
import { fetchRazorpayPaymentLink, verifyPaymentLinkSignature, verifyRazorpayWebhookSignature } from '../../service/payments/razorpay.js';
import { sendInvoiceEmail } from '../../service/mail/index.js';

export async function activatePaidPlan(db, userId, { planId, provider, providerPaymentId, amountPaise, checkoutId = '', billingCycle = 'monthly' }) {
  const plan = getPlanById(planId);
  const now = new Date();
  const nowIso = now.toISOString();
  const days = billingCycle === 'yearly' ? 365 : 30;
  const expiresAt = new Date(now.getTime() + days * 24 * 60 * 60 * 1000).toISOString();
  const paymentId = `pay_${randomUUID().slice(0, 12)}`;
  const invoiceId = `inv_${randomUUID().slice(0, 12)}`;
  const subscriptionId = `sub_${randomUUID().slice(0, 12)}`;
  const invoiceNumber = `SO-${now.getTime()}-${randomUUID().slice(0, 8).toUpperCase()}`;

  await db.exec('BEGIN IMMEDIATE');
  try {
    if (db.isPostgres) {
      await db.prepare('SELECT pg_advisory_xact_lock(hashtext(?))').get(String(providerPaymentId));
    }
    const business = await db.prepare(`
      SELECT id, plan FROM business_profiles WHERE user_id = ? ${db.isPostgres ? 'FOR UPDATE' : ''}
    `).get(userId);
    const prevPlan = business?.plan || 'free';
    const alreadyPaid = await db.prepare('SELECT id, user_id, checkout_id, plan_id, amount_paise FROM payments WHERE provider = ? AND provider_payment_id = ?')
      .get(provider, providerPaymentId);
    if (alreadyPaid) {
      if (
        alreadyPaid.user_id !== userId || alreadyPaid.checkout_id !== checkoutId ||
        Number(alreadyPaid.amount_paise) !== Number(amountPaise)
      ) {
        await db.exec('ROLLBACK');
        throw new Error('Payment identifier is already associated with a different checkout.');
      }
      if (checkoutId) {
        await db.prepare("UPDATE subscription_checkouts SET status = 'paid' WHERE id = ? AND user_id = ?")
          .run(checkoutId, userId);
      }
      await db.exec('COMMIT');
      const eligibility = await checkQrEligibility(db, userId);
      return { paymentId: alreadyPaid.id, plan: getPlanById(alreadyPaid.plan_id), eligibility };
    }

    await db.prepare(`
      UPDATE subscriptions
      SET status = 'superseded', auto_renew = 0, updated_at = ?
      WHERE user_id = ? AND status IN ('active', 'cancelled') AND expires_at > ?
    `).run(nowIso, userId, nowIso);

    await db.prepare(`
      INSERT INTO subscriptions (id, user_id, plan_id, provider, status, billing_cycle, starts_at, expires_at, auto_renew, created_at, updated_at)
      VALUES (?, ?, ?, ?, 'active', ?, ?, ?, 0, ?, ?)
    `).run(subscriptionId, userId, plan.id, provider, billingCycle, nowIso, expiresAt, nowIso, nowIso);

    await db.prepare(`
      INSERT INTO payments (id, user_id, checkout_id, plan_id, provider, provider_payment_id, amount_paise, currency, status, paid_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'INR', 'paid', ?)
    `).run(paymentId, userId, checkoutId, plan.id, provider, providerPaymentId, amountPaise, nowIso);

    await db.prepare(`
      INSERT INTO invoices (id, user_id, payment_id, invoice_number, plan_name, amount_paise, currency, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 'INR', ?)
    `).run(invoiceId, userId, paymentId, invoiceNumber, plan.name, amountPaise, nowIso);

    if (checkoutId) {
      await db.prepare('UPDATE subscription_checkouts SET status = ? WHERE id = ? AND user_id = ?')
        .run('paid', checkoutId, userId);
    }

    if (business) {
      await db.prepare('UPDATE business_profiles SET plan = ? WHERE id = ?').run(plan.id, business.id);
    }

    await db.prepare('INSERT INTO subscription_history (id, user_id, from_plan, to_plan, action, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(randomUUID(), userId, prevPlan, plan.id, 'upgraded', nowIso);

    await db.exec('COMMIT');
  } catch (err) {
    await db.exec('ROLLBACK').catch(() => {});
    throw err;
  }

  const userRow = await db.prepare('SELECT email, full_name FROM users WHERE id = ?').get(userId).catch(() => null);
  if (userRow?.email) {
    await sendInvoiceEmail({
      to: userRow.email,
      userName: userRow.full_name,
      invoiceNumber,
      planName: plan.name,
      billingCycle,
      amountInr: Math.round(Number(amountPaise || 0) / 100),
      paidAt: nowIso,
      paymentId,
    }).catch(() => {});
  }

  const eligibility = await checkQrEligibility(db, userId);
  return { paymentId, invoiceNumber, plan, eligibility };
}

export async function refreshRazorpayCheckout(db, userId, checkout) {
  if (checkout.status === 'paid') {
    const payment = await db.prepare('SELECT id FROM payments WHERE checkout_id = ? AND user_id = ? ORDER BY paid_at DESC LIMIT 1')
      .get(checkout.id, userId);
    const eligibility = await checkQrEligibility(db, userId);
    return { status: 'paid', paymentVerified: true, paymentId: payment?.id || '', eligibility };
  }
  if (checkout.status !== 'pending' || !checkout.payment_link_id) {
    return { status: checkout.status, paymentVerified: false };
  }

  const providerLink = await fetchRazorpayPaymentLink(checkout.payment_link_id);
  if (providerLink.reference_id !== checkout.id) {
    throw new Error('Provider reference mismatch');
  }

  if (
    providerLink.status === 'paid' &&
    String(providerLink.currency || '') === String(checkout.currency || 'INR') &&
    Number(providerLink.amount_paid || 0) === Number(checkout.amount_paise)
  ) {
    const payments = Array.isArray(providerLink.payments) ? providerLink.payments : [];
    const confirmedPayment = payments.find((item) => item.status === 'captured');
    const providerPaymentId = confirmedPayment?.payment_id || confirmedPayment?.id || '';
    if (!providerPaymentId) return { status: 'pending', paymentVerified: false };
    const activated = await activatePaidPlan(db, userId, {
      planId: checkout.plan_id,
      provider: 'razorpay',
      providerPaymentId,
      amountPaise: Number(providerLink.amount_paid),
      checkoutId: checkout.id,
      billingCycle: checkout.billing_cycle,
    });
    return { status: 'paid', paymentVerified: true, paymentId: activated.paymentId, eligibility: activated.eligibility };
  }

  if (['expired', 'cancelled'].includes(providerLink.status)) {
    await db.prepare('UPDATE subscription_checkouts SET status = ? WHERE id = ? AND user_id = ? AND status = \'pending\'')
      .run(providerLink.status, checkout.id, userId);
    return { status: providerLink.status, paymentVerified: false };
  }
  return { status: 'pending', paymentVerified: false };
}

export const verifyRazorpayPayment = async (req, res, _next, db) => {
  const checkoutId = String(req.body?.checkout_id || '');
  const paymentId = String(req.body?.razorpay_payment_id || '');
  const paymentLinkId = String(req.body?.razorpay_payment_link_id || '');
  const referenceId = String(req.body?.razorpay_payment_link_reference_id || '');
  const paymentStatus = String(req.body?.razorpay_payment_link_status || '');
  const signature = String(req.body?.razorpay_signature || '');

  if (!checkoutId || !paymentId || !paymentLinkId || !referenceId || paymentStatus !== 'paid') {
    return res.status(400).json({ success: false, code: 'PAYMENT_NOT_VERIFIED', error: 'A completed Razorpay Payment Link callback is required.' });
  }
  const checkout = await db.prepare('SELECT * FROM subscription_checkouts WHERE id = ? AND user_id = ?')
    .get(checkoutId, req.userId);
  if (!checkout || checkout.payment_link_id !== paymentLinkId || referenceId !== checkout.id) {
    return res.status(404).json({ success: false, code: 'CHECKOUT_NOT_FOUND', error: 'Checkout does not match this account.' });
  }
  if (!verifyPaymentLinkSignature({ paymentLinkId, referenceId, status: paymentStatus, paymentId, signature })) {
    return res.status(400).json({ success: false, code: 'PAYMENT_SIGNATURE_INVALID', error: 'Razorpay could not verify this payment response.' });
  }

  let providerLink;
  try {
    providerLink = await fetchRazorpayPaymentLink(paymentLinkId);
  } catch {
    return res.status(503).json({ success: false, code: 'PAYMENT_STATUS_UNAVAILABLE', error: 'Payment status could not be checked. Please retry.' });
  }
  const capturedPayment = (Array.isArray(providerLink.payments) ? providerLink.payments : [])
    .some((item) => item.status === 'captured' && [item.payment_id, item.id].includes(paymentId));
  if (
    providerLink.status !== 'paid' ||
    String(providerLink.currency || '') !== String(checkout.currency || 'INR') ||
    Number(providerLink.amount_paid || 0) !== Number(checkout.amount_paise) ||
    !capturedPayment
  ) {
    return res.status(409).json({ success: false, code: 'PAYMENT_NOT_CAPTURED', error: 'Razorpay has not confirmed the full payment yet.' });
  }

  const { paymentId: savedId, eligibility } = await activatePaidPlan(db, req.userId, {
    planId: checkout.plan_id,
    provider: 'razorpay',
    providerPaymentId: paymentId,
    amountPaise: Number(providerLink.amount_paid),
    checkoutId: checkout.id,
    billingCycle: checkout.billing_cycle,
  });
  const plan = getPlanById(checkout.plan_id);

  return res.json({
    success: true,
    message: 'Payment verified successfully',
    data: {
      payment_id: savedId,
      payment_status: 'paid',
      subscription_status: 'active',
      plan_id: plan.id,
      qr_limit: eligibility.qr_limit,
      qr_used: eligibility.qr_used,
      qr_remaining: eligibility.qr_remaining,
      can_create_qr: eligibility.allowed,
    },
  });
};

export const verifyGooglePlay = async (req, res, _next, db) => {
  return res.status(501).json({ success: false, code: 'PAYMENT_PROVIDER_UNAVAILABLE', error: 'Google Play purchase verification is not configured.' });
};

export const verifyAppStore = async (req, res, _next, db) => {
  return res.status(501).json({ success: false, code: 'PAYMENT_PROVIDER_UNAVAILABLE', error: 'App Store purchase verification is not configured.' });
};

export const getPaymentHistory = async (req, res, _next, db) => {
  const rows = await db.prepare('SELECT * FROM payments WHERE user_id = ? ORDER BY paid_at DESC LIMIT 50').all(req.userId);
  return res.json({ success: true, data: rows });
};

export const getPaymentDetails = async (req, res, _next, db) => {
  const row = await db.prepare('SELECT * FROM payments WHERE id = ? AND user_id = ?').get(req.params.id, req.userId);
  if (!row) return res.status(404).json({ success: false, error: 'Payment not found.' });
  return res.json({ success: true, data: row });
};

export const getInvoices = async (req, res, _next, db) => {
  const rows = await db.prepare('SELECT * FROM invoices WHERE user_id = ? ORDER BY created_at DESC LIMIT 50').all(req.userId);
  return res.json({ success: true, data: rows });
};

export const getInvoiceDetails = async (req, res, _next, db) => {
  const row = await db.prepare('SELECT * FROM invoices WHERE id = ? AND user_id = ?').get(req.params.id, req.userId);
  if (!row) return res.status(404).json({ success: false, error: 'Invoice not found.' });
  return res.json({ success: true, data: row });
};

export const downloadInvoice = async (req, res, _next, db) => {
  const row = await db.prepare('SELECT * FROM invoices WHERE id = ? AND user_id = ?').get(req.params.id, req.userId);
  if (!row) return res.status(404).send('Invoice not found');

  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  return res.send(
    `ScanOffer Invoice #${row.invoice_number}\nPlan: ${row.plan_name}\nAmount: INR ${row.amount_paise / 100}\nDate: ${row.created_at}\n`,
  );
};

export const handleWebhook = async (req, res, _next, db) => {
  if (req.path.includes('google-play') || req.path.includes('app-store')) {
    return res.status(501).json({ success: false, code: 'PAYMENT_PROVIDER_UNAVAILABLE', error: 'This store webhook is not configured.' });
  }
  const rawBody = req.rawBody;
  const signature = req.get('x-razorpay-signature') || '';
  if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
    return res.status(401).json({ success: false, code: 'WEBHOOK_SIGNATURE_INVALID', error: 'Webhook signature could not be verified.' });
  }
  let eventBody;
  try {
    eventBody = JSON.parse(rawBody.toString('utf8'));
  } catch {
    return res.status(400).json({ success: false, code: 'WEBHOOK_INVALID', error: 'Webhook body is invalid.' });
  }
  const provider = 'razorpay';
  const eventId = String(req.get('x-razorpay-event-id') || createHash('sha256').update(rawBody).digest('hex'));
  const eventType = String(eventBody?.event || 'webhook_event');

  const existing = await db
    .prepare('SELECT id FROM payment_webhook_events WHERE provider = ? AND event_id = ?')
    .get(provider, eventId);

  if (existing) {
    return res.json({ success: true, deduplicated: true, event: eventType });
  }

  if (eventType === 'payment_link.paid') {
    const link = eventBody?.payload?.payment_link?.entity;
    const payment = eventBody?.payload?.payment?.entity;
    const paymentLinkId = String(link?.id || '');
    const checkout = paymentLinkId
      ? await db.prepare('SELECT * FROM subscription_checkouts WHERE payment_link_id = ?').get(paymentLinkId)
      : null;
    if (
      !checkout || String(link?.reference_id || '') !== checkout.id || link?.status !== 'paid' ||
      String(link?.currency || '') !== String(checkout.currency || 'INR') ||
      Number(link?.amount_paid || 0) !== Number(checkout.amount_paise)
    ) {
      return res.status(400).json({ success: false, code: 'PAYMENT_LINK_MISMATCH', error: 'Payment Link details do not match a pending checkout.' });
    }
    const providerPaymentId = String(payment?.id || link?.payments?.[0]?.payment_id || link?.payments?.[0]?.id || '');
    if (!providerPaymentId) return res.status(400).json({ success: false, code: 'PAYMENT_ID_MISSING', error: 'The paid event did not include a payment identifier.' });
    await activatePaidPlan(db, checkout.user_id, {
      planId: checkout.plan_id,
      provider: 'razorpay',
      providerPaymentId,
      amountPaise: Number(link.amount_paid),
      checkoutId: checkout.id,
      billingCycle: checkout.billing_cycle,
    });
  }

  await db
    .prepare(`
      INSERT INTO payment_webhook_events (id, provider, event_id, event_type, payload, processed_at)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT (provider, event_id) DO NOTHING
    `)
    .run(randomUUID(), provider, eventId, eventType, JSON.stringify({
      event: eventType,
      payment_link_id: String(eventBody?.payload?.payment_link?.entity?.id || ''),
      reference_id: String(eventBody?.payload?.payment_link?.entity?.reference_id || ''),
      payment_id: String(eventBody?.payload?.payment?.entity?.id || ''),
      amount_paise: Number(eventBody?.payload?.payment_link?.entity?.amount_paid || 0),
      currency: String(eventBody?.payload?.payment_link?.entity?.currency || ''),
    }), new Date().toISOString());

  return res.json({ success: true, received: true, provider, event: eventType });
};
