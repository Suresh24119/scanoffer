import express from 'express';
import { requireAuth } from '../middleware/auth/index.js';
import withDatabase from '../utils/withDatabase.js';
import * as profile from '../components/profile/profileController.js';

const router = express.Router();

router.route('/profile').get(requireAuth, withDatabase(profile.getMerchantProfile)).patch(requireAuth, withDatabase(profile.updateMerchantProfile));
router.route('/businesses').get(requireAuth, withDatabase(profile.listBusinesses)).post(requireAuth, withDatabase(profile.createBusiness));
router.post('/businesses/:id/switch', requireAuth, withDatabase(profile.switchActiveBusiness));
router.route('/settings/preferences').get(requireAuth, withDatabase(profile.getSettingsPreferences)).patch(requireAuth, withDatabase(profile.updateSettingsPreferences));
router.get('/security-pin/status', requireAuth, withDatabase(profile.getSecurityPinStatus));
router.post('/security-pin/set', requireAuth, withDatabase(profile.setSecurityPin));
router.post('/security-pin/verify', requireAuth, withDatabase(profile.verifySecurityPin));
router.route('/support/tickets').get(requireAuth, withDatabase(profile.listSupportTickets)).post(requireAuth, withDatabase(profile.createSupportTicket));
router.post('/account/deletion/request', requireAuth, withDatabase(profile.requestAccountDeletion));
router.post('/account/deletion/confirm', requireAuth, withDatabase(profile.confirmAccountDeletion));

export default router;
