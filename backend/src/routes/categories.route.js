import express from 'express';
import { requireAuth } from '../middleware/auth/index.js';
import withDatabase from '../utils/withDatabase.js';
import * as categories from '../components/products/categoriesController.js';

const router = express.Router();
router.get('/', requireAuth, withDatabase(categories.listCategories));
router.post('/', requireAuth, withDatabase(categories.createCategory));
router.patch('/:id', requireAuth, withDatabase(categories.updateCategory));
router.delete('/:id', requireAuth, withDatabase(categories.archiveCategory));
router.post('/:id/restore', requireAuth, withDatabase(categories.restoreCategory));
export default router;
