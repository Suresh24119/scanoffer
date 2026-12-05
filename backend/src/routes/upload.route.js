import express from 'express';
import { requireAuth } from '../middleware/auth/index.js';
import withDatabase from '../utils/withDatabase.js';
import * as uploadMedia from '../components/upload/uploadMedia.js';

const router = express.Router();

router.route('/limits').get(requireAuth, withDatabase(uploadMedia.getLimits));
router.route('/').get(requireAuth, withDatabase(uploadMedia.listUploads)).post(withDatabase(uploadMedia.controller));
router.route('/:id').delete(requireAuth, withDatabase(uploadMedia.deleteUpload));

export default router;
