import express from 'express';
import { adminAuthLimiter } from '../middleware/rateLimiter.js';
import withDatabase from '../utils/withDatabase.js';
import { requireAdminAuth } from '../components/admin/adminAuth.js';
import * as admin from '../components/admin/adminController.js';

const router = express.Router();

router.get('/auth/status', withDatabase(admin.getAdminAuthStatus));
router.post('/auth/setup', adminAuthLimiter, withDatabase(admin.setupInitialAdmin));
router.post('/auth/login', adminAuthLimiter, withDatabase(admin.adminLogin));
router.get('/auth/me', requireAdminAuth, withDatabase(admin.getAdminMe));

router.get('/dashboard', requireAdminAuth, withDatabase(admin.getDashboard));
router.get('/merchants', requireAdminAuth, withDatabase(admin.listMerchants));
router.get('/merchants/:id', requireAdminAuth, withDatabase(admin.getMerchantDetails));
router.patch('/merchants/:id/status', requireAdminAuth, withDatabase(admin.updateMerchantStatus));
router.get('/businesses', requireAdminAuth, withDatabase(admin.listBusinesses));
router.get('/analytics/revenue', requireAdminAuth, withDatabase(admin.getRevenueAnalytics));

router.get('/qr', requireAdminAuth, withDatabase(admin.listPlatformQrs));
router.post('/qr', requireAdminAuth, withDatabase(admin.createPlatformQr));
router.patch('/qr/:id', requireAdminAuth, withDatabase(admin.updatePlatformQr));
router.delete('/qr/:id', requireAdminAuth, withDatabase(admin.deletePlatformQr));
router.post('/qr/:id/block', requireAdminAuth, withDatabase(admin.blockQr));
router.post('/qr/:id/unblock', requireAdminAuth, withDatabase(admin.unblockQr));

router.get('/menus', requireAdminAuth, withDatabase(admin.listPlatformMenus));
router.post('/menus', requireAdminAuth, withDatabase(admin.createPlatformMenu));
router.patch('/menus/:id', requireAdminAuth, withDatabase(admin.updatePlatformMenu));
router.delete('/menus/:id', requireAdminAuth, withDatabase(admin.deletePlatformMenu));
router.get('/menus/:id/items', requireAdminAuth, withDatabase(admin.listMenuItemsForAdmin));
router.post('/menus/:id/items', requireAdminAuth, withDatabase(admin.addMenuItemForAdmin));
router.patch('/menus/:id/items/:itemId', requireAdminAuth, withDatabase(admin.updateMenuItemForAdmin));
router.delete('/menus/:id/items/:itemId', requireAdminAuth, withDatabase(admin.deleteMenuItemForAdmin));
router.patch('/menus/:id/status', requireAdminAuth, withDatabase(admin.updateMenuStatus));

router.get('/products', requireAdminAuth, withDatabase(admin.listPlatformProducts));
router.post('/products', requireAdminAuth, withDatabase(admin.createPlatformProduct));
router.patch('/products/:id', requireAdminAuth, withDatabase(admin.updatePlatformProduct));
router.patch('/products/:id/stock', requireAdminAuth, withDatabase(admin.adjustProductStock));
router.delete('/products/:id', requireAdminAuth, withDatabase(admin.deletePlatformProduct));
router.patch('/products/:id/availability', requireAdminAuth, withDatabase(admin.toggleProductAvailability));

router.get('/coupons', requireAdminAuth, withDatabase(admin.listPlatformCoupons));
router.post('/coupons', requireAdminAuth, withDatabase(admin.createPlatformCoupon));
router.patch('/coupons/:id', requireAdminAuth, withDatabase(admin.updatePlatformCoupon));
router.delete('/coupons/:id', requireAdminAuth, withDatabase(admin.deletePlatformCoupon));

router.get('/customers', requireAdminAuth, withDatabase(admin.listPlatformCustomers));
router.patch('/customers/:id/status', requireAdminAuth, withDatabase(admin.updateCustomerStatus));

router.get('/plans', requireAdminAuth, admin.listPlans);
router.post('/plans/demo-subscribe', requireAdminAuth, withDatabase(admin.demoActivatePlan));
router.get('/payments', requireAdminAuth, withDatabase(admin.listPayments));
router.get('/modules', requireAdminAuth, withDatabase(admin.getPlatformModulesOverview));
router.get('/support/tickets', requireAdminAuth, withDatabase(admin.listSupportTickets));
router.patch('/support/tickets/:id/status', requireAdminAuth, withDatabase(admin.updateSupportTicketStatus));

router.get('/feature-flags', requireAdminAuth, withDatabase(admin.listFeatureFlags));
router.patch('/feature-flags/:id', requireAdminAuth, withDatabase(admin.toggleFeatureFlag));

router.get('/audit-logs', requireAdminAuth, withDatabase(admin.listAuditLogs));
router.get('/system/health', requireAdminAuth, withDatabase(admin.getSystemHealth));

router.get('/root/types', requireAdminAuth, withDatabase(admin.listRootPlatformTypes));
router.post('/root/types', requireAdminAuth, withDatabase(admin.createRootPlatformType));
router.patch('/root/types/:id', requireAdminAuth, withDatabase(admin.toggleRootPlatformType));
router.delete('/root/types/:id', requireAdminAuth, withDatabase(admin.deleteRootPlatformType));
router.get('/root/users-overview', requireAdminAuth, withDatabase(admin.getRootUsersOverview));
router.post('/root/auto-block-expired', requireAdminAuth, withDatabase(admin.triggerAutoBlockExpired));

export default router;
