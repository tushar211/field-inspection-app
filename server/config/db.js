const { Pool } = require('pg');
const bcrypt = require('bcrypt');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  console.error('CRITICAL ERROR: DATABASE_URL is not defined in the environment variables.');
  process.exit(1);
}

// In-Memory Database for local preview fallback
const inMemoryDb = {
  users: [],
  templates: [],
  inspections: [],
  images: [],
  otp_logs: [],
  slide_comments: [],
  userIdCounter: 1,
  templateIdCounter: 1,
  inspectionIdCounter: 1,
  imageIdCounter: 1,
  otpIdCounter: 1,
  slideCommentIdCounter: 1
};

let useMock = true;
const isLocalDb = /@(localhost|127\.0\.0\.1)(:|\/|$)/.test(connectionString);
const useSsl =
  process.env.DB_SSL === 'true' ||
  connectionString.includes('sslmode=require') ||
  (process.env.NODE_ENV === 'production' &&
    !isLocalDb &&
    process.env.DB_SSL !== 'false' &&
    !connectionString.includes('sslmode=disable'));

const pool = new Pool({
  connectionString,
  ssl: useSsl ? { rejectUnauthorized: false } : false
});

// Perform a test connection check
const connectionCheckPromise = pool.query('SELECT NOW()')
  .then(() => {
    console.log('[DATABASE] Connected to live PostgreSQL database successfully.');
    useMock = false; // Disable mock if connection succeeds
  })
  .catch((err) => {
    if (process.env.NODE_ENV === 'production' && process.env.ALLOW_MOCK_DB !== 'true') {
      console.error('[DATABASE FATAL] PostgreSQL connection failed in production:', err.message);
      process.exit(1);
    }
    console.warn('\n======================================================================');
    console.warn(`[DATABASE WARNING] PostgreSQL connection failed (${err.message}).`);
    console.warn('[DATABASE WARNING] Falling back to IN-MEMORY DATABASE for local testing.');
    console.warn('======================================================================\n');
    useMock = true; // Stay in mock fallback
  });

pool.on('error', (err) => {
  if (!useMock) {
    console.error('Unexpected error on idle PostgreSQL client', err);
  }
});

// JS-based SQL Emulator
const emulateQuery = async (text, params = []) => {
  const sql = text.trim().replace(/\s+/g, ' ');
  
  try {
    // 1. SELECT NOW()
    if (sql.includes('SELECT NOW()')) {
      return { rows: [{ now: new Date() }] };
    }

    // 2. Auth: Admin / unified email login lookup
    if (sql.includes('SELECT * FROM users WHERE email = $1 AND role')) {
      const email = params[0]?.toLowerCase();
      const roles = params.slice(1);
      const rows = inMemoryDb.users.filter(u => u.email === email && roles.includes(u.role));
      return { rows };
    }

    // 3. Auth: Engineer login lookup
    if (sql.includes('SELECT * FROM users WHERE engineer_id = $1 AND role')) {
      const engId = params[0];
      const roles = params.slice(1);
      const rows = inMemoryDb.users.filter(u => u.engineer_id === engId && roles.includes(u.role));
      return { rows };
    }

    // 4. Seeding Check Admin
    if (sql.includes('SELECT * FROM users WHERE email = $1 AND role = $2')) {
      const email = params[0]?.toLowerCase();
      const role = params[1];
      const rows = inMemoryDb.users.filter(u => u.email === email && u.role === role);
      return { rows };
    }

    // 5. Insert User (Admin seeding / Client dynamic signup / Engineer creation)
    if (sql.includes('INSERT INTO users')) {
      // Parse parameters.
      // Admin: (name, email, password_hash, role, is_active)
      // Client: (name, mobile, role, is_active)
      // Engineer: (name, engineer_id, password_hash, mobile, email, role, is_active)
      let name, email, password_hash, role, is_active, mobile, engineer_id;

      if (params.length === 5 && sql.includes('email') && sql.includes('password_hash')) {
        // Admin insert
        [name, email, password_hash, role, is_active] = params;
      } else if (params.length === 4 && sql.includes('mobile') && sql.includes('role')) {
        // Client insert
        [name, mobile, role, is_active] = params;
      } else if (params.length === 7) {
        // Engineer insert
        [name, engineer_id, password_hash, mobile, email, role, is_active] = params;
      }

      const newUser = {
        id: inMemoryDb.userIdCounter++,
        name,
        email: email ? email.toLowerCase() : null,
        mobile,
        engineer_id,
        password_hash,
        role,
        is_active: is_active === undefined ? true : is_active,
        created_at: new Date()
      };

      inMemoryDb.users.push(newUser);
      return { rows: [newUser] };
    }

    // 6. OTP Log Creation
    if (sql.includes('INSERT INTO otp_logs (mobile, otp, expires_at, used)')) {
      const [mobile, otp, expires_at, used] = params;
      const log = {
        id: inMemoryDb.otpIdCounter++,
        mobile,
        otp,
        expires_at,
        used
      };
      inMemoryDb.otp_logs.push(log);
      return { rows: [log] };
    }

    // 7. OTP Log Verification lookup
    if (sql.includes('SELECT * FROM otp_logs WHERE mobile = $1 AND otp = $2 AND used = FALSE')) {
      const [mobile, otp] = params;
      const now = new Date();
      // Find valid OTP
      const logs = inMemoryDb.otp_logs.filter(
        l => l.mobile === mobile && l.otp === otp && !l.used && l.expires_at > now
      );
      // Sort desc
      logs.sort((a, b) => b.id - a.id);
      return { rows: logs.slice(0, 1) };
    }

    // 8. Mark OTP as used
    if (sql.includes('UPDATE otp_logs SET used = TRUE WHERE id = $1')) {
      const [id] = params;
      const log = inMemoryDb.otp_logs.find(l => l.id === id);
      if (log) log.used = true;
      return { rows: [log] };
    }

    // 9. Check existing client user
    if (sql.includes('SELECT * FROM users WHERE mobile = $1 AND role = $2')) {
      const [mobile, role] = params;
      const rows = inMemoryDb.users.filter(u => u.mobile === mobile && u.role === role);
      return { rows };
    }

    // 10. Check self user
    if (sql.includes('SELECT * FROM users WHERE id = $1')) {
      const [id] = params;
      const rows = inMemoryDb.users.filter(u => u.id === parseInt(id));
      return { rows };
    }

    // 11. Get all engineers list
    if (sql.includes('SELECT id, name, email, mobile, engineer_id, is_active, created_at FROM users WHERE role = $1')) {
      const [role] = params;
      const rows = inMemoryDb.users.filter(u => u.role === role);
      rows.sort((a, b) => b.id - a.id);
      return { rows };
    }

    // 12. Check duplicate user validation
    if (sql.includes('SELECT id, engineer_id, mobile, email FROM users WHERE engineer_id = $1 OR mobile = $2')) {
      // Checks for conflict
      const [engineer_id, mobile, email, id] = params;
      const rows = inMemoryDb.users.filter(u => {
        // Exclude current id if updating
        if (id && u.id === parseInt(id)) return false;
        
        return (
          u.engineer_id === engineer_id ||
          u.mobile === mobile ||
          (email && u.email === email.toLowerCase())
        );
      });
      return { rows };
    }

    // 13. Update engineer detail
    if (sql.includes('UPDATE users SET name = $1')) {
      // UPDATE users SET name = $1, engineer_id = $2, mobile = $3, email = $4, is_active = $5 ... WHERE id = $6
      const isPasswordUpdate = sql.includes('password_hash =');
      let name, engineer_id, mobile, email, is_active, id, password_hash;

      if (isPasswordUpdate) {
        [name, engineer_id, mobile, email, is_active, password_hash, id] = params;
      } else {
        [name, engineer_id, mobile, email, is_active, id] = params;
      }

      const user = inMemoryDb.users.find(u => u.id === parseInt(id));
      if (user) {
        user.name = name;
        user.engineer_id = engineer_id;
        user.mobile = mobile;
        user.email = email;
        user.is_active = is_active;
        if (isPasswordUpdate) {
          user.password_hash = password_hash;
        }
      }
      return { rows: [user] };
    }

    // 14. Delete engineer / delete template
    if (sql.includes('DELETE FROM users WHERE id = $1')) {
      const [id] = params;
      inMemoryDb.users = inMemoryDb.users.filter(u => u.id !== parseInt(id));
      return { rows: [] };
    }

    if (sql.includes('DELETE FROM templates WHERE id = $1')) {
      const [id] = params;
      inMemoryDb.templates = inMemoryDb.templates.filter(t => t.id !== parseInt(id));
      return { rows: [] };
    }

    // 15. Templates lookup
    if (sql.includes('SELECT * FROM templates ORDER BY id DESC') || sql.includes('SELECT id, name, description, slides FROM templates WHERE is_active = TRUE')) {
      const activeOnly = sql.includes('is_active = TRUE');
      let rows = inMemoryDb.templates;
      if (activeOnly) {
        rows = rows.filter(t => t.is_active);
      }
      // Sort desc
      const sorted = [...rows].sort((a, b) => b.id - a.id);
      return { rows: sorted };
    }

    // 16. Template creation
    if (sql.includes('INSERT INTO templates')) {
      const [name, description, slides, created_by] = params;
      const newTemplate = {
        id: inMemoryDb.templateIdCounter++,
        name,
        description,
        slides: typeof slides === 'string' ? JSON.parse(slides) : slides, // Parse slide definitions to JS array
        created_by,
        is_active: true,
        created_at: new Date()
      };
      inMemoryDb.templates.push(newTemplate);
      return { rows: [newTemplate] };
    }

    // 17. Template updates
    if (sql.includes('UPDATE templates SET name = $1')) {
      const [name, description, slides, is_active, id] = params;
      const temp = inMemoryDb.templates.find(t => t.id === parseInt(id));
      if (temp) {
        temp.name = name;
        temp.description = description;
        temp.slides = typeof slides === 'string' ? JSON.parse(slides) : slides; // Parse slide definitions to JS array
        temp.is_active = is_active;
      }
      return { rows: [temp] };
    }

    // 18. Check template lookup single
    if (sql.includes('SELECT * FROM templates WHERE id = $1')) {
      const [id] = params;
      const rows = inMemoryDb.templates.filter(t => t.id === parseInt(id));
      return { rows };
    }

    // 19. Inspections retrieval (list view joins)
    if (sql.includes('SELECT i.id, i.template_id, t.name as template_name')) {
      // Filter parameter options
      // Checks params depending on sql bindings
      // Returns joined inspection lists
      const rows = inMemoryDb.inspections.map(ins => {
        const temp = inMemoryDb.templates.find(t => t.id === parseInt(ins.template_id));
        const eng = inMemoryDb.users.find(u => u.id === parseInt(ins.engineer_id));
        const cl = inMemoryDb.users.find(u => u.id === parseInt(ins.client_id));

        return {
          id: ins.id,
          template_id: ins.template_id,
          template_name: temp ? temp.name : 'Unknown Template',
          template_slides: temp ? temp.slides : [],
          engineer_id: ins.engineer_id,
          engineer_name: eng ? eng.name : 'Unknown Engineer',
          engineer_custom_id: eng ? eng.engineer_id : 'N/A',
          client_id: ins.client_id,
          client_name: cl ? cl.name : 'N/A',
          client_mobile: cl ? cl.mobile : 'N/A',
          status: ins.status,
          form_data: ins.form_data,
          created_at: ins.created_at,
          submitted_at: ins.submitted_at
        };
      });

      // Filter logic matches SQL parameters
      let filtered = rows;
      
      // Filter by engineer ID if engineer queries client logs
      if (sql.includes('WHERE i.engineer_id = $1') && params[0]) {
        filtered = filtered.filter(f => f.engineer_id === parseInt(params[0]));
      }
      // Filter by client ID
      if (sql.includes('WHERE i.client_id = $1') && params[0]) {
        filtered = filtered.filter(f => f.client_id === parseInt(params[0]));
      }

      filtered.sort((a, b) => b.id - a.id);
      return { rows: filtered };
    }

    // 20. Inspection detail retrieval single
    if (sql.includes('FROM inspections i') && sql.includes('WHERE i.id = $1')) {
      const id = params[0];
      const matched = inMemoryDb.inspections.find(ins => ins.id === parseInt(id));

      if (!matched) return { rows: [] };

      const temp = inMemoryDb.templates.find(t => t.id === parseInt(matched.template_id));
      const eng = inMemoryDb.users.find(u => u.id === parseInt(matched.engineer_id));
      const cl = inMemoryDb.users.find(u => u.id === parseInt(matched.client_id));

      const detailed = {
        id: matched.id,
        template_id: matched.template_id,
        template_name: temp ? temp.name : 'Unknown Template',
        template_slides: temp ? temp.slides : [],
        engineer_id: matched.engineer_id,
        engineer_name: eng ? eng.name : 'Unknown Engineer',
        engineer_custom_id: eng ? eng.engineer_id : 'N/A',
        client_id: matched.client_id,
        client_name: cl ? cl.name : 'N/A',
        client_mobile: cl ? cl.mobile : 'N/A',
        status: matched.status,
        form_data: matched.form_data,
        created_at: matched.created_at,
        submitted_at: matched.submitted_at
      };

      return { rows: [detailed] };
    }

    // 21. Create Inspection Draft
    if (sql.includes('INSERT INTO inspections (template_id, engineer_id, client_id, status, form_data)')) {
      const [template_id, engineer_id, client_id, status, form_data] = params;
      const newIns = {
        id: inMemoryDb.inspectionIdCounter++,
        template_id,
        engineer_id,
        client_id,
        status,
        form_data: typeof form_data === 'string' ? JSON.parse(form_data) : form_data,
        created_at: new Date(),
        submitted_at: null
      };
      inMemoryDb.inspections.push(newIns);
      return { rows: [newIns] };
    }

    // 22. Save Inspection Draft progress / submit
    if (sql.includes('UPDATE inspections SET')) {
      let form_data, client_id, id, status, submitted_at;
      let matchedIns;

      if (sql.includes('status = $1')) {
        // Submit: UPDATE inspections SET status = $1, form_data = $2, submitted_at = NOW() WHERE id = $3
        const [status, form_data, id] = params;
        matchedIns = inMemoryDb.inspections.find(ins => ins.id === parseInt(id));
        if (matchedIns) {
          matchedIns.status = status;
          matchedIns.form_data = typeof form_data === 'string' ? JSON.parse(form_data) : form_data;
          matchedIns.submitted_at = new Date();
        }
      } else {
        // Save Draft: UPDATE inspections SET form_data = $1, client_id = $2 WHERE id = $3
        [form_data, client_id, id] = params;
        matchedIns = inMemoryDb.inspections.find(ins => ins.id === parseInt(id));
        if (matchedIns) {
          matchedIns.form_data = typeof form_data === 'string' ? JSON.parse(form_data) : form_data;
          matchedIns.client_id = client_id;
        }
      }
      return { rows: [matchedIns] };
    }

    // 23. Upload image
    if (sql.includes('INSERT INTO images (inspection_id, slide_index, type, file_path, gps_lat, gps_lng, address')) {
      const [inspection_id, slide_index, type, file_path, gps_lat, gps_lng, address] = params;
      const img = {
        id: inMemoryDb.imageIdCounter++,
        inspection_id: parseInt(inspection_id),
        slide_index: parseInt(slide_index),
        type,
        file_path,
        gps_lat,
        gps_lng,
        address,
        captured_at: new Date()
      };
      inMemoryDb.images.push(img);
      return { rows: [img] };
    }

    // 24. Fetch images
    if (sql.includes('SELECT id, slide_index, type, file_path, gps_lat, gps_lng, address, captured_at FROM images WHERE inspection_id = $1')) {
      const [inspection_id] = params;
      const rows = inMemoryDb.images.filter(img => img.inspection_id === parseInt(inspection_id));
      return { rows };
    }

    // 25. Fetch slide comments
    if (sql.includes('FROM slide_comments')) {
      const [inspection_id] = params;
      const rows = inMemoryDb.slide_comments.filter(c => c.inspection_id === parseInt(inspection_id));
      
      // Join users
      const joined = rows.map(c => {
        const user = inMemoryDb.users.find(u => u.id === parseInt(c.user_id));
        return {
          id: c.id,
          inspection_id: c.inspection_id,
          slide_index: c.slide_index,
          user_id: c.user_id,
          comment: c.comment,
          parent_id: c.parent_id,
          created_at: c.created_at,
          user_name: user ? user.name : 'Unknown User',
          user_role: user ? user.role : 'engineer'
        };
      });
      joined.sort((a, b) => a.id - b.id);
      return { rows: joined };
    }

    // 26. Insert slide comment
    if (sql.includes('INSERT INTO slide_comments')) {
      const [inspection_id, slide_index, user_id, comment, parent_id] = params;
      const newComment = {
        id: inMemoryDb.slideCommentIdCounter++,
        inspection_id: parseInt(inspection_id),
        slide_index: parseInt(slide_index),
        user_id: parseInt(user_id),
        comment,
        parent_id: parent_id ? parseInt(parent_id) : null,
        created_at: new Date()
      };
      inMemoryDb.slide_comments.push(newComment);
      
      const user = inMemoryDb.users.find(u => u.id === parseInt(user_id));
      const returning = {
        id: newComment.id,
        inspection_id: newComment.inspection_id,
        slide_index: newComment.slide_index,
        user_id: newComment.user_id,
        comment: newComment.comment,
        parent_id: newComment.parent_id,
        created_at: newComment.created_at,
        user_name: user ? user.name : 'Unknown User',
        user_role: user ? user.role : 'engineer'
      };
      return { rows: [returning] };
    }

    console.warn(`[SQL EMULATOR] Warning: Unhandled SQL statement:\n  "${sql}"`);
    return { rows: [] };
  } catch (err) {
    console.error('[SQL EMULATOR ERROR] Failed to mock execute:', err);
    throw err;
  }
};

module.exports = {
  query: async (text, params) => {
    await connectionCheckPromise;
    if (useMock) {
      return emulateQuery(text, params);
    }
    return pool.query(text, params);
  },
  pool
};
