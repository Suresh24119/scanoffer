import { randomUUID } from 'node:crypto';
import { CARD_TYPES } from '../../config/qrTypes.js';
import { sendExpoPushNotification } from '../../service/pushNotification/index.js';
import { cleanString, escapeHtml } from '../../utils/helpers.js';
import { getCatalogueItems } from '../products/cataloguesController.js';

async function renderProductCatalogue(db, res, qr, catalogueId) {
  const catalogue = await db.prepare(`
    SELECT id,business_id AS businessId,name,description,selection_mode AS selectionMode,
      settings_json AS settingsJson,status
    FROM catalogues WHERE id=? AND business_id=?
  `).get(catalogueId, qr.businessId);
  if (!catalogue || catalogue.status !== 'published') {
    return res.status(404).send('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Catalogue unavailable</title><body style="font-family:system-ui;background:#f7fee7;color:#111827;display:grid;place-items:center;min-height:100vh;margin:0;padding:20px"><main style="max-width:420px;background:white;border:1px solid #d1d5db;border-radius:20px;padding:28px;text-align:center"><h1>Catalogue unavailable</h1><p>This product catalogue is not currently published.</p></main></body></html>');
  }
  let settings = {};
  try { settings = JSON.parse(catalogue.settingsJson || '{}'); } catch { settings = {}; }
  const items = await getCatalogueItems(db, catalogue);
  await db.prepare(`INSERT INTO product_analytics_events (id,business_id,catalogue_id,event_type,source_slug,created_at) VALUES (?,?,?,?,?,?)`)
    .run(randomUUID(), qr.businessId, catalogue.id, 'catalogue_view', qr.slug, new Date().toISOString());
  const whatsappNumber = String(settings.whatsapp_number || '').replace(/\D/g, '');
  const cards = items.map((item) => {
    const name = escapeHtml(item.name);
    const description = escapeHtml(item.description || '');
    const image = item.imageUrl ? `<img src="${escapeHtml(item.imageUrl)}" alt="${name}" loading="lazy">` : '<div class="placeholder" aria-hidden="true">Product</div>';
    const price = settings.show_prices === false ? '' : `<p class="price">${item.mrp > item.sellingPrice ? `<del>${escapeHtml(item.currency)} ${Number(item.mrp).toFixed(2)}</del> ` : ''}<strong>${escapeHtml(item.currency)} ${Number(item.sellingPrice).toFixed(2)}</strong></p>`;
    const availability = item.availability === 'out_of_stock' ? '<span class="badge sold">Out of stock</span>' : '<span class="badge available">In stock</span>';
    const enquiry = settings.enable_whatsapp_enquiry !== false && whatsappNumber
      ? `<a class="enquiry" href="https://wa.me/${whatsappNumber}?text=${encodeURIComponent(`Hi, I'm interested in ${item.name}`)}" target="_blank" rel="noopener">Ask about this product</a>`
      : '';
    const details = `<a class="details-link" href="/q/${encodeURIComponent(qr.slug)}/products/${encodeURIComponent(item.id)}">View product details</a>`;
    return `<article class="product" data-product-id="${escapeHtml(item.id)}" data-search="${escapeHtml(`${item.name} ${item.category} ${item.sku}`.toLowerCase())}">${image}<div class="copy"><span class="category">${escapeHtml(item.category || 'General')}</span><h2>${name}</h2>${description ? `<p class="description">${description}</p>` : ''}${availability}${price}${details}${enquiry}</div></article>`;
  }).join('');
  const content = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#111827"><title>${escapeHtml(catalogue.name)} · ${escapeHtml(qr.businessName)}</title><style>
    *{box-sizing:border-box}body{margin:0;background:#f7fee7;color:#111827;font-family:system-ui,-apple-system,"Segoe UI",sans-serif}.wrap{max-width:980px;margin:auto;padding:20px}.head{background:#111827;color:#fff;border-radius:24px;padding:24px;margin-bottom:18px}.brand{color:#bef264;font-size:13px;font-weight:700;letter-spacing:.04em}.head h1{font-size:clamp(24px,5vw,36px);margin:8px 0}.head p{margin:0;color:#d1d5db;line-height:1.6}.search{width:100%;min-height:50px;border:1px solid #d1d5db;border-radius:14px;padding:12px 16px;font-size:16px;margin:0 0 16px;background:#fff;color:#111827}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,270px),1fr));gap:14px}.product{overflow:hidden;background:#fff;border:1px solid #d1d5db;border-radius:20px}.product img,.placeholder{display:block;width:100%;height:190px;object-fit:cover;background:#ecfccb}.placeholder{display:grid;place-items:center;color:#4b5563;font-weight:700}.copy{padding:16px}.category{color:#4b5563;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.04em}.product h2{font-size:18px;line-height:1.35;margin:6px 0}.description{color:#4b5563;line-height:1.55;margin:8px 0}.badge{display:inline-block;border-radius:999px;padding:5px 9px;font-size:12px;font-weight:700}.available{background:#dcfce7;color:#166534}.sold{background:#fee2e2;color:#991b1b}.price{display:flex;gap:8px;align-items:center;margin:12px 0 0}.price del{color:#6b7280}.price strong{font-size:17px}.details-link{display:flex;align-items:center;min-height:48px;margin-top:8px;color:#365314;font-weight:800;text-decoration:none}.enquiry{display:flex;align-items:center;justify-content:center;min-height:48px;margin-top:12px;padding:10px 14px;border-radius:12px;background:#bef264;color:#111827;text-decoration:none;text-align:center;font-weight:800}.empty{background:white;border:1px solid #d1d5db;border-radius:16px;padding:24px;text-align:center;color:#4b5563}.footer{text-align:center;color:#4b5563;font-size:12px;padding:24px}.footer strong{color:#111827}@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto!important;transition:none!important}}</style></head><body><main class="wrap"><header class="head"><span class="brand">${escapeHtml(qr.businessName)}</span><h1>${escapeHtml(catalogue.name)}</h1>${catalogue.description ? `<p>${escapeHtml(catalogue.description)}</p>` : ''}</header><label for="catalogue-search" style="position:absolute;left:-9999px">Search products</label><input id="catalogue-search" class="search" type="search" placeholder="Search products" autocomplete="off"><section id="products" class="grid">${cards || '<p class="empty">No published products are available right now.</p>'}</section><p id="no-results" class="empty" hidden>No products match your search.</p><footer class="footer">Catalogue by <strong>ScanOffer</strong></footer></main><script>const input=document.getElementById('catalogue-search');const cards=[...document.querySelectorAll('.product')];const empty=document.getElementById('no-results');input.addEventListener('input',()=>{const q=input.value.trim().toLowerCase();let shown=0;for(const card of cards){const match=card.dataset.search.includes(q);card.hidden=!match;if(match)shown++}empty.hidden=shown>0||cards.length===0});</script></body></html>`;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
  const enquiryTracking = `<script>for(const link of document.querySelectorAll('.enquiry')){link.addEventListener('click',()=>{const productId=link.closest('.product')?.dataset.productId;fetch('/api/public/qr/${encodeURIComponent(qr.slug)}/events',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event_type:'enquiry',product_id:productId}),keepalive:true}).catch(()=>{})})}</script>`;
  const enquiryStyles = `<style>
    .contact-card{margin-top:18px;background:#fff;border:1px solid #d1d5db;border-radius:20px;padding:20px}
    .contact-card h2{margin:0 0 6px;font-size:20px}.contact-copy{margin:0 0 16px;color:#4b5563;line-height:1.55}
    .enquiry-form{display:grid;gap:12px}.enquiry-form label{display:grid;gap:6px;color:#374151;font-size:13px;font-weight:700}
    .enquiry-form input,.enquiry-form textarea{width:100%;min-height:48px;border:1px solid #d1d5db;border-radius:12px;padding:12px;font:inherit;color:#111827;background:#fff}
    .enquiry-form textarea{min-height:108px;resize:vertical}.enquiry-submit{min-height:50px;border:0;border-radius:12px;padding:12px 16px;background:#111827;color:#fff;font:inherit;font-weight:800;cursor:pointer}
    .enquiry-submit:disabled{opacity:.6;cursor:wait}.enquiry-feedback{min-height:20px;margin:0;color:#365314;font-size:13px;line-height:1.5}
    .enquiry-feedback[data-error="true"]{color:#991b1b}
  </style>`;
  const enquiryPanel = `<section class="contact-card" aria-labelledby="contact-shop-title"><h2 id="contact-shop-title">Ask the shop a question</h2><p class="contact-copy">Send an enquiry about a product. Your details are used to respond to this message.</p><form id="enquiry-form" class="enquiry-form" data-business-id="${escapeHtml(qr.businessId)}"><label for="enquiry-name">Your name</label><input id="enquiry-name" name="customerName" autocomplete="name" maxlength="100" required><label for="enquiry-phone">Phone (optional)</label><input id="enquiry-phone" name="customerPhone" type="tel" autocomplete="tel" inputmode="tel" maxlength="32" placeholder="Include country code if possible"><label for="enquiry-message">Your question</label><textarea id="enquiry-message" name="message" minlength="10" maxlength="500" required></textarea><button class="enquiry-submit" type="submit">Send enquiry</button><p id="enquiry-feedback" class="enquiry-feedback" role="status" aria-live="polite"></p></form></section>`;
  const enquiryScript = `<script>
    const enquiryForm=document.getElementById('enquiry-form');
    enquiryForm?.addEventListener('submit',async(event)=>{
      event.preventDefault();
      const button=enquiryForm.querySelector('button[type="submit"]');
      const feedback=document.getElementById('enquiry-feedback');
      if(!button||!feedback)return;
      button.disabled=true;button.textContent='Sending…';feedback.dataset.error='false';feedback.textContent='Sending your enquiry…';
      try{
        const response=await fetch('/api/customer/enquiries',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({businessId:enquiryForm.dataset.businessId,customerName:enquiryForm.elements.customerName.value.trim(),customerPhone:enquiryForm.elements.customerPhone.value.trim(),message:enquiryForm.elements.message.value.trim()})});
        const result=await response.json().catch(()=>({}));
        if(!response.ok||!result.success)throw new Error(result.error||'Could not send your enquiry. Please try again.');
        enquiryForm.reset();feedback.textContent=result.message||'Enquiry sent. The shop can now reply to you.';
      }catch(error){feedback.dataset.error='true';feedback.textContent=error.message||'Could not send your enquiry. Please try again.';}
      finally{button.disabled=false;button.textContent='Send enquiry';}
    });
  </script>`;
  const customerPage = content
    .replace('</style>', `${enquiryStyles}</style>`)
    .replace('<footer class="footer">Catalogue by', `${enquiryPanel}<footer class="footer">Catalogue by`)
    .replace('</body></html>', `${enquiryScript}${enquiryTracking}</body></html>`);
  return res.status(200).send(customerPage);
}

function classifyDevice(userAgent) {
  if (/android/i.test(userAgent)) return 'Android';
  if (/(iphone|ipad|ipod)/i.test(userAgent)) return 'iOS';
  return 'Other';
}

function classifyBrowser(userAgent) {
  if (/SamsungBrowser/i.test(userAgent)) return 'Samsung Internet';
  if (/Edg(?:e|A|iOS)?\//i.test(userAgent)) return 'Edge';
  if (/OPR\//i.test(userAgent)) return 'Opera';
  if (/(Firefox|FxiOS)\//i.test(userAgent)) return 'Firefox';
  if (/(CriOS|Chrome)\//i.test(userAgent)) return 'Chrome';
  if (/Safari\//i.test(userAgent)) return 'Safari';
  return 'Other';
}

export const controller = async (req, res, _next, db) => {
  const slug = cleanString(req.params.slug, 120);
  if (!slug) return res.status(404).send('Invalid QR Code URL');

  const qr = await db.prepare(`
    SELECT q.id, q.title, q.slug, q.status, q.is_archived AS isArchived,
           COALESCE(q.moderation_status, 'active') AS moderationStatus, q.business_id AS businessId,
           COALESCE(c.content_type, 'offer') AS contentType,
           COALESCE(c.destination, '') AS destination,
           COALESCE(c.description, '') AS description,
           COALESCE(c.content_json, '{}') AS contentJson,
           COALESCE(c.content_version, 1) AS contentVersion,
           COALESCE(c.expires_at, '') AS expiresAt,
           COALESCE(c.fallback_mode, 'business_page') AS fallbackMode,
           b.user_id AS ownerUserId,
           b.business_name AS businessName,
           b.category,
           b.location
    FROM qr_codes q
    LEFT JOIN qr_contents c ON c.qr_id = q.id
    JOIN business_profiles b ON b.id = q.business_id
    WHERE q.slug = ?
  `).get(slug);

  if (!qr) {
    return res.status(404).send(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>QR Code Not Found</title>
        <style>
          body { font-family: -apple-system, sans-serif; background: #F9FAFB; color: #0F172A; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 20px; box-sizing: border-box; }
          .card { background: #fff; border: 1px solid #DDE7ED; border-radius: 12px; padding: 24px; max-width: 400px; text-align: center; }
          h1 { font-size: 20px; margin-bottom: 8px; color: #162D4A; }
          p { font-size: 14px; color: #64748B; line-height: 1.5; }
        </style>
      </head>
      <body>
        <div class="card">
          <h1>QR Code Not Found</h1>
          <p>This dynamic QR code may have expired or been removed by the merchant.</p>
        </div>
      </body>
      </html>
    `);
  }

  if (qr.status === 'paused' || qr.isArchived || qr.moderationStatus === 'blocked') {
    let blockCase = null;
    if (qr.moderationStatus === 'blocked') {
      blockCase = await db
        .prepare('SELECT reason_code AS reasonCode, description FROM qr_moderation_cases WHERE qr_code_id = ? ORDER BY created_at DESC LIMIT 1')
        .get(qr.id)
        .catch(() => null);
    }
    const isBlocked = qr.moderationStatus === 'blocked';
    const badgeLabel = isBlocked ? 'QR Code Blocked' : 'Temporarily Unavailable';
    const heading = isBlocked ? 'This QR Code Has Been Blocked' : 'QR Code Temporarily Paused';
    const message = isBlocked
      ? blockCase?.description || 'This QR code was blocked by platform administration. Please update your subscription plan or contact support to restore access.'
      : 'This QR code is currently paused or archived by the merchant.';

    return res.status(403).send(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>${escapeHtml(badgeLabel)} - ${escapeHtml(qr.businessName)}</title>
        <style>
          body { font-family: -apple-system, sans-serif; background: #F9FAFB; color: #0F172A; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 20px; box-sizing: border-box; }
          .card { background: #fff; border: 1px solid ${isBlocked ? '#FECACA' : '#DDE7ED'}; border-radius: 14px; padding: 26px; max-width: 420px; text-align: center; box-shadow: 0 10px 26px rgba(15, 23, 42, 0.06); }
          .badge { display: inline-block; background: ${isBlocked ? '#FEF2F2' : '#FFFBEB'}; color: ${isBlocked ? '#B91C1C' : '#D97706'}; padding: 5px 12px; border-radius: 999px; font-size: 12px; font-weight: 700; margin-bottom: 12px; }
          h1 { font-size: 20px; margin-bottom: 8px; color: #162D4A; }
          p { font-size: 14px; color: #475569; line-height: 1.55; }
        </style>
      </head>
      <body>
        <div class="card">
          <div class="badge">${escapeHtml(badgeLabel)}</div>
          <h1>${escapeHtml(heading)}</h1>
          <p>${escapeHtml(message)}</p>
        </div>
      </body>
      </html>
    `);
  }

  // Log the scan event to SQLite for live analytics tracking
  const scanId = randomUUID();
  const scannedAt = new Date().toISOString();
  const userAgent = String(req.get('user-agent') || '');
  const deviceType = classifyDevice(userAgent);
  const browserType = classifyBrowser(userAgent);
  await db.prepare(`
    INSERT INTO scan_events (id, qr_code_id, scanned_at, device_type, browser_type, content_version)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(scanId, qr.id, scannedAt, deviceType, browserType, Number(qr.contentVersion || 1));

  // Best-effort Expo Push Notification to merchant on scan
  db.prepare('SELECT expo_push_token FROM push_tokens WHERE user_id = ?').all(qr.ownerUserId)
    .then((rows) => {
      const tokens = rows.map((r) => r.expo_push_token);
      if (tokens.length > 0) {
        sendExpoPushNotification(tokens, {
          title: 'New QR Scan!',
          body: `"${qr.title}" was just scanned by a customer.`,
          data: { qrId: qr.id, slug: qr.slug, scannedAt },
        });
      }
    })
    .catch(() => {});

  let contentData = {};
  try {
    const parsed = JSON.parse(qr.contentJson || '{}');
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) contentData = parsed;
  } catch {
    contentData = {};
  }
  if (qr.contentType === 'product_list' && contentData.catalogue_id) {
    return renderProductCatalogue(db, res, qr, cleanString(contentData.catalogue_id, 80));
  }
  const contentFiles = Array.isArray(contentData.files) ? contentData.files : [];
  const expiryMs = qr.expiresAt ? Date.parse(qr.expiresAt) : NaN;
  if (Number.isFinite(expiryMs) && expiryMs <= Date.now() && qr.fallbackMode === 'business_page') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.status(200).send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(qr.businessName)}</title><style>body{font-family:system-ui,sans-serif;background:#f7fee7;color:#111827;display:grid;place-items:center;min-height:100vh;margin:0;padding:20px;box-sizing:border-box}.card{width:min(100%,440px);background:#fff;border:1px solid #d1d5db;border-radius:20px;padding:28px;text-align:center}.badge{display:inline-block;padding:6px 12px;border-radius:999px;background:#ecfccb;font-size:12px;font-weight:700}h1{margin:16px 0 8px}p{color:#4b5563;line-height:1.6}</style></head><body><main class="card"><span class="badge">Offer ended</span><h1>${escapeHtml(qr.businessName)}</h1><p>${escapeHtml(qr.title)} has ended. Visit the shop or contact the business for current offers.</p>${qr.location ? `<p>${escapeHtml(qr.location)}</p>` : ''}</main></body></html>`);
  }

  const dest = (contentFiles[0]?.file_url || contentData.url || qr.destination || '').trim();
  const isHttpUrl = /^https?:\/\//i.test(dest);

  // If it's a direct website or review redirect
  if ((qr.contentType === 'website' || qr.contentType === 'review') && isHttpUrl) {
    res.setHeader('Cache-Control', 'no-store');
    return res.redirect(302, dest);
  }

  const isPdf = /\.pdf($|\?)/i.test(dest) || qr.contentType === 'pdf' || contentFiles[0]?.mime_type === 'application/pdf';
  const imageFiles = contentFiles.filter((file) => String(file.mime_type || '').startsWith('image/'));
  const isImage = /\.(jpg|jpeg|png|webp|gif|svg)($|\?)/i.test(dest) || qr.contentType === 'image' || qr.contentType === 'gallery' || imageFiles.length > 0;
  const isVideoFile = /\.(mp4|mov|webm|m4v)($|\?)/i.test(dest);
  const isVideo = isVideoFile || qr.contentType === 'video';
  const isWhatsapp = qr.contentType === 'whatsapp';
  const isLocation = qr.contentType === 'location';
  const isCard = qr.contentType === 'card' || qr.contentType.startsWith('card:');

  const matchedCard = isCard ? CARD_TYPES.find((c) => c.contentType === qr.contentType) : null;
  const cardMeta = isCard
    ? {
        badge: matchedCard?.badge || '💼 Digital Card',
        themeColor: matchedCard?.accentColor || '#162D4A',
      }
    : null;

  const whatsappUrl = isWhatsapp
    ? (isHttpUrl ? dest : `https://wa.me/${String(contentData.phone || dest).replace(/\D/g, '')}`)
    : '';

  const locationUrl = isLocation
    ? (isHttpUrl ? dest : `https://maps.google.com/?q=${encodeURIComponent(dest)}`)
    : '';

  const badgeLabel = contentData.discount_value
    ? `${contentData.discount_value}${contentData.discount_type === 'fixed' ? ' OFF' : '% OFF'}`
    : cardMeta
    ? cardMeta.badge
    : isPdf
      ? 'Digital PDF Document'
      : isImage
        ? 'Menu & Offer Photo'
        : isVideo
          ? 'Video Showcase'
          : isWhatsapp
            ? 'WhatsApp Connect'
            : isLocation
              ? 'Store Location'
              : 'Active Store Offer';

  const customerLinks = Array.isArray(contentData.links)
    ? contentData.links.filter((link) => link?.is_active !== false && link?.isActive !== false && link?.title && /^(https?:\/\/|tel:|mailto:)/i.test(String(link?.url || '')))
    : [];
  const linksHtml = customerLinks.map((link) => `<a href="${escapeHtml(link.url)}" class="action-btn" target="_blank" rel="noopener">${escapeHtml(link.title)} &rarr;</a>`).join('');
  const productIds = Array.isArray(contentData.product_ids) ? contentData.product_ids.map((id) => String(id)) : [];
  let productsHtml = '';
  if (qr.contentType === 'product_list' && productIds.length) {
    const products = await db.prepare(`
      SELECT id, name, description, price, sale_price, image_url FROM products
      WHERE business_id = ? AND is_available = 1
    `).all(qr.businessId);
    productsHtml = products.filter((item) => productIds.includes(item.id)).map((item) => `
      <article class="product-card">${item.image_url ? `<img src="${escapeHtml(item.image_url)}" alt="${escapeHtml(item.name)}" />` : ''}
        <strong>${escapeHtml(item.name)}</strong>${item.description ? `<p>${escapeHtml(item.description)}</p>` : ''}
        <span>${item.sale_price > 0 ? `<s>₹${Number(item.price).toFixed(2)}</s> ` : ''}₹${Number(item.sale_price > 0 ? item.sale_price : item.price).toFixed(2)}</span>
      </article>
    `).join('');
  }

  const html = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
      <title>${escapeHtml(qr.title)} - ${escapeHtml(qr.businessName)}</title>
      <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
          background: #F7FEE7;
          color: #111827;
          display: flex;
          flex-direction: column;
          align-items: center;
          min-height: 100vh;
          padding: 16px;
        }
        .container { width: 100%; max-width: 480px; margin: auto; }
        .header-card {
          background: ${cardMeta ? cardMeta.themeColor : '#111827'};
          color: #fff;
          border-radius: 18px;
          padding: 20px;
          margin-bottom: 12px;
          text-align: center;
        }
        .store-name { font-size: 22px; font-weight: 800; margin-bottom: 4px; letter-spacing: 0.3px; }
        .store-meta { font-size: 12px; color: #CBD5E1; }
        .offer-card {
          background: #ffffff;
          border: 1px solid #DDE7ED;
          border-radius: 12px;
          padding: 24px 20px;
          margin-bottom: 12px;
          text-align: center;
        }
        .offer-badge {
          display: inline-block;
          background: #FFF4EB;
          color: #E87722;
          border: 1px solid #F38C38;
          font-size: 11px;
          font-weight: 700;
          text-transform: uppercase;
          padding: 4px 10px;
          border-radius: 6px;
          margin-bottom: 12px;
          letter-spacing: 0.5px;
        }
        .offer-title { font-size: 24px; font-weight: 800; color: #162D4A; margin-bottom: 10px; line-height: 1.3; }
        .offer-desc { font-size: 14px; color: #64748B; line-height: 1.6; margin-bottom: 18px; }
        .text-highlight-box {
          background: #F8FAFC;
          border: 1.5px dashed #162D4A;
          border-radius: 10px;
          padding: 16px;
          margin: 14px 0;
          font-size: 16px;
          font-weight: 700;
          color: #162D4A;
          word-break: break-word;
        }
        .image-preview-container, .video-preview-container {
          margin: 16px 0;
          border-radius: 10px;
          overflow: hidden;
          border: 1px solid #DDE7ED;
          background: #F8FAFC;
        }
        .uploaded-image, .uploaded-video {
          width: 100%;
          height: auto;
          max-height: 480px;
          object-fit: contain;
          display: block;
          background: #000;
        }
        .pdf-preview-card {
          background: #F8FAFC;
          border: 2px dashed #CBD5E1;
          border-radius: 10px;
          padding: 24px 16px;
          margin: 16px 0;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 10px;
        }
        .pdf-icon { font-size: 48px; }
        .pdf-title { font-size: 16px; font-weight: 700; color: #162D4A; }
        .pdf-subtitle { font-size: 12px; color: #64748B; }
        .product-card { border: 1px solid #DDE7ED; border-radius: 10px; padding: 12px; margin: 10px 0; text-align: left; }
        .product-card img { width: 100%; max-height: 220px; object-fit: cover; border-radius: 8px; margin-bottom: 10px; }
        .product-card p { color: #64748B; font-size: 13px; margin: 6px 0; }
        .action-btn {
          display: block;
          width: 100%;
          background: #E87722;
          color: #ffffff;
          text-decoration: none;
          font-size: 15px;
          font-weight: 700;
          padding: 14px 20px;
          border-radius: 8px;
          text-align: center;
          transition: opacity 0.2s;
          margin-top: 10px;
        }
        .action-btn:hover { opacity: 0.9; }
        .secondary-btn { background: #162D4A; }
        .whatsapp-btn { background: #16A34A; }
        .footer { text-align: center; font-size: 11px; color: #94A3B8; margin-top: 20px; }
        .footer span { font-weight: 700; color: #162D4A; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header-card">
          <div class="store-name">${escapeHtml(qr.businessName)}</div>
          <div class="store-meta">${escapeHtml(qr.category)}${qr.location ? ` • ${escapeHtml(qr.location)}` : ''}</div>
        </div>

        <div class="offer-card">
          <span class="offer-badge">${badgeLabel}</span>
          <h1 class="offer-title">${escapeHtml(qr.title)}</h1>
          ${qr.description ? `<p class="offer-desc">${escapeHtml(qr.description)}</p>` : ''}

          ${isImage && imageFiles.length ? imageFiles.map((file) => `
            <div class="image-preview-container"><a href="${escapeHtml(file.file_url)}" target="_blank" rel="noopener"><img src="${escapeHtml(file.file_url)}" class="uploaded-image" alt="${escapeHtml(file.title || qr.title)}" /></a></div>
          `).join('') : isImage && dest ? `
            <div class="image-preview-container">
              <a href="${escapeHtml(dest)}" target="_blank" rel="noopener">
                <img src="${escapeHtml(dest)}" class="uploaded-image" alt="${escapeHtml(qr.title)}" />
              </a>
            </div>
            <a href="${escapeHtml(dest)}" class="action-btn" target="_blank" rel="noopener">
              🔍 Tap to View Full High-Res Image &rarr;
            </a>
          ` : ''}

          ${isVideo && dest ? (isVideoFile ? `
            <div class="video-preview-container">
              <video controls playsinline class="uploaded-video" src="${escapeHtml(dest)}"></video>
            </div>
            <a href="${escapeHtml(dest)}" class="action-btn" target="_blank" rel="noopener">
              ▶ Open Video in Fullscreen &rarr;
            </a>
          ` : `
            <a href="${escapeHtml(isHttpUrl ? dest : `https://${dest}`)}" class="action-btn" target="_blank" rel="noopener">
              ▶ Watch Video Now &rarr;
            </a>
          `) : ''}

          ${isPdf && dest ? `
            <div class="pdf-preview-card">
              <div class="pdf-icon">📄</div>
              <div class="pdf-title">${escapeHtml(qr.title)}</div>
              <div class="pdf-subtitle">Tap below to view full PDF menu / document</div>
            </div>
            <a href="${escapeHtml(dest)}" class="action-btn secondary-btn" target="_blank" rel="noopener">
              📖 Open &amp; View PDF Menu &rarr;
            </a>
            <a href="${escapeHtml(dest)}" download class="action-btn" target="_blank" rel="noopener">
              ⬇ Download PDF File
            </a>
          ` : ''}

          ${isWhatsapp && dest ? `
            <a href="${escapeHtml(whatsappUrl)}" class="action-btn whatsapp-btn" target="_blank" rel="noopener">
              💬 Chat on WhatsApp &rarr;
            </a>
          ` : ''}

          ${isLocation && dest ? `
            <div class="text-highlight-box">📍 ${escapeHtml(dest)}</div>
            <a href="${escapeHtml(locationUrl)}" class="action-btn secondary-btn" target="_blank" rel="noopener">
              🗺 Open in Google Maps &rarr;
            </a>
          ` : ''}

          ${customerLinks.length ? linksHtml : ''}
          ${productsHtml}
          ${contentData.terms ? `<div class="text-highlight-box">${escapeHtml(contentData.terms)}</div>` : ''}

          ${qr.contentType === 'coupon' || contentData.coupon_code ? `
            <button type="button" id="claim-coupon-btn" class="action-btn" style="background:#111827;color:#BEF264;border:none;cursor:pointer;width:100%;padding:14px;border-radius:12px;font-weight:700;font-size:15px;margin-top:10px;">
              🎟 Claim Coupon Now
            </button>
            <div id="coupon-result" style="display:none;margin-top:10px;padding:12px;border-radius:10px;background:#ECFCCB;color:#365314;font-weight:700;"></div>
          ` : ''}

          ${qr.contentType === 'feedback' ? `
            <form id="feedback-form" style="margin-top:14px;text-align:left;display:grid;gap:10px;">
              <label style="font-size:13px;font-weight:700;">Rate your experience (1-5)</label>
              <select id="fb-rating" style="padding:10px;border-radius:10px;border:1px solid #CBD5E1;font-size:14px;">
                <option value="5">5 ★ Excellent</option>
                <option value="4">4 ★ Good</option>
                <option value="3">3 ★ Average</option>
                <option value="2">2 ★ Needs Improvement</option>
                <option value="1">1 ★ Poor</option>
              </select>
              <input id="fb-name" type="text" placeholder="Your name (optional)" style="padding:10px;border-radius:10px;border:1px solid #CBD5E1;font-size:14px;" />
              <textarea id="fb-comment" rows="3" placeholder="Share your feedback..." style="padding:10px;border-radius:10px;border:1px solid #CBD5E1;font-size:14px;"></textarea>
              <button type="submit" style="background:#111827;color:#BEF264;border:none;cursor:pointer;padding:14px;border-radius:12px;font-weight:700;font-size:15px;">Submit Feedback</button>
              <div id="fb-status" style="font-size:13px;font-weight:600;color:#16A34A;"></div>
            </form>
          ` : ''}

          ${!isImage && !isVideo && !isPdf && !isWhatsapp && !isLocation && !customerLinks.length && !productsHtml && dest ? (isHttpUrl ? `
            <a href="${escapeHtml(dest)}" class="action-btn" data-track-event="offer_click" target="_blank" rel="noopener">
              View Details &amp; Claim Offer &rarr;
            </a>
          ` : `
            <div class="text-highlight-box">${escapeHtml(dest)}</div>
          `) : ''}
        </div>

        <div class="footer">
          Powered by <span>ScanOffer Dynamic QR</span> • Print Once, Update Anytime
        </div>
      </div>
      <script>
        (function () {
          var slug = ${JSON.stringify(qr.slug)};
          var version = ${Number(qr.contentVersion || 1)};
          var visitId = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now());
          function track(eventType, targetId) {
            try {
              fetch('/api/v1/public/qr/' + encodeURIComponent(slug) + '/events', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ event_type: eventType, visit_id: visitId, content_version: version, target_id: targetId || '' }),
                keepalive: true
              }).catch(function () {});
            } catch (e) {}
          }
          track('page_view');
          document.querySelectorAll('[data-track-event]').forEach(function (el) {
            el.addEventListener('click', function () { track(el.getAttribute('data-track-event')); });
          });
          var couponBtn = document.getElementById('claim-coupon-btn');
          if (couponBtn) {
            couponBtn.addEventListener('click', function () {
              couponBtn.disabled = true;
              fetch('/api/v1/public/qr/' + encodeURIComponent(slug) + '/coupons/claim', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ visit_id: visitId })
              }).then(function (r) { return r.json(); }).then(function (res) {
                var box = document.getElementById('coupon-result');
                if (box) {
                  box.style.display = 'block';
                  box.textContent = res && res.data && res.data.coupon_code ? ('Coupon Code: ' + res.data.coupon_code) : (res.message || 'Coupon claimed!');
                }
              }).catch(function () { couponBtn.disabled = false; });
            });
          }
          var fbForm = document.getElementById('feedback-form');
          if (fbForm) {
            fbForm.addEventListener('submit', function (e) {
              e.preventDefault();
              var rating = Number(document.getElementById('fb-rating').value || 5);
              var name = document.getElementById('fb-name').value || '';
              var comment = document.getElementById('fb-comment').value || '';
              fetch('/api/v1/public/qr/' + encodeURIComponent(slug) + '/feedback', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ rating: rating, customer_name: name, comment: comment, visit_id: visitId })
              }).then(function (r) { return r.json(); }).then(function (res) {
                var st = document.getElementById('fb-status');
                if (st) st.textContent = (res && res.message) || 'Thank you for your feedback!';
                fbForm.reset();
              }).catch(function () {});
            });
          }
        })();
      </script>
    </body>
    </html>
  `;

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.send(html);
};
