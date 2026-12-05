import express from 'express';
import { requireAuth } from '../middleware/auth/index.js';
import withDatabase from '../utils/withDatabase.js';
import * as analytics from '../components/analytics/analyticsController.js';
import * as qrManagement from '../components/qr/qrManagementController.js';

const router = express.Router();

router.route('/overview').get(requireAuth, withDatabase(analytics.getOverview));
router.route('/reports').post(requireAuth, withDatabase(analytics.generateAnalyticsReport));
router.route('/qr/:id').get(requireAuth, withDatabase(qrManagement.getQrAnalytics));
router.route('/qr/:id/versions').get(requireAuth, withDatabase(analytics.getQrVersionAnalytics));

export default router;
