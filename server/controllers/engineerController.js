const db = require('../config/db');
const path = require('path');
const fs = require('fs');

// Fetch address from Google Maps Geocoding API (with free OpenStreetMap Nominatim fallback)
const getAddressFromCoordinates = async (lat, lng) => {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  
  if (apiKey && apiKey.trim() !== '') {
    try {
      const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${apiKey}`;
      const response = await fetch(url);
      const data = await response.json();
      
      if (data.status === 'OK' && data.results && data.results.length > 0) {
        return data.results[0].formatted_address;
      }
      console.warn(`[GOOGLE GEOCODE WARNING] Google returned status: ${data.status}`);
    } catch (error) {
      console.error('[GOOGLE GEOCODE ERROR] Failed to fetch from Google, falling back to OSM:', error);
    }
  }

  // Fallback: OpenStreetMap Nominatim API (Free, no key required)
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`;
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'FieldInspectionManagementSystem/1.0'
      }
    });
    const data = await response.json();
    if (data && data.display_name) {
      return data.display_name;
    }
    return `OSM Geocoded: ${lat}, ${lng}`;
  } catch (error) {
    console.error('[OSM GEOCODE ERROR] Failed to reverse geocode coordinate:', error);
    return `Coordinates: ${lat}, ${lng}`;
  }
};

// Get templates active
exports.getActiveTemplates = async (req, res) => {
  try {
    const result = await db.query('SELECT id, name, description, slides FROM templates WHERE is_active = TRUE ORDER BY id DESC');
    return res.json({
      success: true,
      data: result.rows,
      message: 'Active templates retrieved successfully.',
      error: null
    });
  } catch (error) {
    console.error('Error in getActiveTemplates:', error);
    return res.status(500).json({
      success: false,
      data: null,
      message: 'Failed to fetch templates.',
      error: error.message
    });
  }
};

// Create new inspection draft
exports.createInspectionDraft = async (req, res) => {
  const { template_id, client_mobile, client_name } = req.body;

  if (!template_id || !client_mobile) {
    return res.status(400).json({
      success: false,
      data: null,
      message: 'Template ID and client mobile number are required.',
      error: 'Bad Request'
    });
  }

  try {
    const engineerId = req.user.id;

    // Find or create client
    let clientResult = await db.query('SELECT id FROM users WHERE mobile = $1 AND role = $2', [client_mobile, 'client']);
    let clientId;

    if (clientResult.rows.length === 0) {
      const name = client_name || `Client (${client_mobile})`;
      const insertClient = await db.query(
        'INSERT INTO users (name, mobile, role, is_active) VALUES ($1, $2, $3, $4) RETURNING id',
        [name, client_mobile, 'client', true]
      );
      clientId = insertClient.rows[0].id;
    } else {
      clientId = clientResult.rows[0].id;
    }

    const result = await db.query(
      `INSERT INTO inspections (template_id, engineer_id, client_id, status, form_data) 
       VALUES ($1, $2, $3, $4, $5) 
       RETURNING *`,
      [template_id, engineerId, clientId, 'draft', '{}']
    );

    return res.status(201).json({
      success: true,
      data: result.rows[0],
      message: 'Inspection draft created successfully.',
      error: null
    });
  } catch (error) {
    console.error('Error in createInspectionDraft:', error);
    return res.status(500).json({
      success: false,
      data: null,
      message: 'Failed to create draft.',
      error: error.message
    });
  }
};

// Update inspection draft (Save Progress)
exports.updateInspectionDraft = async (req, res) => {
  const { id } = req.params;
  const { form_data, client_mobile, client_name } = req.body;

  try {
    const engineerId = req.user.id;

    // Check inspection exists and belongs to this engineer
    const inspectionCheck = await db.query('SELECT * FROM inspections WHERE id = $1', [id]);
    if (inspectionCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        data: null,
        message: 'Inspection not found.',
        error: 'Not Found'
      });
    }

    const inspection = inspectionCheck.rows[0];
    if (inspection.engineer_id !== engineerId) {
      return res.status(403).json({
        success: false,
        data: null,
        message: 'Access denied. You cannot modify another engineer\'s inspection.',
        error: 'Forbidden'
      });
    }

    if (inspection.status !== 'draft') {
      return res.status(400).json({
        success: false,
        data: null,
        message: 'Cannot update a completed inspection.',
        error: 'Bad Request'
      });
    }

    // Optional: update client link if client mobile is changed
    let clientId = inspection.client_id;
    if (client_mobile) {
      let clientResult = await db.query('SELECT id FROM users WHERE mobile = $1 AND role = $2', [client_mobile, 'client']);
      if (clientResult.rows.length === 0) {
        const name = client_name || `Client (${client_mobile})`;
        const insertClient = await db.query(
          'INSERT INTO users (name, mobile, role, is_active) VALUES ($1, $2, $3, $4) RETURNING id',
          [name, client_mobile, 'client', true]
        );
        clientId = insertClient.rows[0].id;
      } else {
        clientId = clientResult.rows[0].id;
      }
    }

    const updatedFormData = form_data ? JSON.stringify(form_data) : inspection.form_data;

    const result = await db.query(
      `UPDATE inspections 
       SET form_data = $1, client_id = $2 
       WHERE id = $3 
       RETURNING *`,
      [updatedFormData, clientId, id]
    );

    return res.json({
      success: true,
      data: result.rows[0],
      message: 'Draft saved successfully.',
      error: null
    });
  } catch (error) {
    console.error('Error in updateInspectionDraft:', error);
    return res.status(500).json({
      success: false,
      data: null,
      message: 'Failed to save draft details.',
      error: error.message
    });
  }
};

// Upload image and geocode location
exports.uploadInspectionImage = async (req, res) => {
  const { id } = req.params;
  const { slide_index, type, gps_lat, gps_lng } = req.body;

  if (!req.file) {
    return res.status(400).json({
      success: false,
      data: null,
      message: 'No image file uploaded.',
      error: 'Bad Request'
    });
  }

  if (slide_index === undefined || !type) {
    // Delete file since upload is invalid
    fs.unlinkSync(req.file.path);
    return res.status(400).json({
      success: false,
      data: null,
      message: 'Slide index and image type (before/after/regular) are required.',
      error: 'Bad Request'
    });
  }

  try {
    const engineerId = req.user.id;

    // Check inspection exists and belongs to this engineer
    const inspectionCheck = await db.query('SELECT * FROM inspections WHERE id = $1', [id]);
    if (inspectionCheck.rows.length === 0) {
      fs.unlinkSync(req.file.path);
      return res.status(404).json({
        success: false,
        data: null,
        message: 'Inspection not found.',
        error: 'Not Found'
      });
    }

    const inspection = inspectionCheck.rows[0];
    if (inspection.engineer_id !== engineerId) {
      fs.unlinkSync(req.file.path);
      return res.status(403).json({
        success: false,
        data: null,
        message: 'Access denied.',
        error: 'Forbidden'
      });
    }

    // Geocode GPS coordinates if present
    let address = null;
    let lat = null;
    let lng = null;

    if (gps_lat && gps_lng) {
      lat = parseFloat(gps_lat);
      lng = parseFloat(gps_lng);
      address = await getAddressFromCoordinates(lat, lng);
    }

    // Generate path to store in DB (relative to client serving)
    // Multer saves to /server/uploads/file.jpg. We return /uploads/file.jpg
    const relativeFilePath = `/uploads/${path.basename(req.file.path)}`;

    // Insert image metadata
    const result = await db.query(
      `INSERT INTO images (inspection_id, slide_index, type, file_path, gps_lat, gps_lng, address, captured_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
       RETURNING *`,
      [id, parseInt(slide_index), type, relativeFilePath, lat, lng, address]
    );

    return res.status(201).json({
      success: true,
      data: result.rows[0],
      message: 'Image uploaded and geocoded successfully.',
      error: null
    });
  } catch (error) {
    console.error('Error in uploadInspectionImage:', error);
    // Cleanup physical file on DB failure
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    return res.status(500).json({
      success: false,
      data: null,
      message: 'Failed to upload image.',
      error: error.message
    });
  }
};

// Submit final inspection
exports.submitInspection = async (req, res) => {
  const { id } = req.params;
  const { form_data } = req.body;

  try {
    const engineerId = req.user.id;

    // Check inspection
    const inspectionCheck = await db.query('SELECT * FROM inspections WHERE id = $1', [id]);
    if (inspectionCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        data: null,
        message: 'Inspection not found.',
        error: 'Not Found'
      });
    }

    const inspection = inspectionCheck.rows[0];
    if (inspection.engineer_id !== engineerId) {
      return res.status(403).json({
        success: false,
        data: null,
        message: 'Access denied.',
        error: 'Forbidden'
      });
    }

    if (inspection.status === 'submitted') {
      return res.status(400).json({
        success: false,
        data: null,
        message: 'Inspection is already submitted.',
        error: 'Bad Request'
      });
    }

    const finalFormData = form_data ? JSON.stringify(form_data) : inspection.form_data;

    // Update status to submitted
    await db.query(
      `UPDATE inspections 
       SET status = $1, form_data = $2, submitted_at = NOW() 
       WHERE id = $3`,
      ['submitted', finalFormData, id]
    );

    // Trigger PDF Generation
    const pdfGenerator = require('../utils/pdfGenerator');
    try {
      await pdfGenerator.generatePdf(id);
      console.log(`[PDF SUCCESS] Report for inspection #${id} generated successfully.`);
    } catch (pdfError) {
      console.error('[PDF ERROR] Failed to auto-generate PDF report on submission:', pdfError);
      // We do not roll back the transaction/status since the inspection is technically submitted.
      // The admin can click 'Download PDF' and trigger regeneration dynamically if needed.
    }

    return res.json({
      success: true,
      data: { id, status: 'submitted' },
      message: 'Inspection submitted successfully and PDF report queued/generated.',
      error: null
    });
  } catch (error) {
    console.error('Error in submitInspection:', error);
    return res.status(500).json({
      success: false,
      data: null,
      message: 'Failed to submit inspection.',
      error: error.message
    });
  }
};

// Get inspections assigned to/created by the logged-in engineer
exports.getEngineerInspections = async (req, res) => {
  try {
    const engineerId = req.user.id;
    const result = await db.query(
      `SELECT 
        i.id, 
        i.template_id, 
        t.name as template_name,
        i.client_id,
        cl.name as client_name,
        cl.mobile as client_mobile,
        i.status,
        i.created_at,
        i.submitted_at
      FROM inspections i
      LEFT JOIN templates t ON i.template_id = t.id
      LEFT JOIN users cl ON i.client_id = cl.id
      WHERE i.engineer_id = $1
      ORDER BY i.id DESC`,
      [engineerId]
    );

    return res.json({
      success: true,
      data: result.rows,
      message: 'Your inspections list retrieved successfully.',
      error: null
    });
  } catch (error) {
    console.error('Error in getEngineerInspections:', error);
    return res.status(500).json({
      success: false,
      data: null,
      message: 'Failed to retrieve inspections.',
      error: error.message
    });
  }
};

// Get details of a single inspection belonging to the logged-in engineer
exports.getEngineerInspectionById = async (req, res) => {
  const { id } = req.params;
  const engineerId = req.user.id;

  try {
    const result = await db.query(
      `SELECT 
        i.id, 
        i.template_id, 
        t.name as template_name,
        t.slides as template_slides,
        i.client_id,
        cl.name as client_name,
        cl.mobile as client_mobile,
        i.status,
        i.form_data,
        i.created_at,
        i.submitted_at
      FROM inspections i
      LEFT JOIN templates t ON i.template_id = t.id
      LEFT JOIN users cl ON i.client_id = cl.id
      WHERE i.id = $1 AND i.engineer_id = $2`,
      [id, engineerId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        data: null,
        message: 'Inspection draft not found or access denied.',
        error: 'Not Found'
      });
    }

    const inspection = result.rows[0];

    // Fetch images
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
    console.error('Error in getEngineerInspectionById:', error);
    return res.status(500).json({
      success: false,
      data: null,
      message: 'Failed to retrieve inspection details.',
      error: error.message
    });
  }
};
