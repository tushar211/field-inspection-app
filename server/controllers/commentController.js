const db = require('../config/db');

// Get comments for an inspection
exports.getInspectionComments = async (req, res) => {
  const { inspectionId } = req.params;

  try {
    const result = await db.query(
      `SELECT c.*, u.name as user_name, u.role as user_role 
       FROM slide_comments c 
       JOIN users u ON c.user_id = u.id 
       WHERE c.inspection_id = $1 
       ORDER BY c.created_at ASC`,
      [inspectionId]
    );

    return res.json({
      success: true,
      data: result.rows,
      message: 'Slide comments retrieved successfully.',
      error: null
    });
  } catch (error) {
    console.error('Error in getInspectionComments:', error);
    return res.status(500).json({
      success: false,
      data: null,
      message: 'Failed to retrieve comments.',
      error: error.message
    });
  }
};

// Post a comment
exports.createComment = async (req, res) => {
  const { inspectionId } = req.params;
  const { slide_index, comment, parent_id } = req.body;
  const user_id = req.user.id;

  if (slide_index === undefined || !comment || comment.trim() === '') {
    return res.status(400).json({
      success: false,
      data: null,
      message: 'Slide index and comment text are required.',
      error: 'Bad Request'
    });
  }

  try {
    const result = await db.query(
      `INSERT INTO slide_comments (inspection_id, slide_index, user_id, comment, parent_id)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, inspection_id, slide_index, user_id, comment, parent_id, created_at`,
      [inspectionId, slide_index, user_id, comment.trim(), parent_id || null]
    );

    const newComment = result.rows[0];

    // Format output with user info
    const formattedComment = {
      ...newComment,
      user_name: req.user.name,
      user_role: req.user.role
    };

    return res.status(201).json({
      success: true,
      data: formattedComment,
      message: 'Comment posted successfully.',
      error: null
    });
  } catch (error) {
    console.error('Error in createComment:', error);
    return res.status(500).json({
      success: false,
      data: null,
      message: 'Failed to post comment.',
      error: error.message
    });
  }
};
