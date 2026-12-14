const { Client, Pool } = require('pg');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcrypt');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  console.error('DATABASE_URL is not defined in the environment variables.');
  process.exit(1);
}

// Extract base URL and database name
// Format: postgresql://username:password@host:port/database
const matches = connectionString.match(/^(postgresql:\/\/[^/]+\/)([^?]+)(.*)$/);
if (!matches) {
  console.error('Invalid DATABASE_URL format.');
  process.exit(1);
}

const baseUrl = matches[1];
const dbName = matches[2];
const queryParams = matches[3];
const adminDbUrl = `${baseUrl}postgres${queryParams}`;

const createDatabaseIfNotExists = async () => {
  console.log(`Checking if database "${dbName}" exists...`);
  const client = new Client({
    connectionString: adminDbUrl,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
  });

  await client.connect();

  try {
    const res = await client.query(`SELECT 1 FROM pg_database WHERE datname = $1`, [dbName]);
    if (res.rows.length === 0) {
      console.log(`Database "${dbName}" does not exist. Creating database...`);
      // CREATE DATABASE cannot run inside a transaction block or with query parameterization
      await client.query(`CREATE DATABASE ${dbName}`);
      console.log(`Database "${dbName}" created successfully.`);
    } else {
      console.log(`Database "${dbName}" already exists.`);
    }
  } catch (err) {
    console.error('Error checking/creating database:', err.message);
    throw err;
  } finally {
    await client.end();
  }
};

const initDb = async () => {
  console.log('=== FIMS Database Provisioning & Initialization ===');
  
  try {
    // 1. Create database if it doesn't exist
    await createDatabaseIfNotExists();

    // 2. Connect to the actual target database
    const pool = new Pool({
      connectionString,
      ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
    });

    console.log('Reading schema.sql...');
    const schemaPath = path.join(__dirname, '../db/schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');

    console.log(`Connecting to "${dbName}" database to run schema...`);
    await pool.query(schemaSql);
    console.log('[SUCCESS] Database schema initialized (tables created).');

    // 3. Seed default admin if not exists
    const adminEmail = 'admin@fimapp.com';
    const checkAdmin = await pool.query('SELECT * FROM users WHERE email = $1 AND role = $2', [adminEmail, 'admin']);
    
    if (checkAdmin.rows.length === 0) {
      console.log('Seeding default Super Admin user...');
      const defaultPassword = 'adminpassword';
      const saltRounds = 12;
      const hashedPassword = await bcrypt.hash(defaultPassword, saltRounds);
      
      await pool.query(
        `INSERT INTO users (name, email, password_hash, role, is_active)
         VALUES ($1, $2, $3, $4, $5)`,
        ['Super Admin', adminEmail, hashedPassword, 'admin', true]
      );
      console.log(`[SEED SUCCESS] Admin user created.\nEmail: ${adminEmail}\nPassword: ${defaultPassword}`);
    } else {
      console.log('Admin user already exists in database.');
    }

    await pool.end();
    console.log('Database connection pool closed successfully.');
  } catch (err) {
    console.error('[ERROR] Database initialization failed:', err.message);
  }
};

initDb();
