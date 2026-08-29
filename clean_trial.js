const { all, run, initDatabase } = require('./src/config/database');

const cleanTrialExams = async () => {
  try {
    await initDatabase();
    await run(`UPDATE exams SET is_active = 0, is_published = 0 WHERE title LIKE '%Trial Demo%'`);
    const exams = await all('SELECT id, title, subject, difficulty FROM exams WHERE is_active = 1 AND is_published = 1');
    console.log('=== OFFICIAL PRODUCTION EXAMS ONLY ===');
    console.log(exams);
  } catch (err) {
    console.error('Clean trial exams error:', err);
  }
};

cleanTrialExams();
