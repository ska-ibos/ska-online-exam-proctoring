const express = require('express');
const router = express.Router();
const {
  startExam,
  saveAnswer,
  recordViolation,
  logProctoringEvent,
  submitExam,
  getAttemptResult,
  resetDemoAttempt,
} = require('../controllers/attemptController');
const { authenticateToken, requireStudent } = require('../middleware/authMiddleware');

router.post('/start', authenticateToken, requireStudent, startExam);
router.post('/save-answer', authenticateToken, requireStudent, saveAnswer);
router.post('/violation', authenticateToken, requireStudent, recordViolation);
router.post('/log-event', authenticateToken, requireStudent, logProctoringEvent);
router.post('/submit', authenticateToken, requireStudent, submitExam);
router.post('/reset-demo', authenticateToken, resetDemoAttempt);
router.get('/result/:attemptId', authenticateToken, getAttemptResult);

module.exports = router;
