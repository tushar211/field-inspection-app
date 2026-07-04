const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { authenticate, authorize } = require('../middleware/authMiddleware');

// Lock down all routes to Super Admin
router.use(authenticate);
router.use(authorize(['admin']));

// Engineer management CRUD
router.get('/engineers', adminController.getEngineers);
router.post('/engineers', adminController.createEngineer);
router.put('/engineers/:id', adminController.updateEngineer);
router.delete('/engineers/:id', adminController.deleteEngineer);

// Template management CRUD
router.get('/templates', adminController.getTemplates);
router.post('/templates', adminController.createTemplate);
router.put('/templates/:id', adminController.updateTemplate);
router.delete('/templates/:id', adminController.deleteTemplate);

// Inspection views
router.get('/inspections', adminController.getInspections);
router.get('/inspections/:id', adminController.getInspectionById);
router.get('/inspections/:id/pdf', adminController.downloadInspectionPdf);
router.get('/inspections/:id/pptx', adminController.downloadInspectionPptx);

module.exports = router;
