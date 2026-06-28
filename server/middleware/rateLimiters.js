const rateLimit = require('express-rate-limit');

// General API rate limiter: max 200 requests per 15 minutes
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200,
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again after 15 minutes.',
    error: 'Rate limit exceeded'
  },
  standardHeaders: true,
  legacyHeaders: false
});

// Strict rate limiter for authentication routes: max 5 requests per minute
const authLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 5,
  message: {
    success: false,
    message: 'Too many login attempts. Please try again in a minute.',
    error: 'Auth rate limit exceeded'
  },
  standardHeaders: true,
  legacyHeaders: false
});

module.exports = {
  apiLimiter,
  authLimiter
};
