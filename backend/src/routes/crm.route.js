import express from 'express';
import { requireAuth } from '../middleware/auth/index.js';
import withDatabase from '../utils/withDatabase.js';
import * as crm from '../components/customer/crmController.js';

const router = express.Router();

router.get('/customers/dashboard', requireAuth, withDatabase(crm.getCrmDashboard));
router.get('/customers/export', requireAuth, withDatabase(crm.exportCustomersCsv));
router.route('/customers').get(requireAuth, withDatabase(crm.listCustomers)).post(requireAuth, withDatabase(crm.createCustomer));
router.route('/customers/:id').get(requireAuth, withDatabase(crm.getCustomerDetails)).patch(requireAuth, withDatabase(crm.updateCustomer));
router.post('/customers/:id/notes', requireAuth, withDatabase(crm.addCustomerNote));

router.route('/customer-groups').get(requireAuth, withDatabase(crm.listCustomerGroups)).post(requireAuth, withDatabase(crm.createCustomerGroup));
router.route('/customer-followups').get(requireAuth, withDatabase(crm.listFollowups)).post(requireAuth, withDatabase(crm.createFollowup));
router.patch('/customer-followups/:id', requireAuth, withDatabase(crm.updateFollowupStatus));

export default router;
