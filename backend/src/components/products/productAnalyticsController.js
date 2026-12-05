import { getMerchantContext, sendProductError } from './productHelpers.js';

export const productAnalytics = async (req, res, _next, db) => {
  try {
    const context = await getMerchantContext(db, req.userId);
    if (!context) return res.status(404).json({ success: false, code: 'BUSINESS_NOT_FOUND', error: 'Business profile not found.' });
    const days = [7, 30, 90].includes(Number(req.query?.days)) ? Number(req.query.days) : 30;
    const since = new Date(Date.now() - days * 86400000).toISOString();
    const totals = await db.prepare(`
      SELECT SUM(CASE WHEN event_type='catalogue_view' THEN 1 ELSE 0 END) AS catalogueVisits,
        SUM(CASE WHEN event_type='product_view' THEN 1 ELSE 0 END) AS productViews,
        SUM(CASE WHEN event_type='enquiry' THEN 1 ELSE 0 END) AS enquiries,
        SUM(CASE WHEN event_type='share' THEN 1 ELSE 0 END) AS shares
      FROM product_analytics_events WHERE business_id=? AND created_at>=?
    `).get(context.business.id, since);
    const daily = await db.prepare(`
      SELECT date(created_at) AS date,
        SUM(CASE WHEN event_type='catalogue_view' THEN 1 ELSE 0 END) AS catalogueVisits,
        SUM(CASE WHEN event_type='product_view' THEN 1 ELSE 0 END) AS productViews,
        SUM(CASE WHEN event_type='enquiry' THEN 1 ELSE 0 END) AS enquiries
      FROM product_analytics_events WHERE business_id=? AND created_at>=?
      GROUP BY date(created_at) ORDER BY date(created_at)
    `).all(context.business.id, since);
    const topProducts = await db.prepare(`
      SELECT p.id,p.name,p.sku,
        SUM(CASE WHEN e.event_type='product_view' THEN 1 ELSE 0 END) AS views,
        SUM(CASE WHEN e.event_type='enquiry' THEN 1 ELSE 0 END) AS enquiries
      FROM product_analytics_events e JOIN products p ON p.id=e.product_id
      WHERE e.business_id=? AND e.created_at>=? AND p.is_archived=0
      GROUP BY p.id ORDER BY views DESC,enquiries DESC LIMIT 10
    `).all(context.business.id, since);
    const base = {
      period_days: days,
      catalogue_visits: Number(totals?.catalogueVisits || 0),
      product_views: Number(totals?.productViews || 0),
      enquiries: Number(totals?.enquiries || 0),
      shares: Number(totals?.shares || 0),
      sales: null,
      sales_note: 'Product enquiries are not orders or verified payments.',
    };
    return res.json({ success: true, data: context.plan.advancedProductAnalytics ? {
      ...base,
      daily: daily.map((row) => ({ ...row, catalogueVisits: Number(row.catalogueVisits || 0), productViews: Number(row.productViews || 0), enquiries: Number(row.enquiries || 0) })),
      top_products: topProducts.map((row) => ({ id: row.id, name: row.name, sku: row.sku, views: Number(row.views || 0), enquiries: Number(row.enquiries || 0) })),
      premium: false,
    } : { ...base, premium: true, upgrade_required: true } });
  } catch (error) { return sendProductError(res, error); }
};
