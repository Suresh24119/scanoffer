import express from 'express';
import withDatabase from '../utils/withDatabase.js';
import * as publicProducts from '../components/products/publicProductsController.js';
import * as publicQrApi from '../components/publicQr/publicQrApiController.js';

const router = express.Router();
router.get('/qr/:publicId', withDatabase(publicQrApi.getPublicQrContent));
router.get('/qr/:publicId/business', withDatabase(publicQrApi.getPublicBusiness));
router.get('/qr/:publicId/offer', withDatabase(publicQrApi.getPublicOffer));
router.get('/qr/:publicId/menu', withDatabase(publicQrApi.getPublicMenu));
router.get('/qr/:publicId/files', withDatabase(publicQrApi.getPublicFiles));
router.get('/qr/:publicId/links', withDatabase(publicQrApi.getPublicLinks));
router.get('/qr/:publicId/products', withDatabase(publicProducts.listPublicProducts));
router.get('/qr/:publicId/products/:productId', withDatabase(publicProducts.getPublicProduct));
router.post('/qr/:publicId/events', withDatabase(publicQrApi.recordPublicInteraction));
router.post('/qr/:publicId/feedback', withDatabase(publicQrApi.submitPublicFeedback));
router.post('/qr/:publicId/coupons/claim', withDatabase(publicQrApi.claimPublicCoupon));
router.post('/qr/:publicId/customers/register', withDatabase(publicQrApi.registerPublicCustomer));
export default router;
