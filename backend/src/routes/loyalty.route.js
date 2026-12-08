import express from 'express';
import { requireAuth } from '../middleware/auth/index.js';
import withDatabase from '../utils/withDatabase.js';
import * as loyalty from '../components/loyalty/loyaltyController.js';
import * as pts from '../components/loyalty/loyaltyPointsController.js';
import * as rewardAccess from '../components/loyalty/rewardAccessController.js';
import * as customerRewardClaims from '../components/loyalty/customerRewardClaimController.js';

const router = express.Router();

router.route('/').get(requireAuth, withDatabase(loyalty.getLoyaltyOverview));
router.route('/programs').post(requireAuth, withDatabase(loyalty.createProgram));
router.route('/stamps/add').post(requireAuth, withDatabase(loyalty.addStamps));

router.get('/dashboard', requireAuth, withDatabase(pts.getLoyaltyDashboard));
router.route('/program').post(requireAuth, withDatabase(pts.upsertPointsProgram)).patch(requireAuth, withDatabase(pts.upsertPointsProgram));
router.route('/customers').get(requireAuth, withDatabase(pts.listMembers)).post(requireAuth, withDatabase(pts.enrollMember));
router.post('/customers/:id/reward-access', requireAuth, withDatabase(rewardAccess.issueRewardAccess));
router.get('/customers/:id/transactions', requireAuth, withDatabase(pts.getMemberTransactions));
router.post('/points/calculate', requireAuth, withDatabase(pts.calculatePoints));
router.post('/points/earn', requireAuth, withDatabase(pts.earnPoints));
router.post('/points/reverse', requireAuth, withDatabase(pts.reversePoints));
router.post('/points/adjust', requireAuth, withDatabase(pts.adjustPoints));
router.route('/rewards').get(requireAuth, withDatabase(pts.listRewards)).post(requireAuth, withDatabase(pts.createReward));
router.route('/rewards/:id').patch(requireAuth, withDatabase(pts.updateReward)).delete(requireAuth, withDatabase(pts.archiveReward));
router.post('/rewards/redeem', requireAuth, withDatabase(pts.redeemReward));
router.post('/rewards/claim/verify', requireAuth, withDatabase(customerRewardClaims.verifyCustomerRewardToken));
router.post('/rewards/claim/redeem', requireAuth, withDatabase(pts.redeemReward));
router.get('/redemptions', requireAuth, withDatabase(pts.listRedemptions));

export default router;
