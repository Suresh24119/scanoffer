import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { requireAuth } from '../middleware/auth/index.js';
import db from '../service/database/index.js';
import { getPlanById } from '../config/plans.js';
import { checkQrEligibility } from '../service/subscription/index.js';
import withDatabase from '../utils/withDatabase.js';
import * as uploadMedia from '../components/upload/uploadMedia.js';

const router = express.Router();
const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { success: false, code: 'UPLOAD_RATE_LIMITED', error: 'Too many uploads. Please try again later.' },
});
async function parseUploadJson(req, res, next) {
  try {
    const eligibility = await db.withRequestContext(() => checkQrEligibility(db, req.userId));
    const plan = getPlanById(eligibility.plan_id);
    const maxFileBytes = Math.max(plan.maxPdfMb || 10, plan.maxImageMb || 5) * 1024 * 1024;
    const maxRequestBytes = Math.ceil(maxFileBytes / 3) * 4 + 64 * 1024;
    return express.json({ limit: maxRequestBytes, inflate: false })(req, res, next);
  } catch (error) {
    return next(error);
  }
}

router.route('/limits').get(requireAuth, withDatabase(uploadMedia.getLimits));
router.route('/').get(requireAuth, withDatabase(uploadMedia.listUploads)).post(uploadLimiter, requireAuth, parseUploadJson, withDatabase(uploadMedia.controller));
router.route('/:id').delete(requireAuth, withDatabase(uploadMedia.deleteUpload));

export default router;
