import express from 'express';
import authRouter from './auth.route.js';
import businessRouter from './business.route.js';
import dashboardRouter from './dashboard.route.js';
import qrRouter from './qr.route.js';
import uploadRouter from './upload.route.js';
import notificationsRouter from './notifications.route.js';
import offersRouter from './offers.route.js';
import couponsRouter from './coupons.route.js';
import productsRouter from './products.route.js';
import loyaltyRouter from './loyalty.route.js';
import subscriptionsRouter from './subscriptions.route.js';
import analyticsRouter from './analytics.route.js';
import customerRouter from './customer.route.js';
import paymentsRouter from './payments.route.js';
import menusRouter from './menus.route.js';
import categoriesRouter from './categories.route.js';
import inventoryRouter from './inventory.route.js';
import cataloguesRouter from './catalogues.route.js';
import publicProductRouter from './publicProduct.route.js';
import scannerRouter from './scanner.route.js';
import profileRouter from './profile.route.js';
import adminRouter from './admin.route.js';
import crmRouter from './crm.route.js';
import staffRouter from './staff.route.js';
import withDatabase from '../utils/withDatabase.js';
import { getPublicAppConfig } from '../components/admin/adminController.js';

const router = express.Router();

router.get('/health', (_req, res) => res.json({ status: 'ok', service: 'ScanOffer Backend' }));
router.get('/ready', withDatabase(async (_req, res, _next, db) => {
  try {
    await db.prepare('SELECT 1 AS ok').get();
    return res.json({ success: true, status: 'ready' });
  } catch {
    return res.status(503).json({ success: false, status: 'unavailable' });
  }
}));
router.get('/app/config', withDatabase(getPublicAppConfig));

router.use('/auth', authRouter);
router.use('/business', businessRouter);
router.use('/dashboard', dashboardRouter);
router.use('/qr', qrRouter);
router.use('/scanner', scannerRouter);
router.use('/upload', uploadRouter);
router.use('/uploads', uploadRouter);
router.use('/notifications', notificationsRouter);
router.use('/offers', offersRouter);
router.use('/coupons', couponsRouter);
router.use('/products', productsRouter);
router.use('/categories', categoriesRouter);
router.use('/inventory', inventoryRouter);
router.use('/catalogues', cataloguesRouter);
router.use('/public', publicProductRouter);
router.use('/loyalty', loyaltyRouter);
router.use('/subscriptions', subscriptionsRouter);
router.use('/payments', paymentsRouter);
router.use('/menus', menusRouter);
router.use('/analytics', analyticsRouter);
router.use('/customer', customerRouter);
router.use('/admin', adminRouter);
router.use('/', crmRouter);
router.use('/', staffRouter);
router.use('/', profileRouter);

export default router;
