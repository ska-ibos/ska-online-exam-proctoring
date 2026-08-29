const { all, get } = require('../config/database');

// Admin Dashboard Summary
const getDashboardStats = async (req, res) => {
  try {
    const totalStudents = await get(`SELECT COUNT(*) as count FROM users WHERE role = 'student'`);
    const totalExams = await get(`SELECT COUNT(*) as count FROM exams`);
    const activeSessions = await get(`SELECT COUNT(*) as count FROM exam_attempts WHERE status = 'in_progress'`);
    const totalViolations = await get(`SELECT COUNT(*) as count FROM violation_logs`);
    const totalProctorEvents = await get(`SELECT COUNT(*) as count FROM proctoring_events`);
    const totalSubmissions = await get(`SELECT COUNT(*) as count FROM exam_attempts WHERE status IN ('completed', 'terminated')`);

    const recentAttempts = await all(`
      SELECT 
        ea.id as attempt_id, ea.status, ea.score, ea.tab_violations_count, ea.submitted_at, ea.started_at,
        u.name as student_name, u.phone as student_phone, u.email as student_email, e.title as exam_title, e.total_marks
      FROM exam_attempts ea
      JOIN users u ON u.id = ea.user_id
      JOIN exams e ON e.id = ea.exam_id
      ORDER BY ea.id DESC LIMIT 5
    `);

    res.json({
      stats: {
        studentsCount: totalStudents ? totalStudents.count : 0,
        examsCount: totalExams ? totalExams.count : 0,
        activeSessionsCount: activeSessions ? activeSessions.count : 0,
        violationsCount: totalViolations ? totalViolations.count : 0,
        proctorEventsCount: totalProctorEvents ? totalProctorEvents.count : 0,
        submissionsCount: totalSubmissions ? totalSubmissions.count : 0
      },
      recentAttempts: recentAttempts || []
    });
  } catch (error) {
    console.error('Error getting dashboard stats:', error);
    res.status(500).json({ error: 'Failed to fetch dashboard stats' });
  }
};

// Registered Students list
const getStudents = async (req, res) => {
  try {
    const students = await all(`
      SELECT 
        u.id, u.student_id, u.name, u.phone, u.email, u.created_at,
        (SELECT COUNT(*) FROM exam_attempts ea WHERE ea.user_id = u.id) as attempts_count,
        (SELECT COUNT(*) FROM violation_logs vl WHERE vl.user_id = u.id) as total_violations
      FROM users u
      WHERE u.role = 'student'
      ORDER BY u.id DESC
    `);

    res.json({ students });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch students list' });
  }
};

// Live Proctoring Active Sessions
const getLiveMonitoring = async (req, res) => {
  try {
    const activeSessions = await all(`
      SELECT 
        ea.id as attempt_id,
        ea.status,
        ea.started_at,
        ea.tab_violations_count,
        ea.score,
        e.title as exam_title,
        e.duration_minutes,
        e.max_violations,
        u.id as user_id,
        u.name as student_name,
        u.phone as student_phone,
        u.email as student_email
      FROM exam_attempts ea
      JOIN exams e ON e.id = ea.exam_id
      JOIN users u ON u.id = ea.user_id
      ORDER BY ea.started_at DESC
    `);

    res.json({ activeSessions });
  } catch (error) {
    console.error('Error fetching live monitoring data:', error);
    res.status(500).json({ error: 'Failed to fetch live monitoring' });
  }
};

// Violation Logs
const getViolationLogs = async (req, res) => {
  try {
    const logs = await all(`
      SELECT 
        vl.id,
        vl.attempt_id,
        vl.violation_type,
        vl.warning_level,
        vl.timestamp,
        u.name as student_name,
        u.phone as student_phone,
        u.email as student_email,
        e.title as exam_title
      FROM violation_logs vl
      JOIN users u ON u.id = vl.user_id
      JOIN exam_attempts ea ON ea.id = vl.attempt_id
      JOIN exams e ON e.id = ea.exam_id
      ORDER BY vl.id DESC
    `);

    res.json({ logs });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch violation logs' });
  }
};

// Proctoring Audit Events Timeline
const getProctoringEvents = async (req, res) => {
  try {
    const events = await all(`
      SELECT 
        pe.id,
        pe.attempt_id,
        pe.event_type,
        pe.event_time,
        pe.question_number,
        pe.metadata,
        u.name as student_name,
        u.phone as student_phone,
        u.email as student_email,
        e.title as exam_title
      FROM proctoring_events pe
      JOIN users u ON u.id = pe.user_id
      JOIN exams e ON e.id = pe.exam_id
      ORDER BY pe.id DESC
      LIMIT 200
    `);

    res.json({ events });
  } catch (error) {
    console.error('Error fetching proctoring audit events:', error);
    res.status(500).json({ error: 'Failed to fetch proctoring audit events' });
  }
};

// Results List
const getResults = async (req, res) => {
  try {
    const results = await all(`
      SELECT 
        ea.id as attempt_id,
        ea.status,
        ea.score,
        ea.tab_violations_count,
        ea.started_at,
        ea.submitted_at,
        u.name as student_name,
        u.phone as student_phone,
        u.email as student_email,
        e.title as exam_title,
        e.total_marks,
        e.passing_marks
      FROM exam_attempts ea
      JOIN users u ON u.id = ea.user_id
      JOIN exams e ON e.id = ea.exam_id
      ORDER BY ea.id DESC
    `);
    res.json({ results });
  } catch (error) {
    console.error('Error fetching results:', error);
    res.status(500).json({ error: 'Failed to fetch results' });
  }
};

// Detailed Student Attempt Answer Sheet for Admin
const getStudentAttemptDetails = async (req, res) => {
  try {
    const { attemptId } = req.params;
    const attempt = await get(`
      SELECT 
        ea.id as attempt_id, ea.status, ea.score, ea.tab_violations_count, ea.started_at, ea.submitted_at,
        u.id as user_id, u.name as student_name, u.phone as student_phone, u.email as student_email,
        e.id as exam_id, e.title as exam_title, e.total_marks, e.passing_marks
      FROM exam_attempts ea
      JOIN users u ON u.id = ea.user_id
      JOIN exams e ON e.id = ea.exam_id
      WHERE ea.id = ?
    `, [attemptId]);

    if (!attempt) {
      return res.status(404).json({ error: 'Attempt not found' });
    }

    const questions = await all(`
      SELECT 
        q.id, q.question_text, q.option_a, q.option_b, q.option_c, q.option_d, q.correct_option, q.marks,
        sa.selected_option, sa.is_correct
      FROM questions q
      LEFT JOIN student_answers sa ON sa.question_id = q.id AND sa.attempt_id = ?
      WHERE q.exam_id = ?
      ORDER BY q.id ASC
    `, [attemptId, attempt.exam_id]);

    res.json({ attempt, questions });
  } catch (error) {
    console.error('Error getting student attempt details for admin:', error);
    res.status(500).json({ error: 'Failed to fetch student answer details' });
  }
};

// Delete Student User
const deleteStudent = async (req, res) => {
  try {
    const { id } = req.params;
    const { run, all, get } = require('../config/database');
    const student = await get(`SELECT id, role FROM users WHERE id = ?`, [id]);
    if (!student) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (student.role === 'admin') {
      return res.status(403).json({ error: 'Cannot delete admin account' });
    }

    // Clean up dependent attempts & logs
    const attempts = await all(`SELECT id FROM exam_attempts WHERE user_id = ?`, [id]);
    for (const att of attempts) {
      await run(`DELETE FROM student_answers WHERE attempt_id = ?`, [att.id]);
      await run(`DELETE FROM violation_logs WHERE attempt_id = ?`, [att.id]);
      await run(`DELETE FROM proctoring_events WHERE attempt_id = ?`, [att.id]);
    }
    await run(`DELETE FROM exam_attempts WHERE user_id = ?`, [id]);
    await run(`DELETE FROM violation_logs WHERE user_id = ?`, [id]);
    await run(`DELETE FROM proctoring_events WHERE user_id = ?`, [id]);
    await run(`DELETE FROM users WHERE id = ?`, [id]);

    res.json({ success: true, message: 'Student user deleted successfully' });
  } catch (error) {
    console.error('Delete student error:', error);
    res.status(500).json({ error: 'Failed to delete student user' });
  }
};

// Delete Multiple Student Users in Batch
const deleteStudentsBatch = async (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: 'Array of candidate IDs is required' });
    }

    for (const id of ids) {
      const student = await get(`SELECT id, role FROM users WHERE id = ?`, [id]);
      if (student && student.role !== 'admin') {
        const attempts = await all(`SELECT id FROM exam_attempts WHERE user_id = ?`, [id]);
        for (const att of attempts) {
          await run(`DELETE FROM student_answers WHERE attempt_id = ?`, [att.id]);
          await run(`DELETE FROM violation_logs WHERE attempt_id = ?`, [att.id]);
          await run(`DELETE FROM proctoring_events WHERE attempt_id = ?`, [att.id]);
        }
        await run(`DELETE FROM exam_attempts WHERE user_id = ?`, [id]);
        await run(`DELETE FROM violation_logs WHERE user_id = ?`, [id]);
        await run(`DELETE FROM proctoring_events WHERE user_id = ?`, [id]);
        await run(`DELETE FROM users WHERE id = ?`, [id]);
      }
    }

    res.json({ success: true, message: `${ids.length} candidates deleted successfully` });
  } catch (error) {
    console.error('Batch delete students error:', error);
    res.status(500).json({ error: 'Failed to batch delete candidate accounts' });
  }
};

// Fetch all attempts by a specific student ID
const getStudentAttempts = async (req, res) => {
  try {
    const { studentId } = req.params;
    const student = await get(`SELECT id, name, email FROM users WHERE id = ?`, [studentId]);
    if (!student) {
      return res.status(404).json({ error: 'Candidate not found' });
    }

    const attempts = await all(`
      SELECT 
        ea.id as attempt_id, ea.status, ea.score, ea.tab_violations_count, ea.started_at, ea.submitted_at,
        e.id as exam_id, e.title as exam_title, e.total_marks, e.passing_marks
      FROM exam_attempts ea
      JOIN exams e ON e.id = ea.exam_id
      WHERE ea.user_id = ?
      ORDER BY ea.id DESC
    `, [studentId]);

    res.json({ student, attempts });
  } catch (error) {
    console.error('Error fetching student attempts:', error);
    res.status(500).json({ error: 'Failed to fetch candidate attempts' });
  }
};

module.exports = {
  getDashboardStats,
  getStudents,
  deleteStudent,
  deleteStudentsBatch,
  getStudentAttemptDetails,
  getStudentAttempts,
  getLiveMonitoring,
  getViolationLogs,
  getProctoringEvents,
  getResults
};

