import express from 'express';
import { requireAuth } from '../middleware/auth/index.js';
import withDatabase from '../utils/withDatabase.js';
import * as scanner from '../components/scanner/scannerController.js';

const router = express.Router();

router.post('/resolve', requireAuth, withDatabase(scanner.resolveScannedQr));
router
  .route('/history')
  .get(requireAuth, withDatabase(scanner.getScanHistory))
  .post(requireAuth, withDatabase(scanner.saveScanHistory))
  .delete(requireAuth, withDatabase(scanner.clearScanHistory));
router.delete('/history/:id', requireAuth, withDatabase(scanner.deleteScanHistoryItem));

export default router;
