import express from 'express';
import { requireAuth } from '../middleware/auth/index.js';
import withDatabase from '../utils/withDatabase.js';
import * as payments from '../components/payments/paymentsController.js';

const router = express.Router();

router.route('/verify').post(requireAuth, withDatabase(payments.verifyRazorpayPayment));
router.route('/verify-google-play').post(requireAuth, withDatabase(payments.verifyGooglePlay));
router.route('/verify-app-store').post(requireAuth, withDatabase(payments.verifyAppStore));
router.route('/history').get(requireAuth, withDatabase(payments.getPaymentHistory));
router.route('/invoices').get(requireAuth, withDatabase(payments.getInvoices));
router.route('/invoices/:id').get(requireAuth, withDatabase(payments.getInvoiceDetails));
router.route('/invoices/:id/download').get(requireAuth, withDatabase(payments.downloadInvoice));
router.route('/webhook/razorpay').post(withDatabase(payments.handleWebhook));
router.route('/webhook/google-play').post(withDatabase(payments.handleWebhook));
router.route('/webhook/app-store').post(withDatabase(payments.handleWebhook));
router.route('/:id').get(requireAuth, withDatabase(payments.getPaymentDetails));

export default router;
