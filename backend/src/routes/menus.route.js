import express from 'express';
import { requireAuth } from '../middleware/auth/index.js';
import withDatabase from '../utils/withDatabase.js';
import * as menus from '../components/menus/menusController.js';

const router = express.Router();

router.route('/').get(requireAuth, withDatabase(menus.listMenus)).post(requireAuth, withDatabase(menus.createMenu));
router.route('/:id').get(requireAuth, withDatabase(menus.getMenuDetails));
router.route('/:id/qr').post(requireAuth, withDatabase(menus.linkMenuQr));
router.route('/:id/categories').post(requireAuth, withDatabase(menus.createCategory));
router.route('/categories/:catId').delete(requireAuth, withDatabase(menus.deleteCategory));
router.route('/:id/items').post(requireAuth, withDatabase(menus.addMenuItem));
router.route('/items/:itemId').patch(requireAuth, withDatabase(menus.updateMenuItem)).delete(requireAuth, withDatabase(menus.deleteMenuItem));
router.route('/items/:itemId/availability').patch(requireAuth, withDatabase(menus.toggleItemAvailability));
router.route('/items/:itemId/price').patch(requireAuth, withDatabase(menus.updateItemPrice));

export default router;
