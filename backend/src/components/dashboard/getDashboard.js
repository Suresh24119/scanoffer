import { randomUUID } from 'node:crypto';
import { safeBusiness, safeUser } from '../../utils/helpers.js';
import { checkQrEligibility } from '../../service/subscription/index.js';

const DEFAULT_DAILY_TASKS = [
  "Check today's QR scans",
  'Review customer enquiries',
  'Check expiring offers',
  'Review coupon redemptions',
  'Update product availability',
];

export const controller = async (req, res, _next, db) => {
  const user = await db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId);
  if (!user) return res.status(401).json({ error: 'Your account is no longer available. Sign in again.' });

  const business = await db.prepare('SELECT * FROM business_profiles WHERE user_id = ?').get(user.id);
  const businessId = business?.id;
  const eligibility = await checkQrEligibility(db, user.id);
  const metrics = businessId
    ? await db.prepare(`
        SELECT
          (SELECT COUNT(*) FROM scan_events s JOIN qr_codes q ON q.id = s.qr_code_id WHERE q.business_id = ?) AS totalScans,
          (SELECT COUNT(*) FROM qr_codes WHERE business_id = ? AND status = 'active' AND is_archived = 0) AS activeQrCodes,
          (SELECT COUNT(*) FROM offers WHERE business_id = ? AND status = 'active') AS activeOffers,
          (SELECT COUNT(*) FROM business_profiles WHERE user_id = ? AND status = 'active') AS activeShops
      `).get(businessId, businessId, businessId, user.id)
    : {
        totalScans: 0,
        activeQrCodes: 0,
        activeOffers: 0,
        activeShops: 0,
      };

  const today = new Date();
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - 6 + index));
    return {
      date: date.toISOString().slice(0, 10),
      day: new Intl.DateTimeFormat('en', { weekday: 'short', timeZone: 'UTC' }).format(date),
      scans: 0,
    };
  });

  let recentQrCodes = [];
  if (businessId) {
    const weeklyRows = await db.prepare(`
      SELECT substr(s.scanned_at, 1, 10) AS date, COUNT(*) AS scans
      FROM scan_events s JOIN qr_codes q ON q.id = s.qr_code_id
      WHERE q.business_id = ? AND substr(s.scanned_at, 1, 10) BETWEEN ? AND ?
      GROUP BY substr(s.scanned_at, 1, 10)
    `).all(businessId, days[0].date, days[6].date);
    const scansByDate = new Map(weeklyRows.map((row) => [row.date, row.scans]));
    for (const day of days) day.scans = scansByDate.get(day.date) || 0;

    recentQrCodes = await db.prepare(`
      SELECT q.id, q.title, q.status,
        (SELECT COUNT(*) FROM scan_events s WHERE s.qr_code_id = q.id) AS scans
      FROM qr_codes q
      WHERE q.business_id = ? AND q.is_archived = 0
      ORDER BY q.created_at DESC
      LIMIT 5
    `).all(businessId);
  }

  const unreadRow = await db
    .prepare('SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = 0')
    .get(user.id);

  const currentOffer = businessId
    ? await db
        .prepare(`
          SELECT id, title, COALESCE(discount_value, 0) AS discountValue,
                 COALESCE(discount_type, 'percentage') AS discountType, status
          FROM offers
          WHERE business_id = ? AND status = 'active'
          ORDER BY created_at DESC
          LIMIT 1
        `)
        .get(businessId)
    : null;

  // Seed today's checklist tasks if not yet present for this user
  const todayDate = new Date().toISOString().slice(0, 10);
  let tasks = await db
    .prepare('SELECT id, title, is_done AS isDone FROM daily_tasks WHERE user_id = ? AND task_date = ?')
    .all(user.id, todayDate);

  if (tasks.length === 0) {
    for (const title of DEFAULT_DAILY_TASKS) {
      await db
        .prepare('INSERT INTO daily_tasks (id, user_id, title, is_done, task_date) VALUES (?, ?, ?, 0, ?)')
        .run(randomUUID(), user.id, title, todayDate);
    }
    tasks = await db
      .prepare('SELECT id, title, is_done AS isDone FROM daily_tasks WHERE user_id = ? AND task_date = ?')
      .all(user.id, todayDate);
  }

  // Recent scan activity
  const recentActivity = businessId
    ? await db
        .prepare(`
          SELECT s.id, q.title AS title, s.scanned_at AS timestamp, 'scan' AS type
          FROM scan_events s
          JOIN qr_codes q ON q.id = s.qr_code_id
          WHERE q.business_id = ?
          ORDER BY s.scanned_at DESC
          LIMIT 5
        `)
        .all(businessId)
    : [];

  // Smart business insights based on real data
  const insights = [];
  if (eligibility.qr_used === 0) {
    insights.push({
      title: 'Create your first permanent QR',
      description: 'Print once and update offers, menus, or links anytime.',
    });
  } else {
    insights.push({
      title: `${metrics.totalScans} total QR scans recorded`,
      description: 'Keep your offer fresh to encourage repeat customer scans.',
    });
  }
  if (!currentOffer) {
    insights.push({
      title: 'Add a live shop offer',
      description: 'Merchants with active discounts see higher customer engagement.',
    });
  }
  if (eligibility.qr_remaining === 0) {
    insights.push({
      title: 'QR quota reached',
      description: 'Upgrade your plan to create more dynamic QR codes for tables or branches.',
    });
  }

  return res.json({
    user: safeUser(user),
    business: safeBusiness(business),
    plan: eligibility.plan_id,
    subscription: {
      plan_id: eligibility.plan_id,
      plan_name: eligibility.plan_name,
      status: 'active',
      qr_limit: eligibility.qr_limit,
      qr_used: eligibility.qr_used,
      qr_remaining: eligibility.qr_remaining,
      can_create_qr: eligibility.allowed,
    },
    metrics,
    weeklyScans: days,
    recentQrCodes,
    currentOffer,
    unreadNotifications: unreadRow?.count || 0,
    tasks: tasks.map((t) => ({ ...t, isDone: Boolean(t.isDone) })),
    recentActivity,
    insights,
  });
};
