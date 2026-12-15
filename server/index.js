const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcrypt');
const db = require('./config/db');

require('dotenv').config({ path: path.resolve(__dirname, '.env'), override: true });

const app = express();
// Trust Nginx reverse proxy headers (required for express-rate-limit & secure proxy IPs)
app.set('trust proxy', 1);
const PORT = process.env.PORT || 5000;

// Ensure logs, uploads, and pdfs directories exist
const logsDir = path.join(__dirname, 'logs');
const uploadsDir = path.join(__dirname, 'uploads');
const pdfsDir = path.join(__dirname, 'pdfs');

[logsDir, uploadsDir, pdfsDir].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// Configure Morgan logging
// Access Log - logs all standard requests
const accessLogStream = fs.createWriteStream(path.join(logsDir, 'access.log'), { flags: 'a' });
app.use(morgan('combined', { stream: accessLogStream }));
app.use(morgan('dev')); // Console logging for developer visual check

// Security Middlewares
app.use(
  helmet({
    crossOriginResourcePolicy: false, // Allows cross-origin image loading in local dev
    contentSecurityPolicy: false // Disable CSP restrictions for local development testing
  })
);

// Hide X-Powered-By header
app.disable('x-powered-by');

// CORS configurations (supports comma-separated origins in CLIENT_URL plus same-host requests)
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:3000')
  .split(',')
  .map(origin => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);
app.use(
  cors((req, callback) => {
    const origin = req.header('Origin');
    const normalizedOrigin = origin ? origin.replace(/\/+$/, '') : origin;
    const host = req.get('host');
    const isSameHost =
      Boolean(host && normalizedOrigin) &&
      (normalizedOrigin === `https://${host}` || normalizedOrigin === `http://${host}`);
    const isAllowed = !normalizedOrigin || isSameHost || allowedOrigins.includes(normalizedOrigin);

    if (!isAllowed) {
      console.warn(`[CORS BLOCKED] Origin: "${origin}" | Host: "${host}" | Allowed: ${allowedOrigins.join(', ')}`);
      return callback(new Error('Not allowed by CORS'));
    }

    return callback(null, {
      origin: true,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'Cookie']
    });
  })
);

// Standard parsers
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Serve uploads and pdfs statically for development and backup reference
app.use('/uploads', express.static(uploadsDir));
app.use('/pdfs', express.static(pdfsDir));

// Serve React frontend static files (unconditionally registered)
const buildPath = path.join(__dirname, '../client/build');
app.use(express.static(buildPath));

// Mount API routes
const authRoutes = require('./routes/authRoutes');
const adminRoutes = require('./routes/adminRoutes');
const engineerRoutes = require('./routes/engineerRoutes');
const clientRoutes = require('./routes/clientRoutes');
const commentRoutes = require('./routes/commentRoutes');

app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/engineer', engineerRoutes);
app.use('/api/client', clientRoutes);
app.use('/api/comments', commentRoutes);

// Wildcard route to serve React index.html (dynamically checking existence)
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) {
    return next();
  }
  const indexPath = path.join(buildPath, 'index.html');
  if (fs.existsSync(indexPath)) {
    return res.sendFile(indexPath);
  }
  next();
});

// Global Error Handler
const errorLogStream = fs.createWriteStream(path.join(logsDir, 'error.log'), { flags: 'a' });
app.use((err, req, res, next) => {
  const timestamp = new Date().toISOString();
  const logMessage = `[${timestamp}] ${req.method} ${req.url} - Error: ${err.message}\nStack: ${err.stack}\n\n`;
  errorLogStream.write(logMessage);
  console.error(err);

  // Return standard JSON response format
  return res.status(err.status || 500).json({
    success: false,
    data: null,
    message: err.message || 'Internal server error.',
    error: process.env.NODE_ENV === 'development' ? err.stack : 'ServerError'
  });
});

// Seed default Super Admin user
const seedSuperAdmin = async () => {
  try {
    const adminEmail = 'admin@fimapp.com';
    const checkAdmin = await db.query('SELECT * FROM users WHERE email = $1 AND role = $2', [adminEmail, 'admin']);
    
    if (checkAdmin.rows.length === 0) {
      console.log('Seeding default Super Admin user...');
      const defaultPassword = 'adminpassword';
      const saltRounds = 12;
      const hashedPassword = await bcrypt.hash(defaultPassword, saltRounds);
      
      await db.query(
        `INSERT INTO users (name, email, password_hash, role, mobile, is_active)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        ['Super Admin', adminEmail, hashedPassword, 'admin', '9999999999', true]
      );
      console.log(`[SEED SUCCESS] Admin user created.\nEmail: ${adminEmail}\nPassword: ${defaultPassword}\nMobile: 9999999999`);
    } else {
      const admin = checkAdmin.rows[0];
      if (!admin.mobile) {
        console.log('Updating existing Super Admin with default mobile number for OTP...');
        await db.query("UPDATE users SET mobile = '9999999999' WHERE id = $1", [admin.id]);
      }
    }
  } catch (error) {
    console.error('Error seeding Super Admin:', error);
  }
};

// Start Server
app.listen(PORT, async () => {
  console.log(`FIMS Backend Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
  await seedSuperAdmin();
});
