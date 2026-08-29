const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.resolve(__dirname, 'exam_system.db');
const db = new sqlite3.Database(dbPath);

db.all("PRAGMA table_info(exams);", [], (err, rows) => {
  if (err) {
    console.error('Error fetching table_info:', err);
  } else {
    console.log('Columns in exams table:', rows.map(r => r.name));
  }
  
  db.run("ALTER TABLE exams ADD COLUMN public_token TEXT;", (err2) => {
    if (err2) console.log('ALTER TABLE result:', err2.message);
    else console.log('ALTER TABLE success!');
  });
});
