const express = require('express');
const router = express.Router();
const {
  getStudentExams,
  getExamDetails,
  getExamByToken,
  getAllExamsAdmin,
  createExam,
  togglePublishExam,
  updateExam,
  deleteExam,
} = require('../controllers/examController');
const { authenticateToken, requireAdmin, requireStudent } = require('../middleware/authMiddleware');

router.get('/student', authenticateToken, requireStudent, getStudentExams);
router.get('/admin', authenticateToken, requireAdmin, getAllExamsAdmin);
router.get('/share/:token', getExamByToken); // Public or authenticated exam share link
router.get('/:id', authenticateToken, getExamDetails);
router.post('/create', authenticateToken, requireAdmin, createExam);
router.put('/:id', authenticateToken, requireAdmin, updateExam);
router.delete('/:id', authenticateToken, requireAdmin, deleteExam);
router.post('/:id/publish', authenticateToken, requireAdmin, togglePublishExam);

module.exports = router;

