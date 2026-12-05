import express from 'express';
import { requireAuth } from '../middleware/auth/index.js';
import withDatabase from '../utils/withDatabase.js';
import * as getProfile from '../components/business/getProfile.js';
import * as updateProfile from '../components/business/updateProfile.js';

const router = express.Router();

router
  .route('/profile')
  .get(requireAuth, withDatabase(getProfile.controller))
  .put(requireAuth, withDatabase(updateProfile.controller));

export default router;
