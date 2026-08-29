const { all, get, run } = require('../config/database');
const seedData = require('../utils/seedData');
const crypto = require('crypto');

// Get active exams for Student Dashboard
const getStudentExams = async (req, res) => {
  try {
    const userId = req.user.id;
    const userEmail = req.user.email ? req.user.email.toLowerCase().trim() : '';

    // Ensure seed exams exist in database
    await seedData();

    const allExams = await all(`
      SELECT 
        e.id, 
        e.public_token,
        e.access_code,
        IFNULL(e.visibility_type, 'all') as visibility_type,
        e.assigned_emails,
        e.title, 
        e.description, 
        e.duration_minutes, 
        e.total_marks, 
        e.passing_marks,
        IFNULL(e.is_published, 1) as is_published,
        e.max_attempts,
        e.max_violations,
        e.enable_fullscreen,
        e.enable_camera,
        e.enable_mic,
        e.show_results,
        IFNULL(e.subject, 'Financial Accounting') as subject,
        IFNULL(e.difficulty, 'Intermediate') as difficulty,
        e.start_time,
        e.end_time,
        ea.id as attempt_id,
        ea.status as attempt_status,
        ea.score,
        ea.tab_violations_count,
        ea.submitted_at,
        (SELECT COUNT(*) FROM questions q WHERE q.exam_id = e.id) as question_count
      FROM exams e
      LEFT JOIN exam_attempts ea ON ea.id = (
        SELECT id FROM exam_attempts 
        WHERE exam_id = e.id AND user_id = ? 
        ORDER BY id DESC LIMIT 1
      )
      WHERE IFNULL(e.is_active, 1) = 1 AND IFNULL(e.is_published, 1) = 1
      ORDER BY e.id DESC
    `, [userId]);

    // Filter exams based on visibility settings
    const filteredExams = allExams.filter((exam) => {
      const mode = exam.visibility_type;
      if (!mode || mode === 'all' || mode === 'passcode') {
        return true;
      }
      if (mode === 'private_link') {
        return false; // Only accessible via direct share link
      }
      if (mode === 'assigned_students') {
        if (!exam.assigned_emails) return false;
        const emails = exam.assigned_emails.toLowerCase().split(',').map((e) => e.trim());
        return emails.includes(userEmail);
      }
      return true;
    });

    res.json({ exams: filteredExams });
  } catch (error) {
    console.error('Error fetching student exams:', error);
    res.status(500).json({ error: 'Failed to fetch exams' });
  }
};

// Get single exam info by ID
const getExamDetails = async (req, res) => {
  try {
    const { id } = req.params;
    const exam = await get(`SELECT * FROM exams WHERE id = ? AND is_active = 1`, [id]);
    if (!exam) {
      return res.status(404).json({ error: 'Exam not found' });
    }
    const questionCount = await get(`SELECT COUNT(*) as count FROM questions WHERE exam_id = ?`, [id]);
    res.json({ exam: { ...exam, question_count: questionCount ? questionCount.count : 0 } });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch exam details' });
  }
};

// Get Public Exam by Share Token (e.g. EXAM-2026-DEMO01)
const getExamByToken = async (req, res) => {
  try {
    const { token } = req.params;
    await seedData();

    const exam = await get(`
      SELECT id, public_token, access_code, title, description, duration_minutes, total_marks, passing_marks, 
             is_published, max_violations, enable_fullscreen, enable_camera, enable_mic, show_results 
      FROM exams WHERE (public_token = ? OR access_code = ?) AND is_active = 1
    `, [token, token]);

    if (!exam) {
      return res.status(404).json({ error: 'Exam not found or link is invalid' });
    }

    if (!exam.is_published) {
      return res.status(403).json({ error: 'This exam is currently unpublished by the administrator.' });
    }

    const questionCount = await get(`SELECT COUNT(*) as count FROM questions WHERE exam_id = ?`, [exam.id]);
    res.json({ exam: { ...exam, question_count: questionCount ? questionCount.count : 0 } });
  } catch (error) {
    console.error('Error fetching exam by token:', error);
    res.status(500).json({ error: 'Failed to fetch shared exam details' });
  }
};

// Admin: Get all exams
const getAllExamsAdmin = async (req, res) => {
  try {

    const exams = await all(`
      SELECT 
        e.*,
        (SELECT COUNT(*) FROM questions q WHERE q.exam_id = e.id) as question_count,
        (SELECT COUNT(*) FROM exam_attempts ea WHERE ea.exam_id = e.id) as total_attempts
      FROM exams e
      ORDER BY e.id DESC
    `);

    for (let exam of exams) {
      exam.questions = await all(`
        SELECT id, question_text, option_a, option_b, option_c, option_d, correct_option, marks
        FROM questions WHERE exam_id = ?
      `, [exam.id]);
    }

    res.json({ exams });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch admin exams' });
  }
};

// Admin: Create Exam
const createExam = async (req, res) => {
  try {
    const {
      title,
      description,
      duration_minutes,
      total_marks,
      passing_marks,
      max_violations = 2,
      enable_fullscreen = 1,
      enable_camera = 0,
      enable_mic = 0,
      show_results = 1,
      visibility_type = 'all',
      access_code: customAccessCode = '',
      assigned_emails = '',
      questions = []
    } = req.body;

    if (!title || !duration_minutes || !total_marks || !passing_marks) {
      return res.status(400).json({ error: 'Missing required exam parameters' });
    }

    const publicToken = 'EXAM-2026-' + crypto.randomBytes(3).toString('hex').toUpperCase();
    const accessCode = customAccessCode.trim() || ('ACC-' + Math.floor(1000 + Math.random() * 9000));

    const result = await run(
      `INSERT INTO exams (
        public_token, access_code, visibility_type, assigned_emails, title, description, duration_minutes, total_marks, passing_marks, 
        is_active, is_published, max_attempts, max_violations, enable_fullscreen, enable_camera, enable_mic, show_results
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, 1, ?, ?, ?, ?, ?)`,
      [
        publicToken,
        accessCode,
        visibility_type,
        assigned_emails ? assigned_emails.trim() : '',
        title,
        description || '',
        duration_minutes,
        total_marks,
        passing_marks,
        max_violations,
        enable_fullscreen ? 1 : 0,
        enable_camera ? 1 : 0,
        enable_mic ? 1 : 0,
        show_results ? 1 : 0
      ]
    );

    const examId = result.lastID;

    // Insert questions if provided
    for (const q of questions) {
      if (q.question_text && q.question_text.trim()) {
        await run(
          `INSERT INTO questions (exam_id, question_text, option_a, option_b, option_c, option_d, correct_option, marks)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            examId,
            q.question_text.trim(),
            q.option_a || 'Option A',
            q.option_b || 'Option B',
            q.option_c || 'Option C',
            q.option_d || 'Option D',
            q.correct_option || 'A',
            q.marks || 1
          ]
        );
      }
    }

    res.json({
      success: true,
      message: 'Exam created successfully',
      examId,
      publicToken,
      accessCode
    });
  } catch (error) {
    console.error('Create exam error:', error);
    res.status(500).json({ error: 'Failed to create exam' });
  }
};

// Admin: Toggle Publish Exam
const togglePublishExam = async (req, res) => {
  try {
    const { id } = req.params;
    const exam = await get(`SELECT id, is_published FROM exams WHERE id = ?`, [id]);
    if (!exam) {
      return res.status(404).json({ error: 'Exam not found' });
    }

    const newPublished = exam.is_published === 1 ? 0 : 1;
    await run(`UPDATE exams SET is_published = ? WHERE id = ?`, [newPublished, id]);

    res.json({
      success: true,
      is_published: newPublished,
      message: `Exam ${newPublished === 1 ? 'published' : 'unpublished'} successfully`
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to toggle exam publish status' });
  }
};

// Admin: Update Exam
const updateExam = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      title,
      description,
      duration_minutes,
      total_marks,
      passing_marks,
      max_violations = 2,
      enable_fullscreen = 1,
      show_results = 1,
      visibility_type = 'all',
      access_code = '',
      assigned_emails = '',
      questions = []
    } = req.body;

    const existing = await get(`SELECT id FROM exams WHERE id = ?`, [id]);
    if (!existing) {
      return res.status(404).json({ error: 'Exam not found' });
    }

    await run(
      `UPDATE exams SET 
        title = ?, description = ?, duration_minutes = ?, total_marks = ?, 
        passing_marks = ?, max_violations = ?, enable_fullscreen = ?, show_results = ?,
        visibility_type = ?, access_code = ?, assigned_emails = ?
       WHERE id = ?`,
      [
        title,
        description || '',
        duration_minutes,
        total_marks,
        passing_marks,
        max_violations,
        enable_fullscreen ? 1 : 0,
        show_results ? 1 : 0,
        visibility_type,
        access_code ? access_code.trim() : '',
        assigned_emails ? assigned_emails.trim() : '',
        id
      ]
    );

    if (questions && questions.length > 0) {
      await run(`DELETE FROM questions WHERE exam_id = ?`, [id]);
      for (const q of questions) {
        if (q.question_text && q.question_text.trim()) {
          await run(
            `INSERT INTO questions (exam_id, question_text, option_a, option_b, option_c, option_d, correct_option, marks)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              id,
              q.question_text.trim(),
              q.option_a || 'Option A',
              q.option_b || 'Option B',
              q.option_c || 'Option C',
              q.option_d || 'Option D',
              q.correct_option || 'A',
              q.marks || 1
            ]
          );
        }
      }
    }

    res.json({ success: true, message: 'Exam updated successfully' });
  } catch (error) {
    console.error('Update exam error:', error);
    res.status(500).json({ error: 'Failed to update exam' });
  }
};

// Admin: Delete Exam
const deleteExam = async (req, res) => {
  try {
    const { id } = req.params;
    const exam = await get(`SELECT id FROM exams WHERE id = ?`, [id]);
    if (!exam) {
      return res.status(404).json({ error: 'Exam not found' });
    }

    // Clean up dependent records
    const attempts = await all(`SELECT id FROM exam_attempts WHERE exam_id = ?`, [id]);
    for (const att of attempts) {
      await run(`DELETE FROM student_answers WHERE attempt_id = ?`, [att.id]);
      await run(`DELETE FROM violation_logs WHERE attempt_id = ?`, [att.id]);
      await run(`DELETE FROM proctoring_events WHERE attempt_id = ?`, [att.id]);
    }
    await run(`DELETE FROM exam_attempts WHERE exam_id = ?`, [id]);
    await run(`DELETE FROM questions WHERE exam_id = ?`, [id]);
    await run(`DELETE FROM exams WHERE id = ?`, [id]);

    res.json({ success: true, message: 'Exam deleted successfully' });
  } catch (error) {
    console.error('Delete exam error:', error);
    res.status(500).json({ error: 'Failed to delete exam' });
  }
};

module.exports = {
  getStudentExams,
  getExamDetails,
  getExamByToken,
  getAllExamsAdmin,
  createExam,
  togglePublishExam,
  updateExam,
  deleteExam,
};

