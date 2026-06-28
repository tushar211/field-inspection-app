const express = require('express');
const router = express.Router();
const clientController = require('../controllers/clientController');
const { authenticate, authorize } = require('../middleware/authMiddleware');

// Lock down all routes to Clients
router.use(authenticate);
router.use(authorize(['client']));

// Client inspection lookup & PDF download
router.get('/inspections', clientController.getClientInspections);
router.get('/inspections/:id', clientController.getClientInspectionById);
router.get('/inspections/:id/pdf', clientController.downloadClientInspectionPdf);

module.exports = router;
