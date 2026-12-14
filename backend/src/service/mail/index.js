import nodemailer from 'nodemailer';
import env from '../../config/env.js';
import Logger from '../logger/index.js';

let transporter = null;
const resendApiKey = (process.env.RESEND_API_KEY || '').trim();
const brevoApiKey = (process.env.BREVO_API_KEY || '').trim();

if (env.smtpHost && env.smtpUser && env.smtpPass) {
  transporter = nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpSecure,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
    auth: {
      user: env.smtpUser,
      pass: env.smtpPass,
    },
  });
}

export function isEmailConfigured() {
  return Boolean(transporter || resendApiKey || brevoApiKey);
}

function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function sendEmail({ to, subject, text, html }) {
  if (brevoApiKey) {
    const fromMatch = String(env.fromEmail || '').match(/^(.*?)<([^>]+)>$/);
    const sender = fromMatch
      ? { name: fromMatch[1].trim().replace(/^"|"$/g, '') || 'ScanOffer', email: fromMatch[2].trim() }
      : { name: 'ScanOffer', email: String(env.fromEmail || env.smtpUser || '').trim() };
    const toList = (Array.isArray(to) ? to : [to]).map((email) => ({ email }));

    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': brevoApiKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        sender,
        to: toList,
        subject,
        textContent: text,
        htmlContent: html,
      }),
    });
    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(`Brevo HTTP ${response.status} ${errText.slice(0, 80)}`);
    }
    return { success: true };
  }

  if (resendApiKey) {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: env.fromEmail,
        to: Array.isArray(to) ? to : [to],
        subject,
        text,
        html,
      }),
    });
    if (!response.ok) {
      throw new Error(`Resend HTTP ${response.status}`);
    }
    return { success: true };
  }

  if (!transporter) {
    throw new Error('Email service is not configured on this server.');
  }
  await transporter.sendMail({
    from: env.fromEmail,
    to,
    subject,
    text,
    html,
  });
  return { success: true };
}

export async function sendOtpEmail(email, code, type = 'verification', userName = '') {
  if (!isEmailConfigured()) {
    throw new Error('Email verification is not configured on this server.');
  }

  const displayName = (userName || '').trim() || email.split('@')[0];
  const safeName = escapeHtml(displayName);
  const safeCode = escapeHtml(code);
  const actionLabel = type === 'login' ? 'login authentication' : 'account verification';

  const subject =
    type === 'login'
      ? `[ScanOffer] Login verification code`
      : `[ScanOffer] Email verification code`;

  const textContent = [
    `Please verify your identity, ${displayName}`,
    '',
    `Here is your ScanOffer ${actionLabel} code:`,
    '',
    `${code}`,
    '',
    'This code is valid for 10 minutes and can only be used once.',
    "Please don't share this code with anyone: we'll never ask for it on the phone or via email.",
    '',
    'Thanks,',
    'The ScanOffer Team',
    '',
    "You're receiving this email because a verification code was requested for your ScanOffer account. If this wasn't you, please ignore this email.",
  ].join('\n');

  const htmlContent = `
    <div style="background-color: #FFFFFF; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif; color: #1F2328; padding: 32px 16px;">
      <div style="max-width: 540px; margin: 0 auto;">
        <div style="text-align: center; margin-bottom: 18px;">
          <div style="display: inline-block; width: 42px; height: 42px; line-height: 42px; border-radius: 10px; background-color: #111827; color: #BEF264; font-size: 18px; font-weight: 800; text-align: center;">
            SO
          </div>
        </div>

        <h2 style="text-align: center; font-size: 22px; font-weight: 400; color: #1F2328; margin: 0 0 22px 0;">
          Please verify your identity, <strong style="font-weight: 700;">${safeName}</strong>
        </h2>

        <div style="border: 1px solid #D0D7DE; border-radius: 6px; padding: 24px; background-color: #FFFFFF;">
          <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 1.5; color: #1F2328;">
            Here is your ScanOffer ${actionLabel} code:
          </p>

          <div style="text-align: center; margin: 22px 0 24px 0;">
            <span style="font-size: 28px; font-weight: 600; letter-spacing: 8px; color: #111827; font-family: 'Segoe UI', Helvetica, Arial, sans-serif;">${safeCode}</span>
          </div>

          <p style="margin: 0 0 14px 0; font-size: 14px; line-height: 1.5; color: #1F2328;">
            This code is valid for <strong>10 minutes</strong> and can only be used once.
          </p>

          <p style="margin: 0 0 18px 0; font-size: 14px; line-height: 1.5; color: #1F2328;">
            <strong>Please don't share this code with anyone:</strong> we'll never ask for it on the phone or via email.
          </p>

          <p style="margin: 0; font-size: 14px; line-height: 1.5; color: #1F2328;">
            Thanks,<br />
            The ScanOffer Team
          </p>
        </div>

        <p style="margin: 18px 0 0 0; font-size: 13px; line-height: 1.5; color: #656D76;">
          You're receiving this email because a verification code was requested for your ScanOffer account. If this wasn't you, please ignore this email.
        </p>

        <hr style="border: none; border-top: 1px solid #D8DEE4; margin: 24px 0 16px 0;" />

        <p style="text-align: center; font-size: 12px; color: #656D76; margin: 0;">
          ScanOffer, Inc. &middot; Dynamic QR &amp; Business Growth Platform
        </p>
      </div>
    </div>
  `;

  try {
    await sendEmail({
      to: email,
      subject,
      text: textContent,
      html: htmlContent,
    });
    Logger.info('[SMTP] Verification email delivered.');
  } catch (err) {
    const codeTag = err?.code || err?.responseCode || err?.message || 'UNKNOWN';
    Logger.error(`[SMTP] Verification email could not be delivered (${String(codeTag).slice(0, 60)}).`);
    throw new Error('Verification email could not be delivered. Please try again.');
  }

  return { success: true };
}

export async function sendInvoiceEmail({
  to,
  userName = '',
  invoiceNumber,
  planName,
  billingCycle = 'monthly',
  amountInr = 0,
  paidAt = new Date().toISOString(),
  paymentId = '',
}) {
  if (!to) return { sent: false, reason: 'No recipient email.' };
  if (!transporter) {
    Logger.info('[SMTP] Invoice generated (SMTP not configured).');
    return { sent: false, reason: 'SMTP not configured.' };
  }

  const displayName = escapeHtml((userName || '').trim() || to.split('@')[0]);
  const safeInvoice = escapeHtml(invoiceNumber);
  const safePlan = escapeHtml(planName);
  const safeCycle = escapeHtml(billingCycle);
  const safePaymentId = escapeHtml(paymentId);
  const formattedDate = new Date(paidAt).toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const subject = `ScanOffer Invoice #${invoiceNumber} - ${planName} Plan`;
  const text = `Hi ${displayName},\n\nThank you for your ScanOffer ${planName} (${billingCycle}) subscription.\nInvoice #: ${invoiceNumber}\nAmount Paid: INR ${amountInr}\nPayment ID: ${paymentId}\nDate: ${formattedDate}\n\nThank you,\nScanOffer Team`;
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; background: #f4f8fb; padding: 32px 16px;">
      <div style="max-width: 520px; margin: 0 auto; background: #ffffff; border: 1px solid #d1fae5; border-radius: 16px; padding: 28px;">
        <div style="display: inline-block; background: #ecfdf5; color: #065f46; padding: 5px 12px; border-radius: 999px; font-size: 12px; font-weight: 700;">
          ScanOffer Invoice
        </div>
        <h2 style="margin: 14px 0 6px; color: #162d4a; font-size: 22px;">Invoice #${safeInvoice}</h2>
        <p style="margin: 0 0 18px; color: #475569; font-size: 14px;">Hi ${displayName}, thank you for activating your ScanOffer subscription.</p>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin-bottom: 18px;">
          <tr><td style="padding: 8px 0; color: #64748b; border-bottom: 1px solid #e2e8f0;">Plan</td><td style="padding: 8px 0; text-align: right; font-weight: 700; border-bottom: 1px solid #e2e8f0;">${safePlan} (${safeCycle})</td></tr>
          <tr><td style="padding: 8px 0; color: #64748b; border-bottom: 1px solid #e2e8f0;">Amount Paid</td><td style="padding: 8px 0; text-align: right; font-weight: 800; color: #059669; border-bottom: 1px solid #e2e8f0;">&#8377;${amountInr}</td></tr>
          <tr><td style="padding: 8px 0; color: #64748b; border-bottom: 1px solid #e2e8f0;">Payment ID</td><td style="padding: 8px 0; text-align: right; border-bottom: 1px solid #e2e8f0;"><code>${safePaymentId}</code></td></tr>
          <tr><td style="padding: 8px 0; color: #64748b;">Date</td><td style="padding: 8px 0; text-align: right;">${escapeHtml(formattedDate)}</td></tr>
        </table>
        <p style="margin: 0; font-size: 12px; color: #64748b; text-align: center;">ScanOffer &middot; Dynamic QR &amp; Business Growth Platform</p>
      </div>
    </div>
  `;

  try {
    await sendEmail({ to, subject, text, html });
    Logger.info('[SMTP] Invoice email delivered.');
    return { sent: true };
  } catch {
    Logger.error('[SMTP] Invoice email delivery failed.');
    return { sent: false, reason: 'SMTP delivery failed.' };
  }
}
