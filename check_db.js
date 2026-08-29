const { all, initDatabase } = require('./src/config/database');
const seedData = require('./src/utils/seedData');

const checkDb = async () => {
  try {
    await initDatabase();
    await seedData(true);

    const exams = await all('SELECT id, title, subject, difficulty, is_active, is_published FROM exams');
    console.log('=== REAL OFFICIAL EXAMS IN DATABASE ===');
    console.log(exams);

    const questionsCount = await all('SELECT exam_id, COUNT(*) as q_count FROM questions GROUP BY exam_id');
    console.log('=== QUESTIONS COUNT PER EXAM ===');
    console.log(questionsCount);
  } catch (err) {
    console.error('Check DB Error:', err);
  }
};

checkDb();
