const db = require('../config/db');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const runDiagnostics = async () => {
  console.log('=== FIMS Database Diagnostics ===');
  console.log(`Connecting to database...`);
  
  try {
    const res = await db.query('SELECT NOW()');
    console.log(`[SUCCESS] Connected to Postgres. Server time: ${res.rows[0].now}`);
  } catch (err) {
    console.error(`[ERROR] Database connection failed. Details:`, err.message);
    console.log('\nPlease ensure:');
    console.log('1. PostgreSQL service is running.');
    console.log('2. The database specified in server/.env exists.');
    console.log('3. The credentials in DATABASE_URL are correct.');
    process.exit(1);
  }

  try {
    console.log('\nChecking database tables schema...');
    const tablesCheck = await db.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public'
    `);
    
    const existingTables = tablesCheck.rows.map(r => r.table_name);
    console.log(`Found public tables: ${existingTables.join(', ') || 'None'}`);

    const requiredTables = ['users', 'templates', 'inspections', 'images', 'otp_logs'];
    const missingTables = requiredTables.filter(t => !existingTables.includes(t));

    if (missingTables.length > 0) {
      console.log(`\n[WARNING] Missing tables: ${missingTables.join(', ')}`);
      console.log('Please execute the database migration file to set up the tables:');
      console.log('psql -d <database_url> -f server/db/schema.sql');
    } else {
      console.log('[SUCCESS] All required database tables are configured correctly.');
    }
  } catch (err) {
    console.error('[ERROR] Failed to query schema details:', err.message);
  } finally {
    // Terminate pool connection
    await db.pool.end();
    console.log('\nDiagnostics complete. Connection pool closed.');
  }
};

runDiagnostics();
