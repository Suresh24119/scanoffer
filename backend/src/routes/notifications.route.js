import express from 'express';
import { requireAuth } from '../middleware/auth/index.js';
import withDatabase from '../utils/withDatabase.js';
import * as registerToken from '../components/notifications/registerToken.js';
import * as sendNotification from '../components/notifications/sendNotification.js';
import * as listNotifications from '../components/notifications/listNotifications.js';
import * as markRead from '../components/notifications/markRead.js';
import * as markAllRead from '../components/notifications/markAllRead.js';
import * as ext from '../components/notifications/notificationsExtendedController.js';

const router = express.Router();

router.route('/register-token').post(requireAuth, withDatabase(registerToken.controller));
router.route('/devices').get(requireAuth, withDatabase(ext.listDevices));
router.route('/devices/register').post(requireAuth, withDatabase(ext.registerDevice));
router.route('/devices/:id').delete(requireAuth, withDatabase(ext.unregisterDevice));
router.route('/preferences').get(requireAuth, withDatabase(ext.getPreferences)).patch(requireAuth, withDatabase(ext.updatePreferences));
router.route('/unread-count').get(requireAuth, withDatabase(ext.getUnreadCount));
router.route('/send').post(requireAuth, withDatabase(sendNotification.controller));
router.route('/test').post(requireAuth, withDatabase(sendNotification.controller));
router.route('/').get(requireAuth, withDatabase(listNotifications.controller)).delete(requireAuth, withDatabase(ext.clearNotifications));
router.route('/read-all').patch(requireAuth, withDatabase(markAllRead.controller));
router.route('/:id/read').patch(requireAuth, withDatabase(markRead.controller));
router.route('/:id/unread').patch(requireAuth, withDatabase(ext.markUnread));
router.route('/:id').delete(requireAuth, withDatabase(ext.deleteNotification));

export default router;
