import express from 'express';
import { rateLimit } from 'express-rate-limit';
import withDatabase from '../utils/withDatabase.js';
import * as publicProducts from '../components/products/publicProductsController.js';
import * as publicQrApi from '../components/publicQr/publicQrApiController.js';

const router = express.Router();
const publicEventLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { success: false, code: 'PUBLIC_EVENT_RATE_LIMITED', error: 'Too many QR interactions. Please try again later.' },
});
const publicSubmissionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { success: false, code: 'PUBLIC_SUBMISSION_RATE_LIMITED', error: 'Too many submissions. Please try again later.' },
});
router.get('/qr/:publicId', withDatabase(publicQrApi.getPublicQrContent));
router.get('/qr/:publicId/business', withDatabase(publicQrApi.getPublicBusiness));
router.get('/qr/:publicId/offer', withDatabase(publicQrApi.getPublicOffer));
router.get('/qr/:publicId/menu', withDatabase(publicQrApi.getPublicMenu));
router.get('/qr/:publicId/files', withDatabase(publicQrApi.getPublicFiles));
router.get('/qr/:publicId/links', withDatabase(publicQrApi.getPublicLinks));
router.get('/qr/:publicId/products', withDatabase(publicProducts.listPublicProducts));
router.get('/qr/:publicId/products/:productId', withDatabase(publicProducts.getPublicProduct));
router.post('/qr/:publicId/events', publicEventLimiter, withDatabase(publicQrApi.recordPublicInteraction));
router.post('/qr/:publicId/feedback', publicSubmissionLimiter, withDatabase(publicQrApi.submitPublicFeedback));
router.post('/qr/:publicId/coupons/claim', publicSubmissionLimiter, withDatabase(publicQrApi.claimPublicCoupon));
router.post('/qr/:publicId/customers/register', publicSubmissionLimiter, withDatabase(publicQrApi.registerPublicCustomer));
export default router;
