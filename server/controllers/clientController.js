const db = require('../config/db');
const path = require('path');
const fs = require('fs');

// Fetch inspections assigned to client
exports.getClientInspections = async (req, res) => {
  try {
    const clientId = req.user.id;

    // Retrieve only inspections belonging to this client
    const result = await db.query(
      `SELECT 
        i.id, 
        i.template_id, 
        t.name as template_name,
        i.engineer_id,
        eng.name as engineer_name,
        eng.engineer_id as engineer_custom_id,
        i.status,
        i.created_at,
        i.submitted_at
      FROM inspections i
      LEFT JOIN templates t ON i.template_id = t.id
      LEFT JOIN users eng ON i.engineer_id = eng.id
      WHERE i.client_id = $1 AND i.status = 'submitted'
      ORDER BY i.submitted_at DESC`,
      [clientId]
    );

    return res.json({
      success: true,
      data: result.rows,
      message: 'Your inspection reports retrieved successfully.',
      error: null
    });
  } catch (error) {
    console.error('Error in getClientInspections:', error);
    return res.status(500).json({
      success: false,
      data: null,
      message: 'Failed to retrieve inspections.',
      error: error.message
    });
  }
};

// Fetch inspection details by ID for Client
exports.getClientInspectionById = async (req, res) => {
  const { id } = req.params;
  const clientId = req.user.id;

  try {
    const result = await db.query(
      `SELECT 
        i.id, 
        i.template_id, 
        t.name as template_name,
        t.slides as template_slides,
        i.engineer_id,
        eng.name as engineer_name,
        eng.engineer_id as engineer_custom_id,
        i.status,
        i.form_data,
        i.created_at,
        i.submitted_at
      FROM inspections i
      LEFT JOIN templates t ON i.template_id = t.id
      LEFT JOIN users eng ON i.engineer_id = eng.id
      WHERE i.id = $1 AND i.client_id = $2`,
      [id, clientId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        data: null,
        message: 'Inspection report not found or access denied.',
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
    console.error('Error in getClientInspectionById:', error);
    return res.status(500).json({
      success: false,
      data: null,
      message: 'Failed to retrieve inspection details.',
      error: error.message
    });
  }
};

// Download Client inspection PDF
exports.downloadClientInspectionPdf = async (req, res) => {
  const { id } = req.params;
  const clientId = req.user.id;

  try {
    // Authenticate client access
    const checkResult = await db.query(
      'SELECT status, client_id FROM inspections WHERE id = $1',
      [id]
    );

    if (checkResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        data: null,
        message: 'Inspection report not found.',
        error: 'Not Found'
      });
    }

    const inspection = checkResult.rows[0];

    if (inspection.client_id !== clientId) {
      return res.status(403).json({
        success: false,
        data: null,
        message: 'Access denied. You do not have permission to download this report.',
        error: 'Forbidden'
      });
    }

    if (inspection.status !== 'submitted') {
      return res.status(400).json({
        success: false,
        data: null,
        message: 'Inspection report is not submitted yet.',
        error: 'Bad Request'
      });
    }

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

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=FIM_Report_${id}.pdf`);
    return res.sendFile(pdfPath);
  } catch (error) {
    console.error('Error in downloadClientInspectionPdf:', error);
    return res.status(500).json({
      success: false,
      data: null,
      message: 'Failed to download PDF.',
      error: error.message
    });
  }
};
