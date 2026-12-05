import express from 'express';
import { requireAuth } from '../middleware/auth/index.js';
import withDatabase from '../utils/withDatabase.js';
import * as staff from '../components/staff/staffController.js';

const router = express.Router();

router.get('/staff/dashboard', requireAuth, withDatabase(staff.getStaffDashboard));
router.get('/staff/activity', requireAuth, withDatabase(staff.getStaffActivity));
router.route('/staff/invitations').get(requireAuth, withDatabase(staff.listInvitations)).post(requireAuth, withDatabase(staff.inviteStaff));
router.post('/staff/invitations/accept', requireAuth, withDatabase(staff.acceptInvitation));
router.delete('/staff/invitations/:id', requireAuth, withDatabase(staff.cancelInvitation));
router.get('/staff', requireAuth, withDatabase(staff.listStaff));
router.patch('/staff/:id/status', requireAuth, withDatabase(staff.updateStaffStatus));

router.route('/roles').get(requireAuth, withDatabase(staff.listRoles)).post(requireAuth, withDatabase(staff.createCustomRole));
router.get('/permissions', requireAuth, staff.listPermissions);
router.get('/auth/me/permissions', requireAuth, withDatabase(staff.getMyPermissions));

export default router;
