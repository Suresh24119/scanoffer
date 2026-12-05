import express from 'express';
import { requireAuth } from '../middleware/auth/index.js';
import withDatabase from '../utils/withDatabase.js';
import * as products from '../components/products/productsController.js';
import * as variants from '../components/products/variantsController.js';
import * as catalogues from '../components/products/cataloguesController.js';
import * as imports from '../components/products/productImportController.js';
import * as analytics from '../components/products/productAnalyticsController.js';

const router = express.Router();

router.get('/dashboard', requireAuth, withDatabase(products.productDashboard));
router.get('/analytics', requireAuth, withDatabase(analytics.productAnalytics));
router.get('/export', requireAuth, withDatabase(imports.exportProducts));
router.post('/import/preview', requireAuth, withDatabase(imports.previewImport));
router.post('/import', requireAuth, withDatabase(imports.confirmImport));
router.get('/import/:jobId', requireAuth, withDatabase(imports.getImportJob));

router.get('/:id/variants', requireAuth, withDatabase(variants.listVariants));
router.post('/:id/variants', requireAuth, withDatabase(variants.createVariant));
router.patch('/:id/variants/:variantId', requireAuth, withDatabase(variants.updateVariant));
router.post('/:id/images', requireAuth, withDatabase(variants.addProductImages));
router.delete('/:id/images/:imageId', requireAuth, withDatabase(variants.removeProductImage));
router.patch('/:id/price', requireAuth, withDatabase(products.updateProductPrice));
router.patch('/:id/status', requireAuth, withDatabase(products.updateProductStatus));
router.post('/:id/restore', requireAuth, withDatabase(products.restoreProduct));
router.post('/:id/qr', requireAuth, withDatabase(catalogues.createProductQr));
router.route('/:id').get(requireAuth, withDatabase(products.getProduct)).patch(requireAuth, withDatabase(products.updateProduct)).delete(requireAuth, withDatabase(products.archiveProduct));
router.route('/').get(requireAuth, withDatabase(products.listProducts)).post(requireAuth, withDatabase(products.createProduct));

export default router;
