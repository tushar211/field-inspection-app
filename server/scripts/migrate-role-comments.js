const db = require('../config/db');
const bcrypt = require('bcrypt');

const runMigration = async () => {
  console.log('=== Starting Role and Comments Migration ===');
  
  try {
    // 1. Drop check constraint on users role and update it
    console.log('Updating users table check constraint for roles...');
    // We try to find the constraint name. In schema.sql it was anonymous or auto-named.
    // Let's drop constraint by trying users_role_check
    await db.query(`
      ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
    `);
    
    // Add the new check constraint allowing 'main_engineer'
    await db.query(`
      ALTER TABLE users ADD CONSTRAINT users_role_check 
      CHECK (role IN ('admin', 'client', 'engineer', 'main_engineer'));
    `);
    console.log('[SUCCESS] Role check constraint updated.');

    // 2. Add supervisor_id self-reference column if not exists
    console.log('Adding supervisor_id column to users table...');
    await db.query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS supervisor_id INT REFERENCES users(id) ON DELETE SET NULL;
    `);
    console.log('[SUCCESS] supervisor_id column added.');

    // 3. Create slide_comments table
    console.log('Creating slide_comments table...');
    await db.query(`
      CREATE TABLE IF NOT EXISTS slide_comments (
        id SERIAL PRIMARY KEY,
        inspection_id INT REFERENCES inspections(id) ON DELETE CASCADE,
        slide_index INT NOT NULL,
        user_id INT REFERENCES users(id) ON DELETE CASCADE,
        comment TEXT NOT NULL,
        parent_id INT REFERENCES slide_comments(id) ON DELETE CASCADE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log('[SUCCESS] slide_comments table created.');

    // Create index on inspection_id for performance
    await db.query(`
      CREATE INDEX IF NOT EXISTS idx_slide_comments_inspection ON slide_comments(inspection_id);
    `);

    // 4. Seed test Lead Engineer (main_engineer)
    const leadEmail = 'lead@fimapp.com';
    const leadCheck = await db.query('SELECT * FROM users WHERE email = $1 AND role = $2', [leadEmail, 'main_engineer']);
    let leadId = null;

    if (leadCheck.rows.length === 0) {
      console.log('Seeding default Lead Engineer (main_engineer)...');
      const passwordHash = await bcrypt.hash('leadpassword', 12);
      const leadResult = await db.query(`
        INSERT INTO users (name, email, password_hash, mobile, role, engineer_id, is_active)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING id
      `, ['Lead Engineer', leadEmail, passwordHash, '8888888888', 'main_engineer', 'LEAD001', true]);
      leadId = leadResult.rows[0].id;
      console.log(`[SEED] Lead Engineer seeded. Email: ${leadEmail}, Password: leadpassword, Mobile: 8888888888`);
    } else {
      leadId = leadCheck.rows[0].id;
      console.log('Lead Engineer already exists.');
    }

    // 5. Seed test Associate Engineer (sub_engineer) and assign to Lead
    const associateEmail = 'associate@fimapp.com';
    const associateCheck = await db.query('SELECT * FROM users WHERE email = $1 AND role = $2', [associateEmail, 'engineer']);
    
    if (associateCheck.rows.length === 0) {
      console.log('Seeding default Associate Engineer (engineer/sub_engineer)...');
      const passwordHash = await bcrypt.hash('subpassword', 12);
      await db.query(`
        INSERT INTO users (name, email, password_hash, mobile, role, engineer_id, supervisor_id, is_active)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      `, ['Associate Engineer', associateEmail, passwordHash, '7777777777', 'engineer', 'SUB001', leadId, true]);
      console.log(`[SEED] Associate Engineer seeded. Email: ${associateEmail}, Password: subpassword, Mobile: 7777777777, Supervisor: Lead Engineer`);
    } else {
      // Update existing associate supervisor if not set
      await db.query(`
        UPDATE users SET supervisor_id = $1 WHERE email = $2 AND role = $3 AND supervisor_id IS NULL
      `, [leadId, associateEmail, 'engineer']);
      console.log('Associate Engineer already exists.');
    }

    console.log('=== Migration Complete ===');
  } catch (err) {
    console.error('[MIGRATION ERROR] Migration failed:', err.message);
  } finally {
    await db.pool.end();
  }
};

runMigration();
