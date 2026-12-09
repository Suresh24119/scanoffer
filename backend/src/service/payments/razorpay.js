import crypto from 'node:crypto';

const API_BASE = 'https://api.razorpay.com/v1';

export class RazorpayError extends Error {
  constructor(code, message, status = 502) {
    super(message);
    this.name = 'RazorpayError';
    this.code = code;
    this.status = status;
  }
}

export function razorpayIsConfigured() {
  return Boolean(
    process.env.RAZORPAY_KEY_ID?.trim()
    && process.env.RAZORPAY_KEY_SECRET?.trim()
    && process.env.RAZORPAY_WEBHOOK_SECRET?.trim(),
  );
}

function authHeaders() {
  if (!razorpayIsConfigured()) {
    throw new RazorpayError('PAYMENT_PROVIDER_NOT_CONFIGURED', 'Razorpay credentials are not configured on the API server.', 503);
  }
  const credentials = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64');
  return { Authorization: `Basic ${credentials}`, 'Content-Type': 'application/json' };
}

async function razorpayRequest(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      signal: options.signal ?? AbortSignal.timeout(15_000),
      headers: { ...authHeaders(), ...(options.headers || {}) },
    });
  } catch {
    throw new RazorpayError('PAYMENT_PROVIDER_UNAVAILABLE', 'Razorpay could not be reached. Please retry checkout.');
  }
  if (!response.ok) {
    const status = response.status;
    if (status === 401 || status === 403) {
      throw new RazorpayError('PAYMENT_PROVIDER_CONFIGURATION_ERROR', 'Razorpay rejected the configured API credentials.', 503);
    }
    throw new RazorpayError('PAYMENT_PROVIDER_ERROR', 'Razorpay could not complete this request. Please try again.');
  }
  try {
    return await response.json();
  } catch {
    throw new RazorpayError('PAYMENT_PROVIDER_ERROR', 'Razorpay returned an unreadable response.');
  }
}

export function createRazorpayPaymentLink({ checkoutId, amountPaise, planName, billingCycle, customer }) {
  const expiresAt = Math.floor(Date.now() / 1000) + 24 * 60 * 60;
  return razorpayRequest('/payment_links', {
    method: 'POST',
    body: JSON.stringify({
      amount: amountPaise,
      currency: 'INR',
      accept_partial: false,
      reference_id: checkoutId,
      description: `ScanOffer ${planName} ${billingCycle} plan`,
      customer: {
        name: customer.name,
        email: customer.email,
        contact: customer.phone,
      },
      notify: { sms: false, email: false },
      reminder_enable: false,
      expire_by: expiresAt,
      notes: { checkout_id: checkoutId, plan: planName.toLowerCase() },
    }),
  });
}

export function fetchRazorpayPaymentLink(paymentLinkId) {
  return razorpayRequest(`/payment_links/${encodeURIComponent(paymentLinkId)}`, { method: 'GET' });
}

function timingSafeHexEquals(expected, received) {
  if (!/^[0-9a-f]+$/i.test(received) || expected.length !== received.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(received, 'hex'));
}

export function verifyPaymentLinkSignature({ paymentLinkId, referenceId, status, paymentId, signature }) {
  if (!process.env.RAZORPAY_KEY_SECRET || !paymentLinkId || !referenceId || !status || !paymentId || !signature) return false;
  const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(`${paymentLinkId}|${referenceId}|${status}|${paymentId}`)
    .digest('hex');
  return timingSafeHexEquals(expected, signature);
}

export function verifyRazorpayWebhookSignature(rawBody, signature) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !Buffer.isBuffer(rawBody) || !signature) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  return timingSafeHexEquals(expected, signature);
}

