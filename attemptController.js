const { get, all, run } = require('../config/database');

// Helper to calculate score for an attempt
const calculateAttemptScore = async (attemptId, examId) => {
  const questions = await all(`SELECT id, correct_option, marks FROM questions WHERE exam_id = ?`, [examId]);
  const answers = await all(`SELECT question_id, selected_option FROM student_answers WHERE attempt_id = ?`, [attemptId]);

  const answerMap = {};
  answers.forEach((ans) => {
    answerMap[ans.question_id] = ans.selected_option;
  });

  let totalScore = 0;
  for (const q of questions) {
    const studentSelected = answerMap[q.id];
    const isCorrect = studentSelected === q.correct_option;
    
    if (studentSelected) {
      await run(
        `UPDATE student_answers SET is_correct = ? WHERE attempt_id = ? AND question_id = ?`,
        [isCorrect ? 1 : 0, attemptId, q.id]
      );
    }
    
    if (isCorrect) {
      totalScore += (q.marks || 1);
    }
  }

  return totalScore;
};

// Helper to record proctoring audit event
const recordProctoringEventInternal = async ({ attemptId, userId, examId, eventType, questionNumber = null, metadata = null }) => {
  try {
    await run(
      `INSERT INTO proctoring_events (attempt_id, user_id, exam_id, event_type, question_number, metadata)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [attemptId, userId, examId, eventType, questionNumber, metadata ? JSON.stringify(metadata) : null]
    );
  } catch (err) {
    console.error('Error logging proctoring event:', err);
  }
};

const parseUtcDate = (dateStr) => {
  if (!dateStr) return Date.now();
  if (typeof dateStr === 'number') return dateStr;
  let str = String(dateStr).trim();
  if (!str.endsWith('Z') && !str.includes('+')) {
    str = str.replace(' ', 'T') + 'Z';
  }
  const time = new Date(str).getTime();
  return isNaN(time) ? Date.now() : time;
};

// 1. Start or resume exam (Server-Authoritative Timer & State Recovery)
const startExam = async (req, res) => {
  try {
    const userId = req.user.id;
    const { examId, forceFresh } = req.body;

    if (!examId) {
      return res.status(400).json({ error: 'Exam ID is required' });
    }

    const exam = await get(`SELECT * FROM exams WHERE id = ? AND is_active = 1`, [examId]);
    if (!exam) {
      return res.status(404).json({ error: 'Active exam not found' });
    }

    // 1. Fetch latest attempt for this user & exam (ORDER BY id DESC LIMIT 1)
    let attempt = await get(
      `SELECT * FROM exam_attempts WHERE exam_id = ? AND user_id = ? ORDER BY id DESC LIMIT 1`,
      [examId, userId]
    );

    if (attempt) {
      const startTime = parseUtcDate(attempt.started_at);
      const elapsedSeconds = Math.max(0, Math.floor((Date.now() - startTime) / 1000));
      const totalAllowedSeconds = exam.duration_minutes * 60;
      const isExpired = (totalAllowedSeconds - elapsedSeconds) <= 0;

      if (forceFresh && (attempt.status === 'completed' || attempt.status === 'terminated' || isExpired)) {
        // Only clear if candidate explicitly requested a fresh attempt on a finished/expired test
        await run(`DELETE FROM student_answers WHERE attempt_id = ?`, [attempt.id]);
        await run(`DELETE FROM violation_logs WHERE attempt_id = ?`, [attempt.id]);
        await run(`DELETE FROM proctoring_events WHERE attempt_id = ?`, [attempt.id]);
        await run(`DELETE FROM exam_attempts WHERE id = ?`, [attempt.id]);
        attempt = null;
      } else if (isExpired && attempt.status === 'in_progress') {
        // If in_progress attempt has run out of time, mark as completed
        const score = await calculateAttemptScore(attempt.id, exam.id);
        await run(
          `UPDATE exam_attempts SET status = 'completed', submitted_at = CURRENT_TIMESTAMP, score = ? WHERE id = ?`,
          [score, attempt.id]
        );
        return res.status(400).json({
          error: 'Exam time has expired and your answers have been auto-submitted.',
          attempt_id: attempt.id
        });
      }
    }

    // 2. Clean up any accidental duplicate in_progress attempts for this user
    if (attempt && attempt.status === 'in_progress') {
      const duplicateAttempts = await all(
        `SELECT id FROM exam_attempts WHERE exam_id = ? AND user_id = ? AND status = 'in_progress' AND id != ?`,
        [examId, userId, attempt.id]
      );
      for (const dup of duplicateAttempts) {
        await run(`DELETE FROM student_answers WHERE attempt_id = ?`, [dup.id]);
        await run(`DELETE FROM violation_logs WHERE attempt_id = ?`, [dup.id]);
        await run(`DELETE FROM proctoring_events WHERE attempt_id = ?`, [dup.id]);
        await run(`DELETE FROM exam_attempts WHERE id = ?`, [dup.id]);
      }
    }

    // 3. Create new attempt if no active attempt exists
    if (!attempt || attempt.status === 'completed' || attempt.status === 'terminated') {
      const isoNow = new Date().toISOString();
      const result = await run(
        `INSERT INTO exam_attempts (exam_id, user_id, status, started_at, remaining_seconds, tab_violations_count)
         VALUES (?, ?, 'in_progress', ?, ?, 0)`,
        [examId, userId, isoNow, exam.duration_minutes * 60]
      );
      attempt = await get(`SELECT * FROM exam_attempts WHERE id = ?`, [result.lastID]);

      // Record PAGE_REFRESH / FULLSCREEN_ENTER start event
      await recordProctoringEventInternal({
        attemptId: attempt.id,
        userId: req.user.id,
        examId: exam.id,
        eventType: 'FULLSCREEN_ENTER',
        metadata: { action: 'Exam Session Started' }
      });

      // Notify Socket room
      if (req.io) {
        req.io.to('proctor_room').emit('student:started', {
          attemptId: attempt.id,
          userId: req.user.id,
          userName: req.user.name,
          examTitle: exam.title,
          startedAt: attempt.started_at
        });
      }
    }

    // Calculate elapsed time & remaining seconds SERVER-SIDE (Authoritative & Timezone-safe)
    const startTime = parseUtcDate(attempt.started_at);
    const now = Date.now();
    const elapsedSeconds = Math.max(0, Math.floor((now - startTime) / 1000));
    const totalAllowedSeconds = exam.duration_minutes * 60;
    const remainingSeconds = Math.max(0, totalAllowedSeconds - elapsedSeconds);

    // Fetch questions WITHOUT revealing correct_option
    let questions = await all(
      `SELECT id, exam_id, question_text, option_a, option_b, option_c, option_d, marks 
       FROM questions WHERE exam_id = ? ORDER BY id ASC`,
      [examId]
    );

    // Fallback: If exam paper has 0 questions in database, auto-populate default bilingual questions
    if (!questions || questions.length === 0) {
      const defaultQuestions = [
        {
          question_text: '1. Are you comfortable with the office location and commute?\n(क्या ऑफिस का लोकेशन आपके लिए ठीक है?)',
          option_a: 'Yes, fully comfortable with office location & commute mode (हाँ, ठीक है)',
          option_b: 'No, location is inconvenient (नहीं, सुविधाजनक नहीं है)',
          option_c: 'Requires remote work option (रिमोट वर्क आवश्यक है)',
          option_d: 'Comfortable only with transportation provided (परिवहन सुविधा के साथ सही है)',
          correct_option: 'A'
        },
        {
          question_text: '2. Have you used any accounting software (e.g. Tally Prime, Zoho Books, Busy, QuickBooks)?\n(क्या आपने कभी अकाउंटिंग सॉफ्टवेयर का उपयोग किया है?)',
          option_a: 'Yes, proficient in Tally Prime & accounting software (हाँ, उपयोग किया है)',
          option_b: 'Yes, basic knowledge of Excel only (केवल बेसिक ज्ञान है)',
          option_c: 'No prior software experience (अनुभव नहीं है)',
          option_d: 'Learned theoretically only (केवल थ्योरी पढ़ी है)',
          correct_option: 'A'
        },
        {
          question_text: '3. Do you know how to upload / import a bank statement into accounting software?\n(क्या आप बैंक स्टेटमेंट अपलोड/इम्पोर्ट करना जानते हैं?)',
          option_a: 'Yes, via CSV/Excel import and automated bank feed matching (हाँ, प्रक्रिया पता है)',
          option_b: 'No, only manual entry (नहीं, केवल मैन्युअल एंट्री)',
          option_c: 'Only print statement reading (केवल प्रिंट पढ़ना आता है)',
          option_d: 'Never performed bank upload (कभी नहीं किया)',
          correct_option: 'A'
        },
        {
          question_text: '4. Do you know how to pass Purchase and Sales entries in accounting books?\n(क्या आप खरीद और बिक्री की एंट्री करना जानते हैं?)',
          option_a: 'Yes, with proper GST, HSN, and vendor/customer ledgers (हाँ, पूरी प्रक्रिया के साथ)',
          option_b: 'Only basic Cash sales (केवल नकद बिक्री)',
          option_c: 'No knowledge of sales entries (जानकारी नहीं है)',
          option_d: 'Require supervisor guidance (मार्गदर्शन की आवश्यकता है)',
          correct_option: 'A'
        },
        {
          question_text: '5. Do you know how to perform Bank Reconciliation Statement (BRS)?\n(क्या आप बैंक मिलान / Bank Reconciliation करना जानते हैं?)',
          option_a: 'Yes, reconciling passbook balance with cashbook entries (हाँ, बैंक मिलान करना आता है)',
          option_b: 'No, unfamiliar with BRS (BRS की जानकारी नहीं है)',
          option_c: 'Only theoretical understanding (केवल थ्योरी पता है)',
          option_d: 'Partial matching only (आंशिक मिलान)',
          correct_option: 'A'
        }
      ];

      for (const q of defaultQuestions) {
        await run(
          `INSERT INTO questions (exam_id, question_text, option_a, option_b, option_c, option_d, correct_option, marks) VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
          [examId, q.question_text, q.option_a, q.option_b, q.option_c, q.option_d, q.correct_option]
        );
      }

      questions = await all(
        `SELECT id, exam_id, question_text, option_a, option_b, option_c, option_d, marks 
         FROM questions WHERE exam_id = ? ORDER BY id ASC`,
        [examId]
      );
    }

    // Fetch saved answers and marked for review status
    const savedAnswers = await all(
      `SELECT question_id, selected_option, is_marked_for_review FROM student_answers WHERE attempt_id = ?`,
      [attempt.id]
    );

    res.json({
      attempt: {
        id: attempt.id,
        status: attempt.status,
        tab_violations_count: attempt.tab_violations_count,
        remaining_seconds: remainingSeconds,
        started_at: attempt.started_at
      },
      exam: {
        id: exam.id,
        public_token: exam.public_token,
        title: exam.title,
        description: exam.description,
        duration_minutes: exam.duration_minutes,
        total_marks: exam.total_marks,
        passing_marks: exam.passing_marks,
        max_violations: exam.max_violations || 2,
        enable_fullscreen: exam.enable_fullscreen !== undefined ? exam.enable_fullscreen : 1,
        enable_camera: exam.enable_camera || 0,
        enable_mic: exam.enable_mic || 0,
        show_results: exam.show_results !== undefined ? exam.show_results : 1
      },
      questions,
      savedAnswers
    });
  } catch (error) {
    console.error('Start exam error:', error);
    res.status(500).json({ error: 'Failed to start exam session' });
  }
};

// 2. Auto-save student answer & Mark for Review toggle
const saveAnswer = async (req, res) => {
  try {
    const userId = req.user.id;
    const { attemptId, questionId, selectedOption, isMarkedForReview = 0 } = req.body;

    if (!attemptId || !questionId) {
      return res.status(400).json({ error: 'Missing required parameters' });
    }

    const attempt = await get(
      `SELECT * FROM exam_attempts WHERE id = ? AND user_id = ? AND status = 'in_progress'`,
      [attemptId, userId]
    );

    if (!attempt) {
      return res.status(400).json({ error: 'Invalid or inactive exam attempt' });
    }

    const existing = await get(
      `SELECT id FROM student_answers WHERE attempt_id = ? AND question_id = ?`,
      [attemptId, questionId]
    );

    if (existing) {
      await run(
        `UPDATE student_answers 
         SET selected_option = ?, is_marked_for_review = ?, saved_at = CURRENT_TIMESTAMP 
         WHERE attempt_id = ? AND question_id = ?`,
        [selectedOption, isMarkedForReview ? 1 : 0, attemptId, questionId]
      );
    } else {
      await run(
        `INSERT INTO student_answers (attempt_id, question_id, selected_option, is_marked_for_review) VALUES (?, ?, ?, ?)`,
        [attemptId, questionId, selectedOption, isMarkedForReview ? 1 : 0]
      );
    }

    res.json({ success: true, questionId, selectedOption, isMarkedForReview: isMarkedForReview ? 1 : 0 });
  } catch (error) {
    console.error('Save answer error:', error);
    res.status(500).json({ error: 'Failed to save answer' });
  }
};

// 3. Record screen exit / tab switch violation
const recordViolation = async (req, res) => {
  try {
    const userId = req.user.id;
    const { attemptId, violationType, questionNumber } = req.body;

    const attempt = await get(
      `SELECT ea.*, e.title as exam_title, e.max_violations 
       FROM exam_attempts ea 
       JOIN exams e ON e.id = ea.exam_id 
       WHERE ea.id = ? AND ea.user_id = ? AND ea.status = 'in_progress'`,
      [attemptId, userId]
    );

    if (!attempt) {
      return res.status(400).json({ error: 'Attempt not active or already finished' });
    }

    const maxAllowedViolations = attempt.max_violations || 2;
    const newViolationCount = attempt.tab_violations_count + 1;
    const warningLevel = newViolationCount;

    // Log violation audit record
    await run(
      `INSERT INTO violation_logs (attempt_id, user_id, violation_type, warning_level) VALUES (?, ?, ?, ?)`,
      [attemptId, userId, violationType || 'visibility_change', warningLevel]
    );

    // Log proctoring audit event
    const mappedEventType = violationType === 'exit_fullscreen' 
      ? 'FULLSCREEN_EXIT' 
      : violationType === 'window_blur' 
      ? 'WINDOW_BLUR' 
      : 'TAB_SWITCH';

    await recordProctoringEventInternal({
      attemptId,
      userId,
      examId: attempt.exam_id,
      eventType: mappedEventType,
      questionNumber,
      metadata: { warningLevel, newViolationCount, maxAllowedViolations }
    });

    let isTerminated = false;

    if (newViolationCount > maxAllowedViolations) {
      isTerminated = true;
      const score = await calculateAttemptScore(attemptId, attempt.exam_id);

      await run(
        `UPDATE exam_attempts 
         SET status = 'terminated', tab_violations_count = ?, submitted_at = CURRENT_TIMESTAMP, score = ? 
         WHERE id = ?`,
        [newViolationCount, score, attemptId]
      );

      await recordProctoringEventInternal({
        attemptId,
        userId,
        examId: attempt.exam_id,
        eventType: 'AUTO_SUBMIT',
        metadata: { reason: 'MAX_VIOLATIONS_EXCEEDED', violationsCount: newViolationCount, score }
      });

      // Emit real-time Socket event
      if (req.io) {
        req.io.to('proctor_room').emit('student:terminated', {
          attemptId,
          userId,
          userName: req.user.name,
          examTitle: attempt.exam_title,
          violationsCount: newViolationCount,
          score,
          terminatedAt: new Date().toISOString()
        });
      }

      return res.json({
        message: `Exam terminated due to exceeding maximum allowed violations (${maxAllowedViolations})`,
        terminated: true,
        tab_violations_count: newViolationCount,
        max_violations: maxAllowedViolations,
        warning_level: warningLevel,
        score
      });
    } else {
      await run(
        `UPDATE exam_attempts SET tab_violations_count = ? WHERE id = ?`,
        [newViolationCount, attemptId]
      );

      if (req.io) {
        req.io.to('proctor_room').emit('student:violation', {
          attemptId,
          userId,
          userName: req.user.name,
          examTitle: attempt.exam_title,
          violationType: violationType || 'visibility_change',
          warningLevel,
          violationsCount: newViolationCount,
          timestamp: new Date().toISOString()
        });
      }

      return res.json({
        message: `Warning ${warningLevel}/${maxAllowedViolations} recorded`,
        terminated: false,
        tab_violations_count: newViolationCount,
        max_violations: maxAllowedViolations,
        warning_level: warningLevel
      });
    }
  } catch (error) {
    console.error('Record violation error:', error);
    res.status(500).json({ error: 'Failed to record violation' });
  }
};

// 4. Log General Proctoring Event (PAGE_REFRESH, NETWORK_OFFLINE, etc.)
const logProctoringEvent = async (req, res) => {
  try {
    const userId = req.user.id;
    const { attemptId, eventType, questionNumber, metadata } = req.body;

    if (!attemptId || !eventType) {
      return res.status(400).json({ error: 'Attempt ID and eventType are required' });
    }

    const attempt = await get(`SELECT exam_id FROM exam_attempts WHERE id = ? AND user_id = ?`, [attemptId, userId]);
    if (!attempt) {
      return res.status(404).json({ error: 'Attempt not found' });
    }

    await recordProctoringEventInternal({
      attemptId,
      userId,
      examId: attempt.exam_id,
      eventType,
      questionNumber,
      metadata
    });

    res.json({ success: true });
  } catch (error) {
    console.error('Log proctoring event error:', error);
    res.status(500).json({ error: 'Failed to log proctoring event' });
  }
};

// 5. Submit Exam
const submitExam = async (req, res) => {
  try {
    const userId = req.user.id;
    const { attemptId } = req.body;

    const attempt = await get(
      `SELECT ea.*, e.title as exam_title 
       FROM exam_attempts ea 
       JOIN exams e ON e.id = ea.exam_id 
       WHERE ea.id = ? AND ea.user_id = ?`,
      [attemptId, userId]
    );

    if (!attempt) {
      return res.status(400).json({ error: 'Attempt not found' });
    }

    if (attempt.status === 'completed' || attempt.status === 'terminated') {
      return res.json({
        message: 'Exam already submitted',
        attemptId: attempt.id,
        score: attempt.score,
        status: attempt.status
      });
    }

    const score = await calculateAttemptScore(attemptId, attempt.exam_id);

    await run(
      `UPDATE exam_attempts SET status = 'completed', submitted_at = CURRENT_TIMESTAMP, score = ? WHERE id = ?`,
      [score, attemptId]
    );

    await recordProctoringEventInternal({
      attemptId,
      userId,
      examId: attempt.exam_id,
      eventType: 'MANUAL_SUBMIT',
      metadata: { score }
    });

    if (req.io) {
      req.io.to('proctor_room').emit('student:submitted', {
        attemptId,
        userId,
        userName: req.user.name,
        examTitle: attempt.exam_title,
        score,
        violationsCount: attempt.tab_violations_count,
        submittedAt: new Date().toISOString()
      });
    }

    res.json({
      message: 'Exam submitted successfully',
      attemptId,
      score,
      status: 'completed'
    });
  } catch (error) {
    console.error('Submit exam error:', error);
    res.status(500).json({ error: 'Failed to submit exam' });
  }
};

// 6. Get Attempt Result
const getAttemptResult = async (req, res) => {
  try {
    const userId = req.user.id;
    const { attemptId } = req.params;

    const attempt = await get(
      `SELECT ea.*, e.title as exam_title, e.description, e.total_marks, e.passing_marks, e.duration_minutes, e.show_results, u.name as student_name
       FROM exam_attempts ea
       JOIN exams e ON e.id = ea.exam_id
       JOIN users u ON u.id = ea.user_id
       WHERE ea.id = ? AND (ea.user_id = ? OR ? = 'admin')`,
      [attemptId, userId, req.user.role]
    );

    if (!attempt) {
      return res.status(404).json({ error: 'Exam result not found' });
    }

    const questions = await all(
      `SELECT q.id, q.question_text, q.option_a, q.option_b, q.option_c, q.option_d, q.correct_option, q.marks,
              sa.selected_option, sa.is_correct, sa.is_marked_for_review
       FROM questions q
       LEFT JOIN student_answers sa ON sa.question_id = q.id AND sa.attempt_id = ?
       WHERE q.exam_id = ?
       ORDER BY q.id ASC`,
      [attemptId, attempt.exam_id]
    );

    const isPassed = attempt.score >= attempt.passing_marks && attempt.status !== 'terminated';
    const percentage = ((attempt.score / attempt.total_marks) * 100).toFixed(1);

    res.json({
      result: {
        attemptId: attempt.id,
        studentName: attempt.student_name,
        examTitle: attempt.exam_title,
        examDescription: attempt.description,
        totalMarks: attempt.total_marks,
        passingMarks: attempt.passing_marks,
        score: attempt.score,
        percentage,
        isPassed,
        status: attempt.status,
        violationsCount: attempt.tab_violations_count,
        startedAt: attempt.started_at,
        submittedAt: attempt.submitted_at,
        showResults: attempt.show_results !== undefined ? attempt.show_results : 1
      },
      questions: attempt.show_results === 0 && req.user.role !== 'admin' 
        ? questions.map(q => ({ ...q, correct_option: undefined })) // Hide correct answers if admin disabled result breakdown
        : questions
    });
  } catch (error) {
    console.error('Get result error:', error);
    res.status(500).json({ error: 'Failed to fetch result' });
  }
};

// 7. Reset Demo Exam Attempts for student@exam.com
const resetDemoAttempt = async (req, res) => {
  try {
    const studentUser = await get(`SELECT id FROM users WHERE email = ?`, ['student@exam.com']);
    if (studentUser) {
      const attempts = await all(`SELECT id FROM exam_attempts WHERE user_id = ?`, [studentUser.id]);
      for (const att of attempts) {
        await run(`DELETE FROM student_answers WHERE attempt_id = ?`, [att.id]);
        await run(`DELETE FROM violation_logs WHERE attempt_id = ?`, [att.id]);
        await run(`DELETE FROM proctoring_events WHERE attempt_id = ?`, [att.id]);
      }
      await run(`DELETE FROM exam_attempts WHERE user_id = ?`, [studentUser.id]);
    }
    return res.json({
      success: true,
      message: 'Demo exam reset successfully'
    });
  } catch (error) {
    console.error('Reset demo error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to reset demo exam'
    });
  }
};

module.exports = {
  startExam,
  saveAnswer,
  recordViolation,
  logProctoringEvent,
  submitExam,
  getAttemptResult,
  resetDemoAttempt,
};
