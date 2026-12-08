import { randomUUID } from 'node:crypto';
import { cleanString, escapeHtml } from '../../utils/helpers.js';

const unavailable = (res) => res.status(404).send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Product unavailable</title></head><body style="font-family:system-ui;background:#f7fee7;color:#111827;display:grid;place-items:center;min-height:100vh;margin:0;padding:20px"><main style="max-width:420px;background:white;border:1px solid #d1d5db;border-radius:20px;padding:28px;text-align:center"><h1>Product unavailable</h1><p>This product is not currently available in this catalogue.</p></main></body></html>`);

function parseObject(value) {
  try {
    const parsed = JSON.parse(value || '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch { return {}; }
}

function priceLabel(currency, amount) {
  return `${escapeHtml(currency || 'INR')} ${Number(amount || 0).toFixed(2)}`;
}

export const controller = async (req, res, _next, db) => {
  const slug = cleanString(req.params.slug, 120);
  const productId = cleanString(req.params.productId, 80);
  if (!slug || !productId) return unavailable(res);
  const catalogueIdExpression = db.isPostgres
    ? "(qc.content_json::jsonb ->> 'catalogue_id')"
    : "json_extract(qc.content_json,'$.catalogue_id')";

  const context = await db.prepare(`
    SELECT q.id AS qrId,q.slug,q.status AS qrStatus,q.is_archived AS qrArchived,
      COALESCE(q.moderation_status,'active') AS qrModerationStatus,
      q.business_id AS businessId,qc.content_json AS contentJson,
      b.business_name AS businessName,c.id AS catalogueId,c.name AS catalogueName,
      c.description AS catalogueDescription,c.selection_mode AS selectionMode,
      c.settings_json AS settingsJson,c.status AS catalogueStatus
    FROM qr_codes q JOIN qr_contents qc ON qc.qr_id=q.id
    JOIN business_profiles b ON b.id=q.business_id
    LEFT JOIN catalogues c ON c.id=${catalogueIdExpression} AND c.business_id=q.business_id
    WHERE q.slug=? AND qc.content_type='product_list'
  `).get(slug);
  if (!context || context.qrStatus !== 'active' || context.qrArchived || context.qrModerationStatus !== 'active' || context.catalogueStatus !== 'published') return unavailable(res);

  const isMember = context.selectionMode === 'all_products'
    ? true
    : await db.prepare('SELECT id FROM catalogue_products WHERE catalogue_id=? AND product_id=?').get(context.catalogueId, productId);
  if (!isMember) return unavailable(res);

  const product = await db.prepare(`
    SELECT p.id,p.name,p.sku,p.description,p.brand,p.mrp_minor AS mrpMinor,
      p.selling_price_minor AS sellingPriceMinor,p.currency,p.unit,p.track_inventory AS trackInventory,
      p.status,p.is_archived AS isArchived,
      CASE WHEN EXISTS (SELECT 1 FROM inventory_balances i WHERE i.business_id=p.business_id AND i.product_id=p.id)
        THEN COALESCE((SELECT SUM(i.available_milli) FROM inventory_balances i WHERE i.business_id=p.business_id AND i.product_id=p.id),0)
        ELSE p.stock*1000 END AS availableMilli,
      (SELECT c.name FROM product_categories c WHERE c.id=p.category_id) AS category
    FROM products p WHERE p.id=? AND p.business_id=?
  `).get(productId, context.businessId);
  if (!product || product.status !== 'published' || product.isArchived) return unavailable(res);

  const settings = parseObject(context.settingsJson);
  const isInStock = !product.trackInventory || Number(product.availableMilli) > 0;
  if (!isInStock && settings.show_out_of_stock !== true) return unavailable(res);
  const [images, variants] = await Promise.all([
    db.prepare('SELECT image_url AS imageUrl,alt_text AS altText FROM product_images WHERE product_id=? AND variant_id IS NULL ORDER BY is_primary DESC,sort_order').all(product.id),
    db.prepare(`SELECT v.id,v.sku,v.attributes_json AS attributesJson,v.mrp_minor AS mrpMinor,
      v.selling_price_minor AS sellingPriceMinor,
      COALESCE((SELECT SUM(i.available_milli) FROM inventory_balances i WHERE i.variant_id=v.id),0) AS availableMilli,
      (SELECT pi.image_url FROM product_images pi WHERE pi.variant_id=v.id ORDER BY pi.is_primary DESC,pi.sort_order LIMIT 1) AS imageUrl
      FROM product_variants v WHERE v.product_id=? AND v.is_active=1 ORDER BY v.created_at`).all(product.id),
  ]);
  const now = new Date().toISOString();
  await db.prepare(`INSERT INTO product_analytics_events (id,business_id,catalogue_id,product_id,event_type,source_slug,created_at) VALUES (?,?,?,?,?,?,?)`)
    .run(randomUUID(), context.businessId, context.catalogueId, product.id, 'product_view', context.slug, now);

  const name = escapeHtml(product.name);
  const currency = product.currency || 'INR';
  const showPrices = settings.show_prices !== false;
  const price = showPrices
    ? `<div class="price">${Number(product.mrpMinor || 0) > Number(product.sellingPriceMinor || 0) ? `<del>${priceLabel(currency, Number(product.mrpMinor) / 100)}</del>` : ''}<strong>${priceLabel(currency, Number(product.sellingPriceMinor) / 100)}</strong><span>per ${escapeHtml(product.unit || 'piece')}</span></div>`
    : '';
  const imageCards = images.map((item) => `<img class="hero-image" src="${escapeHtml(item.imageUrl)}" alt="${escapeHtml(item.altText || product.name)}" loading="lazy">`).join('');
  const imageGallery = imageCards || '<div class="placeholder" role="img" aria-label="No product image">Product image</div>';
  const visibleVariants = settings.show_out_of_stock === true
    ? variants
    : variants.filter((variant) => !product.trackInventory || Number(variant.availableMilli) > 0);
  const variantCards = visibleVariants.map((variant) => {
    const attributes = parseObject(variant.attributesJson);
    const option = Object.entries(attributes).map(([key, value]) => `${escapeHtml(key)}: ${escapeHtml(String(value))}`).join(' · ') || 'Product option';
    const variantPrice = showPrices ? `<span class="variant-price">${priceLabel(currency, Number(variant.sellingPriceMinor || 0) / 100)}</span>` : '';
    const variantAvailability = !product.trackInventory || Number(variant.availableMilli) > 0 ? 'In stock' : 'Out of stock';
    const variantImage = variant.imageUrl ? `<img src="${escapeHtml(variant.imageUrl)}" alt="" loading="lazy">` : '';
    return `<li class="variant">${variantImage}<span class="variant-copy"><strong>${option}</strong><small>${variantAvailability}</small></span>${variantPrice}</li>`;
  }).join('');
  const status = isInStock ? '<span class="availability available">In stock</span>' : '<span class="availability sold">Out of stock</span>';
  const whatsappNumber = String(settings.whatsapp_number || '').replace(/\D/g, '');
  const canEnquire = settings.enable_whatsapp_enquiry !== false && whatsappNumber;
  const enquiryHref = canEnquire ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(`Hi, I'm interested in ${product.name}`)}` : '';
  const enquiry = canEnquire ? `<a class="enquiry" href="${escapeHtml(enquiryHref)}" target="_blank" rel="noopener">Ask about this product</a>` : '';
  const description = product.description ? `<section class="section"><h2>About this product</h2><p>${escapeHtml(product.description).replace(/\n/g, '<br>')}</p></section>` : '';
  const brand = product.brand ? `<p class="brand">${escapeHtml(product.brand)}</p>` : '';
  const sku = product.sku ? `<p class="sku">SKU: ${escapeHtml(product.sku)}</p>` : '';
  const variantsSection = variantCards ? `<section class="section"><h2>Available options</h2><ul class="variants">${variantCards}</ul></section>` : '';
  const pageTitle = `${product.name} · ${context.businessName}`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#111827"><title>${escapeHtml(pageTitle)}</title><style>
    *{box-sizing:border-box}body{margin:0;background:#f7fee7;color:#111827;font-family:system-ui,-apple-system,"Segoe UI",sans-serif}.wrap{width:min(100%,760px);margin:auto;padding:20px}.back{display:inline-flex;align-items:center;min-height:48px;color:#365314;text-decoration:none;font-weight:700}.card{overflow:hidden;background:#fff;border:1px solid #d1d5db;border-radius:22px}.gallery{display:grid;grid-auto-columns:100%;grid-auto-flow:column;overflow-x:auto;scroll-snap-type:x mandatory;background:#ecfccb}.hero-image,.placeholder{width:100%;height:min(70vw,420px);object-fit:contain;scroll-snap-align:center}.placeholder{display:grid;place-items:center;color:#4b5563;font-weight:700}.content{padding:clamp(20px,5vw,32px)}.eyebrow{margin:0 0 8px;color:#4b5563;font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase}.content h1{margin:0;font-size:clamp(26px,6vw,38px);line-height:1.18}.brand{margin:8px 0 0;color:#4b5563}.sku{margin:9px 0 0;color:#6b7280;font-size:13px}.availability{display:inline-flex;margin-top:16px;padding:6px 11px;border-radius:999px;font-size:12px;font-weight:800}.available{background:#dcfce7;color:#166534}.sold{background:#fee2e2;color:#991b1b}.price{display:flex;flex-wrap:wrap;align-items:baseline;gap:9px;margin-top:16px}.price del{color:#6b7280}.price strong{font-size:24px}.price span{color:#6b7280;font-size:13px}.section{border-top:1px solid #e5e7eb;margin-top:24px;padding-top:20px}.section h2{margin:0 0 10px;font-size:17px}.section p{margin:0;color:#4b5563;line-height:1.7;overflow-wrap:anywhere}.variants{display:grid;gap:8px;margin:0;padding:0;list-style:none}.variant{display:flex;align-items:center;gap:11px;min-height:58px;padding:9px;border:1px solid #e5e7eb;border-radius:14px}.variant img{width:42px;height:42px;border-radius:9px;object-fit:cover;background:#f3f4f6}.variant-copy{display:grid;flex:1;gap:3px}.variant-copy small{color:#4b5563}.variant-price{font-size:13px;font-weight:800}.enquiry{display:flex;align-items:center;justify-content:center;min-height:50px;margin-top:20px;padding:12px 16px;border-radius:14px;background:#111827;color:#fff;text-align:center;text-decoration:none;font-weight:800}.footer{padding:20px;text-align:center;color:#4b5563;font-size:12px}.footer strong{color:#111827}@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto!important;transition:none!important}}
  </style></head><body><main class="wrap"><a class="back" href="/q/${encodeURIComponent(context.slug)}">← Back to ${escapeHtml(context.catalogueName)}</a><article class="card"><div class="gallery">${imageGallery}</div><div class="content"><p class="eyebrow">${escapeHtml(context.businessName)} · ${escapeHtml(product.category || 'General')}</p><h1>${name}</h1>${brand}${sku}${status}${price}${enquiry}${description}${variantsSection}</div></article><footer class="footer">Catalogue: <strong>${escapeHtml(context.catalogueName)}</strong> · Powered by ScanOffer</footer></main>${canEnquire ? `<script>document.querySelector('.enquiry')?.addEventListener('click',()=>{fetch('/api/public/qr/${encodeURIComponent(context.slug)}/events',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event_type:'enquiry',product_id:${JSON.stringify(product.id)}}),keepalive:true}).catch(()=>{})})</script>` : ''}</body></html>`;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
  return res.status(200).send(html);
};
