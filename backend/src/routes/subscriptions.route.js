import express from 'express';
import { requireAuth } from '../middleware/auth/index.js';
import withDatabase from '../utils/withDatabase.js';
import * as subs from '../components/subscriptions/subscriptionsController.js';

const router = express.Router();

router.route('/plans').get(subs.getPlans);
router.route('/plans/:id').get(subs.getPlanDetails);
router.route('/current').get(requireAuth, withDatabase(subs.getCurrentSubscription));
router.route('/usage').get(requireAuth, withDatabase(subs.getUsage));
router.route('/eligibility').get(requireAuth, withDatabase(subs.checkEligibility));
router.route('/features').get(requireAuth, withDatabase(subs.getFeatures));
router.route('/checkout').post(requireAuth, withDatabase(subs.createCheckout));
router.route('/checkout/:id').get(requireAuth, withDatabase(subs.getCheckoutStatus));
router.route('/restore').post(requireAuth, withDatabase(subs.restorePurchase));
router.route('/upgrade').post(requireAuth, withDatabase(subs.upgradePlan));
router.route('/downgrade').post(requireAuth, withDatabase(subs.downgradePlan));
router.route('/cancel').post(requireAuth, withDatabase(subs.cancelSubscription));
router.route('/renew').post(requireAuth, withDatabase(subs.renewPlan));
router.route('/history').get(requireAuth, withDatabase(subs.getHistory));
router.route('/preferences').get(requireAuth, withDatabase(subs.getPreferences)).patch(requireAuth, withDatabase(subs.updatePreferences));

export default router;
