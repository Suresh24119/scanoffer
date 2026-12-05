import { randomUUID } from 'node:crypto';
import { cleanString } from '../../utils/helpers.js';

function layout(title, bodyHtml) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title} · ScanOffer</title>
  <style>
    body { font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #F7FEE7; color: #111827; margin: 0; padding: 24px; line-height: 1.65; }
    main { max-width: 780px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E5E7EB; border-radius: 18px; padding: 32px; box-shadow: 0 4px 20px rgba(17,24,39,0.04); }
    header { border-bottom: 1px solid #E5E7EB; padding-bottom: 16px; margin-bottom: 20px; }
    h1 { margin: 0 0 6px; font-size: 28px; color: #111827; }
    h2 { font-size: 18px; margin-top: 24px; margin-bottom: 8px; color: #111827; }
    p, li { color: #374151; font-size: 14px; }
    ul { padding-left: 20px; }
    .badge { display: inline-block; background: #ECFCCB; color: #365314; padding: 4px 12px; border-radius: 999px; font-size: 12px; font-weight: 700; margin-bottom: 10px; }
    .meta { color: #6B7280; font-size: 12px; }
    nav { display: flex; gap: 16px; margin-top: 24px; padding-top: 16px; border-top: 1px solid #E5E7EB; font-size: 13px; }
    a { color: #111827; font-weight: 600; }
    input, textarea { width: 100%; padding: 10px 12px; border: 1px solid #D1D5DB; border-radius: 10px; margin: 6px 0 12px; font-size: 14px; box-sizing: border-box; }
    button { background: #111827; color: #BEF264; border: none; border-radius: 10px; padding: 12px 18px; font-weight: 700; font-size: 14px; cursor: pointer; }
  </style>
</head>
<body>
  <main>
    ${bodyHtml}
    <nav>
      <a href="/privacy-policy">Privacy Policy</a>
      <a href="/terms">Terms &amp; Conditions</a>
      <a href="/account-deletion">Account Deletion</a>
    </nav>
  </main>
</body>
</html>`;
}

export const renderPrivacyPolicy = (_req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.send(
    layout(
      'Privacy Policy',
      `
      <header>
        <span class="badge">ScanOffer Legal</span>
        <h1>Privacy Policy</h1>
        <div class="meta">Effective Date: 04 December 2026 · Developer: ScanOffer</div>
      </header>

      <p>ScanOffer ("we", "our", or "us") respects your privacy and is committed to protecting the personal and business information you share when using the ScanOffer mobile application, public QR landing pages, and related services.</p>

      <h2>1. Information We Collect</h2>
      <ul>
        <li><strong>Account Information:</strong> Name, email address, and mobile phone number used to create and secure your merchant account.</li>
        <li><strong>Business &amp; QR Content:</strong> Shop name, category, location, offers, menus, product catalogues, links, and files (images/PDFs) you upload to publish Dynamic QR Codes.</li>
        <li><strong>Privacy-Conscious Scan Analytics:</strong> When a customer scans a QR code, we record aggregate visit timestamps, device category, and browser type without collecting precise GPS coordinates or persistent advertising IDs.</li>
        <li><strong>Device Push Tokens:</strong> If you enable notifications, we store your Expo push token to deliver scan alerts and business updates.</li>
      </ul>

      <h2>2. Device Permissions Used</h2>
      <ul>
        <li><strong>Camera:</strong> Used solely to scan QR codes and verify customer coupons. ScanOffer does not record audio or background video.</li>
        <li><strong>Photos / Media Library:</strong> Used only when you explicitly choose an image or PDF to upload or scan from your gallery.</li>
        <li><strong>Notifications:</strong> Optional permission to receive scan milestones, offer reminders, and account alerts.</li>
      </ul>

      <h2>3. How We Use Information</h2>
      <ul>
        <li>To operate, maintain, and secure Dynamic QR resolution and merchant dashboards.</li>
        <li>To prevent fraud, duplicate coupon redemptions, and abusive QR destinations.</li>
        <li>To send essential account, security, and transactional notifications.</li>
      </ul>

      <h2>4. Data Sharing &amp; Security</h2>
      <p>We do not sell your personal data. Passwords and security PINs are stored using cryptographic hashing, and API traffic is protected using bearer token authentication and HTTPS encryption in transit.</p>

      <h2>5. Data Retention &amp; Account Deletion</h2>
      <p>You may delete your merchant account and associated data at any time from inside the app under <strong>Profile → Delete Account</strong>, or by submitting a request on our <a href="/account-deletion">Account Deletion page</a>.</p>

      <h2>6. Children's Privacy</h2>
      <p>ScanOffer is a business-to-business merchant application and is not directed to children under 13.</p>

      <h2>7. Contact Us</h2>
      <p>If you have privacy questions or data requests, contact us at <strong>saraswatibalniketan96@gmail.com</strong> or call <strong>+91 7014148326</strong>.</p>
      `,
    ),
  );
};

export const renderTerms = (_req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.send(
    layout(
      'Terms & Conditions',
      `
      <header>
        <span class="badge">ScanOffer Legal</span>
        <h1>Terms &amp; Conditions</h1>
        <div class="meta">Effective Date: 04 December 2026</div>
      </header>
      <p>By using ScanOffer, merchants agree to comply with applicable laws and not publish deceptive, unlawful, or malicious destinations on Dynamic QR Codes.</p>
      <h2>1. Permanent Dynamic QR Codes</h2>
      <p>Permanent QR URLs remain active unless archived, deleted by the merchant, or blocked for policy violations.</p>
      <h2>2. Subscriptions &amp; Quotas</h2>
      <p>Resource limits (QR codes, businesses, storage, staff) apply according to the merchant's active plan.</p>
      <h2>3. Contact</h2>
      <p>Support: <strong>saraswatibalniketan96@gmail.com</strong> · Phone: <strong>+91 7014148326</strong></p>
      `,
    ),
  );
};

export const renderAccountDeletionPage = (_req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.send(
    layout(
      'Account Deletion',
      `
      <header>
        <span class="badge">Google Play Data Safety</span>
        <h1>Request Account &amp; Data Deletion</h1>
        <div class="meta">ScanOffer Merchant Account Deletion</div>
      </header>
      <p>You can delete your ScanOffer merchant account immediately inside the mobile app (<strong>Profile → Delete Account</strong>) or submit a verified web request below.</p>
      <form method="POST" action="/account-deletion">
        <label>Registered Email or Phone *</label>
        <input name="identifier" required placeholder="merchant@example.com or +9198XXXXXXXX" />
        <label>Reason (optional)</label>
        <textarea name="reason" rows="3" placeholder="Optional feedback"></textarea>
        <button type="submit">Submit Deletion Request</button>
      </form>
      `,
    ),
  );
};

export const submitPublicDeletionRequest = async (req, res, _next, db) => {
  const identifier = cleanString(req.body?.identifier, 160).toLowerCase();
  const reason = cleanString(req.body?.reason, 400);
  if (!identifier) {
    return res.status(400).send(layout('Account Deletion', '<h1>Invalid Request</h1><p>Please enter your registered email or phone number.</p>'));
  }
  const user = await db.prepare('SELECT id FROM users WHERE LOWER(email) = ? OR phone = ? LIMIT 1').get(identifier, identifier);
  if (user) {
    await db.prepare("INSERT INTO account_deletion_requests (id, user_id, reason, status, requested_at) VALUES (?, ?, ?, 'pending', ?)")
      .run(randomUUID(), user.id, reason || 'Web deletion request', new Date().toISOString());
  }
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.send(
    layout(
      'Request Received',
      `<h1>Deletion Request Recorded</h1><p>If an account matches <strong>${identifier.replace(/[<>&"]/g, '')}</strong>, your deletion request has been logged for verification and processing.</p>`,
    ),
  );
};
