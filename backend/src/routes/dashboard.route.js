import express from 'express';
import { requireAuth } from '../middleware/auth/index.js';
import withDatabase from '../utils/withDatabase.js';
import * as getDashboard from '../components/dashboard/getDashboard.js';
import * as toggleTask from '../components/dashboard/toggleTask.js';

const router = express.Router();

router.route('/').get(requireAuth, withDatabase(getDashboard.controller));
router.route('/tasks/:id').patch(requireAuth, withDatabase(toggleTask.controller));

export default router;
