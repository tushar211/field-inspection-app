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

// Get templates active (Legacy, returns empty list now)
exports.getActiveTemplates = async (req, res) => {
  return res.json({
    success: true,
    data: [],
    message: 'Checklist templates are deprecated.',
    error: null
  });
};

// Create new site report draft
exports.createInspectionDraft = async (req, res) => {
  const { siteName } = req.body;

  if (!siteName) {
    return res.status(400).json({
      success: false,
      data: null,
      message: 'Site name is required.',
      error: 'Bad Request'
    });
  }

  try {
    const engineerId = req.user.id;

    // Create inspection row using NULL for template_id and client_id
    // form_data stores the siteName and an empty slides list
    const result = await db.query(
      `INSERT INTO inspections (template_id, engineer_id, client_id, status, form_data) 
       VALUES (NULL, $1, NULL, $2, $3) 
       RETURNING *`,
      [engineerId, 'draft', JSON.stringify({ siteName, slides: [] })]
    );

    return res.status(201).json({
      success: true,
      data: result.rows[0],
      message: 'Site draft created successfully.',
      error: null
    });
  } catch (error) {
    console.error('Error in createInspectionDraft:', error);
    return res.status(500).json({
      success: false,
      data: null,
      message: 'Failed to create site draft.',
      error: error.message
    });
  }
};

// Update site report draft (Save Slides / Reorder / Title edits)
exports.updateInspectionDraft = async (req, res) => {
  const { id } = req.params;
  const { form_data } = req.body; // Expects { siteName, slides: [...] }

  if (!form_data || !form_data.siteName) {
    return res.status(400).json({
      success: false,
      data: null,
      message: 'Form data containing siteName and slides array is required.',
      error: 'Bad Request'
    });
  }

  try {
    const engineerId = req.user.id;

    // Check inspection exists and belongs to this engineer
    const inspectionCheck = await db.query('SELECT * FROM inspections WHERE id = $1', [id]);
    if (inspectionCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        data: null,
        message: 'Site not found.',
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

    if (inspection.status !== 'draft') {
      return res.status(400).json({
        success: false,
        data: null,
        message: 'Cannot update a submitted site report.',
        error: 'Bad Request'
      });
    }

    const result = await db.query(
      `UPDATE inspections 
       SET form_data = $1 
       WHERE id = $2 
       RETURNING *`,
      [JSON.stringify(form_data), id]
    );

    return res.json({
      success: true,
      data: result.rows[0],
      message: 'Site slides saved successfully.',
      error: null
    });
  } catch (error) {
    console.error('Error in updateInspectionDraft:', error);
    return res.status(500).json({
      success: false,
      data: null,
      message: 'Failed to save site slides.',
      error: error.message
    });
  }
};

// Upload image and return file path
exports.uploadInspectionImage = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({
      success: false,
      data: null,
      message: 'No image file uploaded.',
      error: 'Bad Request'
    });
  }

  try {
    const relativeFilePath = `/uploads/${path.basename(req.file.path)}`;
    return res.status(201).json({
      success: true,
      data: { filePath: relativeFilePath },
      message: 'Image uploaded successfully.',
      error: null
    });
  } catch (error) {
    console.error('Error in uploadInspectionImage:', error);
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

// Submit final site report
exports.submitInspection = async (req, res) => {
  const { id } = req.params;
  const { form_data } = req.body;

  try {
    const engineerId = req.user.id;

    // Check inspection exists and belongs to this engineer
    const inspectionCheck = await db.query('SELECT * FROM inspections WHERE id = $1', [id]);
    if (inspectionCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        data: null,
        message: 'Site not found.',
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
        message: 'Site report has already been submitted.',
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
      console.log(`[PDF SUCCESS] Report for site #${id} generated successfully.`);
    } catch (pdfError) {
      console.error('[PDF ERROR] Failed to auto-generate PDF report on submission:', pdfError);
    }

    return res.json({
      success: true,
      data: { id, status: 'submitted' },
      message: 'Site report submitted successfully and PDF report generated.',
      error: null
    });
  } catch (error) {
    console.error('Error in submitInspection:', error);
    return res.status(500).json({
      success: false,
      data: null,
      message: 'Failed to submit site report.',
      error: error.message
    });
  }
};

// Get site reports created by the logged-in engineer
exports.getEngineerInspections = async (req, res) => {
  try {
    const engineerId = req.user.id;
    const role = req.user.role;
    let result;

    if (role === 'main_engineer') {
      result = await db.query(
        `SELECT 
          i.id, 
          i.status,
          i.form_data,
          i.created_at,
          i.submitted_at,
          u.name as engineer_name
        FROM inspections i
        JOIN users u ON i.engineer_id = u.id
        WHERE u.supervisor_id = $1 OR i.engineer_id = $1
        ORDER BY i.id DESC`,
        [engineerId]
      );
    } else {
      result = await db.query(
        `SELECT 
          i.id, 
          i.status,
          i.form_data,
          i.created_at,
          i.submitted_at
        FROM inspections i
        WHERE i.engineer_id = $1
        ORDER BY i.id DESC`,
        [engineerId]
      );
    }

    return res.json({
      success: true,
      data: result.rows,
      message: 'Sites list retrieved successfully.',
      error: null
    });
  } catch (error) {
    console.error('Error in getEngineerInspections:', error);
    return res.status(500).json({
      success: false,
      data: null,
      message: 'Failed to retrieve sites list.',
      error: error.message
    });
  }
};

// Get details of a single site report belonging to the logged-in engineer
exports.getEngineerInspectionById = async (req, res) => {
  const { id } = req.params;
  const engineerId = req.user.id;

  try {
    let result;
    if (req.user.role === 'main_engineer') {
      result = await db.query(
        `SELECT 
          i.id, 
          i.status,
          i.form_data,
          i.created_at,
          i.submitted_at,
          i.engineer_id
        FROM inspections i
        JOIN users u ON i.engineer_id = u.id
        WHERE i.id = $1 AND (i.engineer_id = $2 OR u.supervisor_id = $2)`,
        [id, engineerId]
      );
    } else {
      result = await db.query(
        `SELECT 
          i.id, 
          i.status,
          i.form_data,
          i.created_at,
          i.submitted_at,
          i.engineer_id
        FROM inspections i
        WHERE i.id = $1 AND i.engineer_id = $2`,
        [id, engineerId]
      );
    }

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        data: null,
        message: 'Site report not found or access denied.',
        error: 'Not Found'
      });
    }

    const inspection = result.rows[0];

    // Return the report details. Images are embedded directly inside the form_data slides.
    return res.json({
      success: true,
      data: inspection,
      message: 'Site details retrieved successfully.',
      error: null
    });
  } catch (error) {
    console.error('Error in getEngineerInspectionById:', error);
    return res.status(500).json({
      success: false,
      data: null,
      message: 'Failed to retrieve site details.',
      error: error.message
    });
  }
};

// Serving inspection PPTX
exports.downloadInspectionPptx = async (req, res) => {
  const { id } = req.params;
  const engineerId = req.user.id;

  try {
    let query = 'SELECT status FROM inspections WHERE id = $1 AND engineer_id = $2';
    let params = [id, engineerId];
    if (req.user.role === 'main_engineer') {
      query = `
        SELECT i.status FROM inspections i
        JOIN users u ON i.engineer_id = u.id
        WHERE i.id = $1 AND (i.engineer_id = $2 OR u.supervisor_id = $2)
      `;
    }
    const inspectionCheck = await db.query(query, params);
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

// Serving inspection PDF (for engineers to download directly)
exports.downloadInspectionPdf = async (req, res) => {
  const { id } = req.params;
  const engineerId = req.user.id;

  try {
    let query = 'SELECT status FROM inspections WHERE id = $1 AND engineer_id = $2';
    let params = [id, engineerId];
    if (req.user.role === 'main_engineer') {
      query = `
        SELECT i.status FROM inspections i
        JOIN users u ON i.engineer_id = u.id
        WHERE i.id = $1 AND (i.engineer_id = $2 OR u.supervisor_id = $2)
      `;
    }
    const inspectionCheck = await db.query(query, params);
    if (inspectionCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        data: null,
        message: 'Site report not found.',
        error: 'Not Found'
      });
    }

    const pdfGenerator = require('../utils/pdfGenerator');
    const pdfPath = await pdfGenerator.generatePdf(id);

    return res.download(pdfPath, `site-${id}.pdf`);
  } catch (error) {
    console.error('Error in downloadInspectionPdf:', error);
    return res.status(500).json({
      success: false,
      data: null,
      message: 'Failed to generate PDF report.',
      error: error.message
    });
  }
};
