const express = require('express');
const router = express.Router();
const {
  getDashboardStats,
  getStudents,
  deleteStudent,
  deleteStudentsBatch,
  getStudentAttemptDetails,
  getStudentAttempts,
  getLiveMonitoring,
  getViolationLogs,
  getProctoringEvents,
  getResults,
} = require('../controllers/adminController');
const { authenticateToken, requireAdmin } = require('../middleware/authMiddleware');

router.use(authenticateToken);
router.use(requireAdmin);

router.get('/stats', getDashboardStats);
router.get('/students', getStudents);
router.get('/students/:studentId/attempts', getStudentAttempts);
router.delete('/students/:id', deleteStudent);
router.post('/students/delete-batch', deleteStudentsBatch);
router.get('/live-monitoring', getLiveMonitoring);
router.get('/violation-logs', getViolationLogs);
router.get('/proctoring-events', getProctoringEvents);
router.get('/results', getResults);
router.get('/results/:attemptId', getStudentAttemptDetails);

module.exports = router;

