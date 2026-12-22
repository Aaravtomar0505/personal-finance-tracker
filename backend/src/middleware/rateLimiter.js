const rateLimit = require('express-rate-limit');

const rateLimitHandler = (message) => (req, res) => {
  res.status(429).json({
    error: message,
  });
};

// Auth endpoints: 5 requests per 15 minutes
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitHandler(
    'Too many authentication attempts. Limit is 5 requests per 15 minutes.'
  ),
});

// Transaction endpoints: 100 requests per hour
const transactionLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitHandler(
    'Transaction rate limit exceeded. Limit is 100 requests per hour.'
  ),
});

// Analytics endpoints: 50 requests per hour
const analyticsLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 50,
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitHandler(
    'Analytics rate limit exceeded. Limit is 50 requests per hour.'
  ),
});

module.exports = {
  authLimiter,
  transactionLimiter,
  analyticsLimiter,
};
