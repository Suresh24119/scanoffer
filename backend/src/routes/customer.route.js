import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { requireAuth } from '../middleware/auth/index.js';
import withDatabase from '../utils/withDatabase.js';
import * as customer from '../components/customer/customerController.js';

const router = express.Router();
const enquirySubmissionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many enquiries were sent from this connection. Please try again later.' },
});

router.route('/offers/nearby').get(withDatabase(customer.getNearbyOffers));
router.route('/offers/:offerId').get(withDatabase(customer.getNearbyOffer));
router.route('/enquiries')
  .post(enquirySubmissionLimiter, withDatabase(customer.createEnquiry))
  .get(requireAuth, withDatabase(customer.listBusinessEnquiries));

export default router;
