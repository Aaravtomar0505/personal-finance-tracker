const express = require('express');
const { getAnalytics, getPerformanceMetrics } = require('../controllers/analyticsController');
const { authenticateToken } = require('../middleware/auth');
const { analyticsLimiter } = require('../middleware/rateLimiter');

const router = express.Router();

router.use(authenticateToken);

// Accessible to all roles including read-only
router.get('/', analyticsLimiter, getAnalytics);
router.get('/metrics', getPerformanceMetrics);

module.exports = router;
