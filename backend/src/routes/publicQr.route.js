import express from 'express';
import withDatabase from '../utils/withDatabase.js';
import * as getQrImage from '../components/publicQr/getQrImage.js';
import * as renderQrPage from '../components/publicQr/renderQrPage.js';
import * as renderProductPage from '../components/publicQr/renderProductPage.js';
import * as publicQrApi from '../components/publicQr/publicQrApiController.js';
import * as legalPages from '../components/publicQr/legalPages.js';

const router = express.Router();

router.get('/privacy-policy', legalPages.renderPrivacyPolicy);
router.get('/terms', legalPages.renderTerms);
router.get('/account-deletion', legalPages.renderAccountDeletionPage);
router.post('/account-deletion', express.urlencoded({ extended: false }), withDatabase(legalPages.submitPublicDeletionRequest));
router.route('/r/:publicId/:linkId').get(withDatabase(publicQrApi.trackLinkRedirect));
router.route(['/q/:slug/image', '/q/:slug/image.png', '/offer/:slug/image.png']).get(withDatabase(getQrImage.controller));
router.route('/q/:slug/products/:productId').get(withDatabase(renderProductPage.controller));
router.route(['/q/:slug', '/offer/:slug']).get(withDatabase(renderQrPage.controller));

export default router;
