const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { authLimiter } = require('../middleware/rateLimiters');
const { authenticate } = require('../middleware/authMiddleware');

// Auth endpoints with strict rate limiting
router.post('/login', authLimiter, authController.passwordLogin);
router.post('/admin-login', authLimiter, authController.adminLogin);
router.post('/send-otp', authLimiter, authController.sendOtp);
router.post('/verify-otp', authLimiter, authController.verifyOtp);
router.post('/engineer-login', authLimiter, authController.engineerLogin);

// Authenticated session check & logout
router.get('/self', authenticate, authController.getSelf);
router.post('/logout', authController.logout);

module.exports = router;
