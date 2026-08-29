const express = require('express');
const router = express.Router();
const { login, register, getMe, guestLogin } = require('../controllers/authController');
const { authenticateToken } = require('../middleware/authMiddleware');

router.post('/login', login);
router.post('/register', register);
router.post('/guest-login', guestLogin);
router.get('/me', authenticateToken, getMe);

module.exports = router;

