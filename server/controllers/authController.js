const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const { sendOtpSms } = require('../utils/smsService');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env'), override: true });

const JWT_SECRET = process.env.JWT_SECRET;
const useSecureCookies =
  process.env.COOKIE_SECURE === 'true' ||
  (process.env.COOKIE_SECURE !== 'false' &&
    process.env.NODE_ENV === 'production' &&
    (process.env.CLIENT_URL || '').startsWith('https://'));

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: useSecureCookies,
  sameSite: useSecureCookies ? 'none' : 'lax',
  maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
};

// Admin Login
exports.adminLogin = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({
      success: false,
      data: null,
      message: 'Email and password are required.',
      error: 'Bad Request'
    });
  }

  try {
    const result = await db.query('SELECT * FROM users WHERE email = $1 AND role = $2', [email.toLowerCase(), 'admin']);
    
    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        data: null,
        message: 'Invalid email or password.',
        error: 'Unauthorized'
      });
    }

    const user = result.rows[0];

    if (!user.is_active) {
      return res.status(403).json({
        success: false,
        data: null,
        message: 'Your account has been deactivated.',
        error: 'Forbidden'
      });
    }

    const isValidPassword = await bcrypt.compare(password, user.password_hash);
    if (!isValidPassword) {
      return res.status(401).json({
        success: false,
        data: null,
        message: 'Invalid email or password.',
        error: 'Unauthorized'
      });
    }

    const token = jwt.sign(
      { id: user.id, name: user.name, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.cookie('token', token, COOKIE_OPTIONS);

    return res.json({
      success: true,
      data: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      },
      message: 'Admin logged in successfully.',
      error: null
    });
  } catch (error) {
    console.error('Error in adminLogin:', error);
    return res.status(500).json({
      success: false,
      data: null,
      message: 'Internal server error.',
      error: error.message
    });
  }
};

// Engineer Login
exports.engineerLogin = async (req, res) => {
  const { engineer_id, password } = req.body;

  if (!engineer_id || !password) {
    return res.status(400).json({
      success: false,
      data: null,
      message: 'Engineer ID and password are required.',
      error: 'Bad Request'
    });
  }

  try {
    const result = await db.query('SELECT * FROM users WHERE engineer_id = $1 AND role IN ($2, $3)', [engineer_id, 'engineer', 'main_engineer']);
    
    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        data: null,
        message: 'Invalid Engineer ID or password.',
        error: 'Unauthorized'
      });
    }

    const user = result.rows[0];

    if (!user.is_active) {
      return res.status(403).json({
        success: false,
        data: null,
        message: 'Your account has been deactivated.',
        error: 'Forbidden'
      });
    }

    const isValidPassword = await bcrypt.compare(password, user.password_hash);
    if (!isValidPassword) {
      return res.status(401).json({
        success: false,
        data: null,
        message: 'Invalid Engineer ID or password.',
        error: 'Unauthorized'
      });
    }

    const token = jwt.sign(
      { id: user.id, name: user.name, engineer_id: user.engineer_id, role: user.role },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.cookie('token', token, COOKIE_OPTIONS);

    return res.json({
      success: true,
      data: {
        id: user.id,
        name: user.name,
        engineer_id: user.engineer_id,
        role: user.role
      },
      message: 'Engineer logged in successfully.',
      error: null
    });
  } catch (error) {
    console.error('Error in engineerLogin:', error);
    return res.status(500).json({
      success: false,
      data: null,
      message: 'Internal server error.',
      error: error.message
    });
  }
};

const normalizeMobile = (input) => {
  const trimmed = String(input || '').trim();
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits || trimmed;
};

const findStaffByMobile = async (mobileInput) => {
  const raw = String(mobileInput || '').trim();
  const normalized = normalizeMobile(raw);
  let result = await db.query(
    'SELECT * FROM users WHERE mobile = $1 AND role IN ($2, $3, $4)',
    [raw, 'admin', 'engineer', 'main_engineer']
  );
  if (result.rows.length === 0 && normalized !== raw) {
    result = await db.query(
      'SELECT * FROM users WHERE mobile = $1 AND role IN ($2, $3, $4)',
      [normalized, 'admin', 'engineer', 'main_engineer']
    );
  }
  return result.rows[0] || null;
};

// Unified Password Login (Mobile Number, Email, or Engineer ID + Password)
exports.passwordLogin = async (req, res) => {
  const rawIdentifier = (req.body.identifier || req.body.mobile || req.body.email || req.body.engineer_id || '').trim();
  const { password } = req.body;

  if (!rawIdentifier || !password) {
    return res.status(400).json({
      success: false,
      data: null,
      message: 'Mobile number (or Email / ID) and password are required.',
      error: 'Bad Request'
    });
  }

  try {
    let user = await findStaffByMobile(rawIdentifier);

    if (!user && rawIdentifier.includes('@')) {
      const emailRes = await db.query(
        'SELECT * FROM users WHERE email = $1 AND role IN ($2, $3, $4)',
        [rawIdentifier.toLowerCase(), 'admin', 'engineer', 'main_engineer']
      );
      user = emailRes.rows[0] || null;
    }

    if (!user) {
      const engRes = await db.query(
        'SELECT * FROM users WHERE engineer_id = $1 AND role IN ($2, $3)',
        [rawIdentifier, 'engineer', 'main_engineer']
      );
      user = engRes.rows[0] || null;
    }

    if (!user || !user.password_hash) {
      return res.status(401).json({
        success: false,
        data: null,
        message: 'Invalid credentials.',
        error: 'Unauthorized'
      });
    }

    if (!user.is_active) {
      return res.status(403).json({
        success: false,
        data: null,
        message: 'Your account has been deactivated. Contact administrator.',
        error: 'Forbidden'
      });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        data: null,
        message: 'Invalid credentials.',
        error: 'Unauthorized'
      });
    }

    const token = jwt.sign(
      {
        id: user.id,
        name: user.name,
        email: user.email || null,
        mobile: user.mobile || null,
        role: user.role,
        engineer_id: user.engineer_id || null
      },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.cookie('token', token, COOKIE_OPTIONS);

    return res.json({
      success: true,
      data: {
        id: user.id,
        name: user.name,
        email: user.email || null,
        mobile: user.mobile || null,
        role: user.role,
        engineer_id: user.engineer_id || null
      },
      message: 'Logged in successfully.',
      error: null
    });
  } catch (error) {
    console.error('Error in passwordLogin:', error);
    return res.status(500).json({
      success: false,
      data: null,
      message: 'Internal server error.',
      error: error.message
    });
  }
};

// Send OTP
exports.sendOtp = async (req, res) => {
  const { mobile } = req.body;

  if (!mobile) {
    return res.status(400).json({
      success: false,
      data: null,
      message: 'Mobile number is required.',
      error: 'Bad Request'
    });
  }

  try {
    // Validate that the mobile number exists for an admin or engineer
    const user = await findStaffByMobile(mobile);
    if (!user) {
      return res.status(404).json({
        success: false,
        data: null,
        message: 'No registered Admin or Engineer account found with this mobile number.',
        error: 'Not Found'
      });
    }

    // Generate 6 digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes expiry

    // Save to otp_logs using the canonical stored mobile
    await db.query(
      'INSERT INTO otp_logs (mobile, otp, expires_at, used) VALUES ($1, $2, $3, $4)',
      [user.mobile, otp, expiresAt, false]
    );

    const smsResult = await sendOtpSms(user.mobile, otp);
    if (!smsResult.sent) {
      console.log(`\n========================================`);
      console.log(`[MOCK OTP] Mobile: ${user.mobile} | OTP: ${otp}`);
      console.log(`========================================\n`);
    }

    return res.json({
      success: true,
      data: smsResult.sent || process.env.NODE_ENV === 'production' ? null : { otp },
      message: smsResult.sent
        ? 'OTP sent to your registered mobile number via SMS.'
        : 'OTP sent successfully. (Mocked - check server console)',
      error: null
    });
  } catch (error) {
    console.error('Error in sendOtp:', error);
    return res.status(500).json({
      success: false,
      data: null,
      message: error.message || 'Failed to send OTP.',
      error: error.message
    });
  }
};

// Verify OTP & Unified Login (Admin and Engineer)
exports.verifyOtp = async (req, res) => {
  const { mobile, otp } = req.body;

  if (!mobile || !otp) {
    return res.status(400).json({
      success: false,
      data: null,
      message: 'Mobile number and OTP are required.',
      error: 'Bad Request'
    });
  }

  try {
    const user = await findStaffByMobile(mobile);
    if (!user) {
      return res.status(404).json({
        success: false,
        data: null,
        message: 'User account not found or access denied.',
        error: 'Not Found'
      });
    }

    // Check if matching, unused, and active OTP exists
    const otpResult = await db.query(
      'SELECT * FROM otp_logs WHERE mobile = $1 AND otp = $2 AND used = FALSE AND expires_at > NOW() ORDER BY id DESC LIMIT 1',
      [user.mobile, String(otp).trim()]
    );

    if (otpResult.rows.length === 0) {
      return res.status(400).json({
        success: false,
        data: null,
        message: 'Invalid or expired OTP.',
        error: 'Bad Request'
      });
    }

    const log = otpResult.rows[0];

    // Mark OTP as used
    await db.query('UPDATE otp_logs SET used = TRUE WHERE id = $1', [log.id]);

    if (!user.is_active) {
      return res.status(403).json({
        success: false,
        data: null,
        message: 'Your account has been deactivated.',
        error: 'Forbidden'
      });
    }

    const token = jwt.sign(
      { id: user.id, name: user.name, mobile: user.mobile, role: user.role, engineer_id: user.engineer_id || null },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.cookie('token', token, COOKIE_OPTIONS);

    return res.json({
      success: true,
      data: {
        id: user.id,
        name: user.name,
        mobile: user.mobile,
        role: user.role,
        engineer_id: user.engineer_id || null
      },
      message: 'Logged in successfully.',
      error: null
    });
  } catch (error) {
    console.error('Error in verifyOtp:', error);
    return res.status(500).json({
      success: false,
      data: null,
      message: 'Internal server error during verification.',
      error: error.message
    });
  }
};

// Check Auth Status (Self)
exports.getSelf = async (req, res) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      data: null,
      message: 'Not authenticated.',
      error: 'Unauthorized'
    });
  }

  return res.json({
    success: true,
    data: req.user,
    message: 'User authentication verified.',
    error: null
  });
};

// Logout
exports.logout = async (req, res) => {
  res.clearCookie('token', {
    httpOnly: true,
    secure: useSecureCookies,
    sameSite: useSecureCookies ? 'none' : 'lax'
  });
  return res.json({
    success: true,
    data: null,
    message: 'Logged out successfully.',
    error: null
  });
};
