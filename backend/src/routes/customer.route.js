import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { requireAuth } from '../middleware/auth/index.js';
import withDatabase from '../utils/withDatabase.js';
import * as customer from '../components/customer/customerController.js';
import * as rewardAccess from '../components/loyalty/rewardAccessController.js';
import * as customerCoupons from '../components/loyalty/customerCouponController.js';
import * as customerRewardClaims from '../components/loyalty/customerRewardClaimController.js';

const router = express.Router();
const enquirySubmissionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many enquiries were sent from this connection. Please try again later.' },
});
const customerRewardsLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { success: false, code: 'CUSTOMER_REWARDS_RATE_LIMITED', error: 'Too many reward card requests. Please try again later.' },
});

router.get('/rewards', customerRewardsLimiter, withDatabase(rewardAccess.getCustomerRewards));
router.post('/rewards/coupons/:couponId/claim', customerRewardsLimiter, withDatabase(customerCoupons.claimCustomerCoupon));
router.post('/rewards/coupons/:claimId/token', customerRewardsLimiter, withDatabase(customerCoupons.issueCustomerCouponToken));
router.post('/rewards/:rewardId/token', customerRewardsLimiter, withDatabase(customerRewardClaims.issueCustomerRewardToken));
router.route('/offers/nearby').get(withDatabase(customer.getNearbyOffers));
router.route('/offers/:offerId').get(withDatabase(customer.getNearbyOffer));
router.route('/enquiries')
  .post(enquirySubmissionLimiter, withDatabase(customer.createEnquiry))
  .get(requireAuth, withDatabase(customer.listBusinessEnquiries));

export default router;
