const express = require('express');
const router = express.Router();
const commentController = require('../controllers/commentController');
const { authenticate, authorize } = require('../middleware/authMiddleware');

// Lock down all comment routes to logged in users (admin, engineer, main_engineer, client)
router.use(authenticate);
router.use(authorize(['admin', 'engineer', 'main_engineer', 'client']));

// Get comments for inspection
router.get('/:inspectionId', commentController.getInspectionComments);

// Post a comment
router.post('/:inspectionId', commentController.createComment);

module.exports = router;
