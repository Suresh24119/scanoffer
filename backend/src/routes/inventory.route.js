import express from 'express';
import { requireAuth } from '../middleware/auth/index.js';
import withDatabase from '../utils/withDatabase.js';
import * as inventory from '../components/products/inventoryController.js';

const router = express.Router();
router.get('/overview', requireAuth, withDatabase(inventory.inventoryOverview));
router.get('/', requireAuth, withDatabase(inventory.listInventory));
router.post('/adjustments', requireAuth, withDatabase(inventory.adjustInventory));
router.get('/movements', requireAuth, withDatabase(inventory.listInventoryMovements));
router.get('/low-stock', requireAuth, (req, res, next) => { req.query.filter = 'low_stock'; next(); }, withDatabase(inventory.listInventory));
router.get('/out-of-stock', requireAuth, (req, res, next) => { req.query.filter = 'out_of_stock'; next(); }, withDatabase(inventory.listInventory));
export default router;
