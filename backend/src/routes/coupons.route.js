import express from 'express';
import { requireAuth } from '../middleware/auth/index.js';
import withDatabase from '../utils/withDatabase.js';
import * as coupons from '../components/coupons/couponsController.js';

const router = express.Router();

router.route('/').get(requireAuth, withDatabase(coupons.listCoupons)).post(requireAuth, withDatabase(coupons.createCoupon));
router.route('/dashboard').get(requireAuth, withDatabase(coupons.getCouponDashboard));
router.route('/verify').post(requireAuth, withDatabase(coupons.verifyCoupon));
router.route('/calculate').post(requireAuth, withDatabase(coupons.calculateCouponDiscount));
router.route('/redeem').post(requireAuth, withDatabase(coupons.redeemCoupon));
router.route('/redemptions').get(requireAuth, withDatabase(coupons.getCouponRedemptions));
router.route('/redemptions/:id').get(requireAuth, withDatabase(coupons.getCouponRedemptionDetail));
router.route('/:id/status').patch(requireAuth, withDatabase(coupons.updateCouponStatus));
router.route('/:id/publish').post(requireAuth, withDatabase(coupons.publishCoupon));
router.route('/:id/link-qr').post(requireAuth, withDatabase(coupons.linkCouponToQr));
router.route('/:id/claims').get(requireAuth, withDatabase(coupons.listCouponClaims));

export default router;
