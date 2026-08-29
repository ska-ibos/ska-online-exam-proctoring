const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const dbPath = path.resolve(__dirname, '../../exam_system.db');

let db;

const resetCorruptDbFiles = () => {
  try {
    const files = [dbPath, `${dbPath}-wal`, `${dbPath}-shm`];
    files.forEach((file) => {
      if (fs.existsSync(file)) {
        try { fs.unlinkSync(file); } catch (e) {}
      }
    });
  } catch (e) {}
};

const connectDb = () => {
  db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
      console.error('Failed to open SQLite database:', err.message);
      if (err.code === 'SQLITE_CORRUPT' || (err.message && err.message.includes('malformed'))) {
        resetCorruptDbFiles();
      }
    } else {
      console.log('Connected to SQLite database at:', dbPath);
    }
  });

  db.on('error', (err) => {
    if (err && (err.code === 'SQLITE_CORRUPT' || (err.message && err.message.includes('malformed')))) {
      console.warn('⚠️ SQLite Corruption event detected. Resetting database...');
      resetCorruptDbFiles();
    }
  });

  try {
    db.run('PRAGMA journal_mode = WAL;');
    db.run('PRAGMA foreign_keys = ON;');
  } catch (e) {}
};

connectDb();

// Helper to wrap db.run in Promise
const run = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
};

// Helper to wrap db.get in Promise
const get = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
};

// Helper to wrap db.all in Promise
const all = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
};

// Helper to add column if it doesn't exist (PRAGMA table_info check)
const addColumnIfNotExists = async (table, columnName, columnType) => {
  try {
    const columns = await all(`PRAGMA table_info(${table});`);
    const exists = columns.some((col) => col.name === columnName);
    if (!exists) {
      await run(`ALTER TABLE ${table} ADD COLUMN ${columnName} ${columnType};`);
      console.log(`✅ Migrated database: Added column '${columnName}' to table '${table}'`);
    }
  } catch (err) {
    console.error(`Migration notice adding '${columnName}' to '${table}':`, err.message);
  }
};

// Initialize Schema & Safe Migrations
const initDatabase = async (isRetry = false) => {
  try {
    // Users table
    await run(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        student_id TEXT,
        name TEXT NOT NULL,
        phone TEXT,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('admin', 'student')),
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await addColumnIfNotExists('users', 'student_id', 'TEXT');
    await addColumnIfNotExists('users', 'phone', 'TEXT');

    // Exams table
    await run(`
      CREATE TABLE IF NOT EXISTS exams (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        public_token TEXT UNIQUE,
        access_code TEXT,
        title TEXT NOT NULL,
        description TEXT,
        duration_minutes INTEGER NOT NULL,
        total_marks INTEGER NOT NULL,
        passing_marks INTEGER NOT NULL,
        is_active INTEGER DEFAULT 1,
        is_published INTEGER DEFAULT 1,
        max_attempts INTEGER DEFAULT 1,
        max_violations INTEGER DEFAULT 2,
        enable_fullscreen INTEGER DEFAULT 1,
        enable_camera INTEGER DEFAULT 0,
        enable_mic INTEGER DEFAULT 0,
        show_results INTEGER DEFAULT 1,
        start_time DATETIME,
        end_time DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Perform safe column migrations on exams table if created earlier
    await addColumnIfNotExists('exams', 'public_token', 'TEXT');
    await addColumnIfNotExists('exams', 'access_code', 'TEXT');
    await addColumnIfNotExists('exams', 'visibility_type', "TEXT DEFAULT 'all'");
    await addColumnIfNotExists('exams', 'assigned_emails', 'TEXT');
    await addColumnIfNotExists('exams', 'is_published', 'INTEGER DEFAULT 1');
    await addColumnIfNotExists('exams', 'max_attempts', 'INTEGER DEFAULT 1');
    await addColumnIfNotExists('exams', 'max_violations', 'INTEGER DEFAULT 2');
    await addColumnIfNotExists('exams', 'enable_fullscreen', 'INTEGER DEFAULT 1');
    await addColumnIfNotExists('exams', 'enable_camera', 'INTEGER DEFAULT 0');
    await addColumnIfNotExists('exams', 'enable_mic', 'INTEGER DEFAULT 0');
    await addColumnIfNotExists('exams', 'show_results', 'INTEGER DEFAULT 1');
    await addColumnIfNotExists('exams', 'start_time', 'DATETIME');
    await addColumnIfNotExists('exams', 'end_time', 'DATETIME');
    await addColumnIfNotExists('exams', 'subject', "TEXT DEFAULT 'Accounting'");
    await addColumnIfNotExists('exams', 'difficulty', "TEXT DEFAULT 'Intermediate'");
    try {
      await run("CREATE UNIQUE INDEX IF NOT EXISTS idx_exams_public_token ON exams(public_token);");
    } catch (e) {}

    // Questions table
    await run(`
      CREATE TABLE IF NOT EXISTS questions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        exam_id INTEGER NOT NULL,
        question_text TEXT NOT NULL,
        option_a TEXT NOT NULL,
        option_b TEXT NOT NULL,
        option_c TEXT NOT NULL,
        option_d TEXT NOT NULL,
        correct_option TEXT NOT NULL CHECK(correct_option IN ('A', 'B', 'C', 'D')),
        marks INTEGER DEFAULT 1,
        FOREIGN KEY(exam_id) REFERENCES exams(id) ON DELETE CASCADE
      );
    `);

    // Exam attempts table
    await run(`
      CREATE TABLE IF NOT EXISTS exam_attempts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        exam_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        status TEXT NOT NULL CHECK(status IN ('in_progress', 'completed', 'terminated')),
        started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        submitted_at DATETIME,
        score INTEGER DEFAULT 0,
        tab_violations_count INTEGER DEFAULT 0,
        remaining_seconds INTEGER,
        FOREIGN KEY(exam_id) REFERENCES exams(id),
        FOREIGN KEY(user_id) REFERENCES users(id)
      );
    `);

    // Student answers table
    await run(`
      CREATE TABLE IF NOT EXISTS student_answers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        attempt_id INTEGER NOT NULL,
        question_id INTEGER NOT NULL,
        selected_option TEXT CHECK(selected_option IN ('A', 'B', 'C', 'D')),
        is_marked_for_review INTEGER DEFAULT 0,
        is_correct INTEGER DEFAULT 0,
        saved_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(attempt_id, question_id),
        FOREIGN KEY(attempt_id) REFERENCES exam_attempts(id) ON DELETE CASCADE,
        FOREIGN KEY(question_id) REFERENCES questions(id)
      );
    `);

    await addColumnIfNotExists('student_answers', "is_marked_for_review INTEGER DEFAULT 0");

    // Violation logs table
    await run(`
      CREATE TABLE IF NOT EXISTS violation_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        attempt_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        violation_type TEXT NOT NULL,
        warning_level INTEGER NOT NULL,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(attempt_id) REFERENCES exam_attempts(id) ON DELETE CASCADE,
        FOREIGN KEY(user_id) REFERENCES users(id)
      );
    `);

    // Proctoring Audit Events Table
    await run(`
      CREATE TABLE IF NOT EXISTS proctoring_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        attempt_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        exam_id INTEGER NOT NULL,
        event_type TEXT NOT NULL,
        event_time DATETIME DEFAULT CURRENT_TIMESTAMP,
        question_number INTEGER,
        metadata TEXT,
        FOREIGN KEY(attempt_id) REFERENCES exam_attempts(id) ON DELETE CASCADE,
        FOREIGN KEY(user_id) REFERENCES users(id),
        FOREIGN KEY(exam_id) REFERENCES exams(id)
      );
    `);

    console.log('Database tables & migrations verified successfully.');
  } catch (error) {
    if (error && (error.code === 'SQLITE_CORRUPT' || (error.message && error.message.includes('malformed'))) && !isRetry) {
      console.warn('⚠️ Corrupted SQLite database detected. Re-creating clean database file...');
      try {
        if (db && typeof db.close === 'function') db.close();
        if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
      } catch (e) {
        console.error('Failed to remove corrupt db file:', e.message);
      }
      connectDb();
      await initDatabase(true);
    } else {
      console.error('Error initializing database tables:', error);
    }
  }
};

module.exports = {
  get db() { return db; },
  run,
  get,
  all,
  initDatabase,
};

