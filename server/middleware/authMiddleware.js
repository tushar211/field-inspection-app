const jwt = require('jsonwebtoken');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
  console.error('CRITICAL ERROR: JWT_SECRET is not defined in the environment variables.');
  process.exit(1);
}

// Authenticate JWT from cookies
const authenticate = (req, res, next) => {
  const token = req.cookies.token;

  if (!token) {
    return res.status(401).json({
      success: false,
      data: null,
      message: 'Access denied. No token provided.',
      error: 'Unauthorized'
    });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    res.clearCookie('token');
    return res.status(401).json({
      success: false,
      data: null,
      message: 'Invalid or expired token.',
      error: 'Unauthorized'
    });
  }
};

// Authorize roles
const authorize = (allowedRoles = []) => {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        data: null,
        message: 'Access denied. You do not have the required permissions.',
        error: 'Forbidden'
      });
    }
    next();
  };
};

module.exports = {
  authenticate,
  authorize
};
