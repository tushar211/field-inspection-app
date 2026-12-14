const bcrypt = require('bcrypt');
const db = require('../config/db');
const path = require('path');
const fs = require('fs');

// --- ENGINEER MANAGEMENT (CRUD) ---

// Get all engineers
exports.getEngineers = async (req, res) => {
  try {
    const result = await db.query(
      'SELECT id, name, email, mobile, engineer_id, role, supervisor_id, is_active, created_at FROM users WHERE role IN ($1, $2) ORDER BY id DESC',
      ['engineer', 'main_engineer']
    );
    return res.json({
      success: true,
      data: result.rows,
      message: 'Engineers list retrieved successfully.',
      error: null
    });
  } catch (error) {
    console.error('Error in getEngineers:', error);
    return res.status(500).json({
      success: false,
      data: null,
      message: 'Failed to retrieve engineers.',
      error: error.message
    });
  }
};

// Create engineer
exports.createEngineer = async (req, res) => {
  const { name, engineer_id, password, mobile, email } = req.body;

  if (!name || !engineer_id || !password || !mobile) {
    return res.status(400).json({
      success: false,
      data: null,
      message: 'Name, Engineer ID, password, and mobile number are required.',
      error: 'Bad Request'
    });
  }

  try {
    // Check if engineer_id or mobile or email already exists
    const duplicateCheck = await db.query(
      'SELECT id, engineer_id, mobile, email FROM users WHERE engineer_id = $1 OR mobile = $2 OR (email IS NOT NULL AND email = $3)',
      [engineer_id, mobile, email ? email.toLowerCase() : null]
    );

    if (duplicateCheck.rows.length > 0) {
      const match = duplicateCheck.rows[0];
      let conflictField = 'field';
      if (match.engineer_id === engineer_id) conflictField = 'Engineer ID';
      else if (match.mobile === mobile) conflictField = 'Mobile number';
      else if (email && match.email === email.toLowerCase()) conflictField = 'Email address';

      return res.status(409).json({
        success: false,
        data: null,
        message: `An engineer with this ${conflictField} already exists.`,
        error: 'Conflict'
      });
    }

    // Hash password with 12 rounds
    const saltRounds = 12;
    const password_hash = await bcrypt.hash(password, saltRounds);

    const role = req.body.role || 'engineer';
    const supervisor_id = req.body.supervisor_id || null;

    const result = await db.query(
      `INSERT INTO users (name, engineer_id, password_hash, mobile, email, role, supervisor_id, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, name, engineer_id, mobile, email, role, supervisor_id, is_active, created_at`,
      [name, engineer_id, password_hash, mobile, email ? email.toLowerCase() : null, role, supervisor_id, true]
    );

    return res.status(201).json({
      success: true,
      data: result.rows[0],
      message: 'Engineer created successfully.',
      error: null
    });
  } catch (error) {
    console.error('Error in createEngineer:', error);
    return res.status(500).json({
      success: false,
      data: null,
      message: 'Failed to create engineer.',
      error: error.message
    });
  }
};

// Update engineer
exports.updateEngineer = async (req, res) => {
  const { id } = req.params;
  const { name, engineer_id, password, mobile, email, is_active } = req.body;

  if (!name || !engineer_id || !mobile) {
    return res.status(400).json({
      success: false,
      data: null,
      message: 'Name, Engineer ID, and mobile number are required.',
      error: 'Bad Request'
    });
  }

  try {
    // Check if engineer exists
    const userCheck = await db.query('SELECT * FROM users WHERE id = $1 AND role IN ($2, $3)', [id, 'engineer', 'main_engineer']);
    if (userCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        data: null,
        message: 'Engineer not found.',
        error: 'Not Found'
      });
    }

    // Check duplicate values for other engineers
    const duplicateCheck = await db.query(
      'SELECT id, engineer_id, mobile, email FROM users WHERE (engineer_id = $1 OR mobile = $2 OR (email IS NOT NULL AND email = $3)) AND id != $4',
      [engineer_id, mobile, email ? email.toLowerCase() : null, id]
    );

    if (duplicateCheck.rows.length > 0) {
      const match = duplicateCheck.rows[0];
      let conflictField = 'field';
      if (match.engineer_id === engineer_id) conflictField = 'Engineer ID';
      else if (match.mobile === mobile) conflictField = 'Mobile number';
      else if (email && match.email === email.toLowerCase()) conflictField = 'Email address';

      return res.status(409).json({
        success: false,
        data: null,
        message: `Another user with this ${conflictField} already exists.`,
        error: 'Conflict'
      });
    }

    const role = req.body.role || 'engineer';
    const supervisor_id = req.body.supervisor_id || null;

    let query = `
      UPDATE users 
      SET name = $1, engineer_id = $2, mobile = $3, email = $4, role = $5, supervisor_id = $6, is_active = $7
    `;
    const params = [name, engineer_id, mobile, email ? email.toLowerCase() : null, role, supervisor_id, is_active === undefined ? true : is_active];

    if (password && password.trim() !== '') {
      const password_hash = await bcrypt.hash(password, 12);
      query += `, password_hash = $8 WHERE id = $9`;
      params.push(password_hash, id);
    } else {
      query += ` WHERE id = $8`;
      params.push(id);
    }

    query += ` RETURNING id, name, engineer_id, mobile, email, role, supervisor_id, is_active, created_at`;
    const result = await db.query(query, params);

    return res.json({
      success: true,
      data: result.rows[0],
      message: 'Engineer updated successfully.',
      error: null
    });
  } catch (error) {
    console.error('Error in updateEngineer:', error);
    return res.status(500).json({
      success: false,
      data: null,
      message: 'Failed to update engineer.',
      error: error.message
    });
  }
};

// Delete engineer
exports.deleteEngineer = async (req, res) => {
  const { id } = req.params;

  try {
    const userCheck = await db.query('SELECT * FROM users WHERE id = $1 AND role IN ($2, $3)', [id, 'engineer', 'main_engineer']);
    if (userCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        data: null,
        message: 'Engineer not found.',
        error: 'Not Found'
      });
    }

    // Hard delete or Soft delete? Let's do a hard delete of user. Since cascade deletes will drop inspections,
    // let's do a safe delete or set reference to null. The schema says: REFERENCES users(id) ON DELETE SET NULL.
    // So it's safe to hard delete the engineer.
    await db.query('DELETE FROM users WHERE id = $1', [id]);

    return res.json({
      success: true,
      data: null,
      message: 'Engineer deleted successfully.',
      error: null
    });
  } catch (error) {
    console.error('Error in deleteEngineer:', error);
    return res.status(500).json({
      success: false,
      data: null,
      message: 'Failed to delete engineer. Make sure they are not linked to critical tables.',
      error: error.message
    });
  }
};


// --- TEMPLATE MANAGEMENT ---

// Get all templates
exports.getTemplates = async (req, res) => {
  try {
    const result = await db.query('SELECT * FROM templates ORDER BY id DESC');
    return res.json({
      success: true,
      data: result.rows,
      message: 'Templates list retrieved successfully.',
      error: null
    });
  } catch (error) {
    console.error('Error in getTemplates:', error);
    return res.status(500).json({
      success: false,
      data: null,
      message: 'Failed to retrieve templates.',
      error: error.message
    });
  }
};

// Create template
exports.createTemplate = async (req, res) => {
  const { name, description, slides } = req.body;

  if (!name || !slides) {
    return res.status(400).json({
      success: false,
      data: null,
      message: 'Template name and slide definitions are required.',
      error: 'Bad Request'
    });
  }

  try {
    const creatorId = req.user.id;
    const result = await db.query(
      'INSERT INTO templates (name, description, slides, created_by) VALUES ($1, $2, $3, $4) RETURNING *',
      [name, description || '', JSON.stringify(slides), creatorId]
    );

    return res.status(201).json({
      success: true,
      data: result.rows[0],
      message: 'Template created successfully.',
      error: null
    });
  } catch (error) {
    console.error('Error in createTemplate:', error);
    return res.status(500).json({
      success: false,
      data: null,
      message: 'Failed to create template.',
      error: error.message
    });
  }
};

// Update template
exports.updateTemplate = async (req, res) => {
  const { id } = req.params;
  const { name, description, slides, is_active } = req.body;

  if (!name || !slides) {
    return res.status(400).json({
      success: false,
      data: null,
      message: 'Template name and slide definitions are required.',
      error: 'Bad Request'
    });
  }

  try {
    const templateCheck = await db.query('SELECT * FROM templates WHERE id = $1', [id]);
    if (templateCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        data: null,
        message: 'Template not found.',
        error: 'Not Found'
      });
    }

    const result = await db.query(
      `UPDATE templates 
       SET name = $1, description = $2, slides = $3, is_active = $4 
       WHERE id = $5 
       RETURNING *`,
      [name, description || '', JSON.stringify(slides), is_active === undefined ? true : is_active, id]
    );

    return res.json({
      success: true,
      data: result.rows[0],
      message: 'Template updated successfully.',
      error: null
    });
  } catch (error) {
    console.error('Error in updateTemplate:', error);
    return res.status(500).json({
      success: false,
      data: null,
      message: 'Failed to update template.',
      error: error.message
    });
  }
};

// Delete template
exports.deleteTemplate = async (req, res) => {
  const { id } = req.params;

  try {
    const templateCheck = await db.query('SELECT * FROM templates WHERE id = $1', [id]);
    if (templateCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        data: null,
        message: 'Template not found.',
        error: 'Not Found'
      });
    }

    await db.query('DELETE FROM templates WHERE id = $1', [id]);

    return res.json({
      success: true,
      data: null,
      message: 'Template deleted successfully.',
      error: null
    });
  } catch (error) {
    console.error('Error in deleteTemplate:', error);
    return res.status(500).json({
      success: false,
      data: null,
      message: 'Failed to delete template. It may be linked to submitted inspections.',
      error: error.message
    });
  }
};


// --- INSPECTIONS VIEW ---

// Get all inspections (with filters)
exports.getInspections = async (req, res) => {
  const { engineer_id, status, start_date, end_date } = req.query;

  try {
    let query = `
      SELECT 
        i.id, 
        i.template_id, 
        t.name as template_name,
        i.engineer_id,
        eng.name as engineer_name,
        eng.engineer_id as engineer_custom_id,
        i.client_id,
        cl.name as client_name,
        cl.mobile as client_mobile,
        i.status,
        i.created_at,
        i.submitted_at
      FROM inspections i
      LEFT JOIN templates t ON i.template_id = t.id
      LEFT JOIN users eng ON i.engineer_id = eng.id
      LEFT JOIN users cl ON i.client_id = cl.id
      WHERE 1=1
    `;
    const params = [];
    let paramIndex = 1;

    if (engineer_id) {
      query += ` AND i.engineer_id = $${paramIndex}`;
      params.push(engineer_id);
      paramIndex++;
    }

    if (status) {
      query += ` AND i.status = $${paramIndex}`;
      params.push(status);
      paramIndex++;
    }

    if (start_date) {
      query += ` AND i.created_at >= $${paramIndex}`;
      params.push(start_date);
      paramIndex++;
    }

    if (end_date) {
      query += ` AND i.created_at <= $${paramIndex}`;
      params.push(end_date);
      paramIndex++;
    }

    query += ` ORDER BY i.id DESC`;

    const result = await db.query(query, params);

    return res.json({
      success: true,
      data: result.rows,
      message: 'Inspections list retrieved successfully.',
      error: null
    });
  } catch (error) {
    console.error('Error in getInspections:', error);
    return res.status(500).json({
      success: false,
      data: null,
      message: 'Failed to retrieve inspections.',
      error: error.message
    });
  }
};

// Get inspection by ID (including slide responses and uploaded images)
exports.getInspectionById = async (req, res) => {
  const { id } = req.params;

  try {
    const inspectionResult = await db.query(
      `SELECT 
        i.id, 
        i.template_id, 
        t.name as template_name,
        t.slides as template_slides,
        i.engineer_id,
        eng.name as engineer_name,
        eng.engineer_id as engineer_custom_id,
        i.client_id,
        cl.name as client_name,
        cl.mobile as client_mobile,
        i.status,
        i.form_data,
        i.created_at,
        i.submitted_at
      FROM inspections i
      LEFT JOIN templates t ON i.template_id = t.id
      LEFT JOIN users eng ON i.engineer_id = eng.id
      LEFT JOIN users cl ON i.client_id = cl.id
      WHERE i.id = $1`,
      [id]
    );

    if (inspectionResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        data: null,
        message: 'Inspection report not found.',
        error: 'Not Found'
      });
    }

    const inspection = inspectionResult.rows[0];

    // Fetch associated images
    const imagesResult = await db.query(
      'SELECT id, slide_index, type, file_path, gps_lat, gps_lng, address, captured_at FROM images WHERE inspection_id = $1 ORDER BY id ASC',
      [id]
    );

    inspection.images = imagesResult.rows;

    return res.json({
      success: true,
      data: inspection,
      message: 'Inspection details retrieved successfully.',
      error: null
    });
  } catch (error) {
    console.error('Error in getInspectionById:', error);
    return res.status(500).json({
      success: false,
      data: null,
      message: 'Failed to retrieve inspection details.',
      error: error.message
    });
  }
};

// Serving inspection PDF
exports.downloadInspectionPdf = async (req, res) => {
  const { id } = req.params;

  try {
    const inspectionCheck = await db.query('SELECT status FROM inspections WHERE id = $1', [id]);
    if (inspectionCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        data: null,
        message: 'Inspection report not found.',
        error: 'Not Found'
      });
    }

    const inspection = inspectionCheck.rows[0];
    if (inspection.status !== 'submitted') {
      return res.status(400).json({
        success: false,
        data: null,
        message: 'Inspection PDF is only available for submitted inspections.',
        error: 'Bad Request'
      });
    }

    // PDF filename format: report-{id}.pdf
    const pdfFilename = `report-${id}.pdf`;
    const pdfDir = path.join(__dirname, '..', 'pdfs');
    const pdfPath = path.join(pdfDir, pdfFilename);

    if (!fs.existsSync(pdfPath)) {
      // If PDF file is missing, trigger regeneration
      const pdfGenerator = require('../utils/pdfGenerator');
      try {
        await pdfGenerator.generatePdf(id);
      } catch (genError) {
        console.error('Failed to regenerate PDF on access:', genError);
        return res.status(500).json({
          success: false,
          data: null,
          message: 'PDF report file does not exist and regeneration failed.',
          error: genError.message
        });
      }
    }

    // Set download headers and stream the file
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=FIM_Report_${id}.pdf`);
    return res.sendFile(pdfPath);
  } catch (error) {
    console.error('Error in downloadInspectionPdf:', error);
    return res.status(500).json({
      success: false,
      data: null,
      message: 'Failed to process PDF download.',
      error: error.message
    });
  }
};

// Serving inspection PPTX
exports.downloadInspectionPptx = async (req, res) => {
  const { id } = req.params;

  try {
    const inspectionCheck = await db.query('SELECT status FROM inspections WHERE id = $1', [id]);
    if (inspectionCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        data: null,
        message: 'Site report not found.',
        error: 'Not Found'
      });
    }

    const pptxGenerator = require('../utils/pptxGenerator');
    const buffer = await pptxGenerator.generatePptx(id);

    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'Content-Disposition': `attachment; filename=site-${id}.pptx`
    });
    return res.send(buffer);
  } catch (error) {
    console.error('Error in downloadInspectionPptx:', error);
    return res.status(500).json({
      success: false,
      data: null,
      message: 'Failed to generate PowerPoint slide.',
      error: error.message
    });
  }
};
