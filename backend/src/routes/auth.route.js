import express from 'express';
import { requireAuth } from '../middleware/auth/index.js';
import { authLimiter } from '../middleware/rateLimiter.js';
import withDatabase from '../utils/withDatabase.js';
import * as signupRequest from '../components/auth/signupRequest.js';
import * as sendOtp from '../components/auth/sendOtp.js';
import * as verifyOtp from '../components/auth/verifyOtp.js';
import * as register from '../components/auth/register.js';
import * as login from '../components/auth/login.js';
import * as profile from '../components/auth/profileController.js';

const router = express.Router();

router.route('/signup-request').post(authLimiter, withDatabase(signupRequest.controller));
router.route('/send-otp').post(authLimiter, withDatabase(sendOtp.controller));
router.route('/verify-otp').post(authLimiter, withDatabase(verifyOtp.controller));
router.route('/register').post(authLimiter, withDatabase(register.controller));
router.route('/login').post(authLimiter, withDatabase(login.controller));
router.route('/me').get(requireAuth, withDatabase(profile.getMe));
router.route('/profile').patch(requireAuth, withDatabase(profile.updateProfile));
router.route('/logout').post(profile.logout);
router.route('/account').delete(requireAuth, withDatabase(profile.deleteAccount));

export default router;
