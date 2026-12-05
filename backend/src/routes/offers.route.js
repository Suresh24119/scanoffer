import express from 'express';
import { requireAuth } from '../middleware/auth/index.js';
import withDatabase from '../utils/withDatabase.js';
import * as offers from '../components/offers/offersController.js';

const router = express.Router();

router.route('/types').get(offers.getOfferTypes);
router.route('/templates').get(offers.getOfferTemplates);
router.route('/').get(requireAuth, withDatabase(offers.listOffers)).post(requireAuth, withDatabase(offers.createOffer));
router
  .route('/:id')
  .get(requireAuth, withDatabase(offers.getOfferById))
  .patch(requireAuth, withDatabase(offers.updateOffer))
  .delete(requireAuth, withDatabase(offers.deleteOffer));
router.route('/:id/publish').post(requireAuth, withDatabase(offers.publishOffer));
router.route('/:id/duplicate').post(requireAuth, withDatabase(offers.duplicateOffer));
router.route('/:id/status').patch(requireAuth, withDatabase(offers.toggleOfferStatus));

export default router;
