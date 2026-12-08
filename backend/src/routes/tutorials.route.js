import express from 'express';
import { requireAuth } from '../middleware/auth/index.js';
import withDatabase from '../utils/withDatabase.js';
import * as homeTutorial from '../components/tutorials/homeTutorialController.js';

const router = express.Router();

router.get('/home', requireAuth, withDatabase(homeTutorial.getHomeTutorialStatus));
router.post('/home/complete', requireAuth, withDatabase(homeTutorial.saveHomeTutorialStatus));
router.post('/home/restart', requireAuth, withDatabase(homeTutorial.restartHomeTutorial));

export default router;
