import express from 'express';
import { requireAuth } from '../middleware/auth/index.js';
import withDatabase from '../utils/withDatabase.js';
import * as catalogues from '../components/products/cataloguesController.js';

const router = express.Router();
router.get('/', requireAuth, withDatabase(catalogues.listCatalogues));
router.post('/', requireAuth, withDatabase(catalogues.createCatalogue));
router.get('/:id', requireAuth, withDatabase(catalogues.getCatalogue));
router.patch('/:id', requireAuth, withDatabase(catalogues.updateCatalogue));
router.post('/:id/products', requireAuth, withDatabase(catalogues.setCatalogueProducts));
router.post('/:id/link-qr', requireAuth, withDatabase(catalogues.linkCatalogueQr));
router.post('/:id/qr', requireAuth, withDatabase(catalogues.createCatalogueQr));
router.post('/:id/restore', requireAuth, withDatabase(catalogues.restoreCatalogue));
router.delete('/:id', requireAuth, withDatabase(catalogues.archiveCatalogue));
export default router;
