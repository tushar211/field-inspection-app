const express = require('express');
const router = express.Router();
const engineerController = require('../controllers/engineerController');
const { authenticate, authorize } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');

// Lock down all routes to Engineers
router.use(authenticate);
router.use(authorize(['engineer', 'main_engineer']));

// Template lookup
router.get('/templates', engineerController.getActiveTemplates);

// Inspection workflow
router.get('/inspections', engineerController.getEngineerInspections);
router.get('/inspections/:id', engineerController.getEngineerInspectionById);
router.post('/inspections', engineerController.createInspectionDraft);
router.put('/inspections/:id', engineerController.updateInspectionDraft);
router.post('/inspections/:id/submit', engineerController.submitInspection);
router.get('/inspections/:id/pdf', engineerController.downloadInspectionPdf);
router.get('/inspections/:id/pptx', engineerController.downloadInspectionPptx);

// Image uploading - parses a single file with form name 'image'
router.post('/inspections/:id/images', upload.single('image'), engineerController.uploadInspectionImage);

module.exports = router;
