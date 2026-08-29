const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { get, run } = require('../config/database');
const { JWT_SECRET } = require('../middleware/authMiddleware');

const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password || typeof email !== 'string') {
      return res.status(400).json({ error: 'Valid candidate email or phone number and password are required' });
    }

    const cleanIdentifier = email.toLowerCase().trim();
    // Search candidate by Email OR Phone Number in SQLite database
    const user = await get(
      `SELECT * FROM users WHERE LOWER(email) = ? OR phone = ?`,
      [cleanIdentifier, cleanIdentifier]
    );

    if (!user) {
      return res.status(401).json({
        error: 'Candidate email or phone number is not registered in the backend database. Please register your account first!'
      });
    }

    if (!user.password_hash) {
      return res.status(401).json({ error: 'User account has invalid authentication credentials' });
    }

    const isValidPassword = await bcrypt.compare(password, user.password_hash);
    if (!isValidPassword) {
      return res.status(401).json({ error: 'Invalid password. Please check your credentials.' });
    }

    const token = jwt.sign(
      { id: user.id, name: user.name, phone: user.phone, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: '12h' }
    );

    res.json({
      message: 'Candidate login successful',
      token,
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: error.message || 'Internal server error during login' });
  }
};

const register = async (req, res) => {
  try {
    const { name, phone, email, password } = req.body;

    if (!name || !phone || !email || !password) {
      return res.status(400).json({ error: 'Name, mobile/phone number, email, and password are required' });
    }

    if (password.length < 4) {
      return res.status(400).json({ error: 'Password must be at least 4 characters long' });
    }

    const cleanEmail = email.toLowerCase().trim();
    const cleanPhone = phone.trim();

    const existingUser = await get(`SELECT id FROM users WHERE LOWER(email) = ? OR phone = ?`, [cleanEmail, cleanPhone]);
    if (existingUser) {
      return res.status(400).json({ error: 'A candidate with this email address or phone number already exists' });
    }

    const password_hash = await bcrypt.hash(password, 10);
    const result = await run(
      `INSERT INTO users (name, phone, email, password_hash, role) VALUES (?, ?, ?, ?, ?)`,
      [name.trim(), cleanPhone, cleanEmail, password_hash, 'student']
    );

    const user = {
      id: result.lastID,
      name: name.trim(),
      phone: cleanPhone,
      email: cleanEmail,
      role: 'student'
    };

    const token = jwt.sign(
      { id: user.id, name: user.name, phone: user.phone, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: '12h' }
    );

    res.status(201).json({
      message: 'Candidate registration saved successfully to database',
      token,
      user
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Internal server error during registration' });
  }
};

const getMe = async (req, res) => {
  try {
    const user = await get(`SELECT id, name, phone, email, role, created_at FROM users WHERE id = ?`, [req.user.id]);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json({ user });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch user profile' });
  }
};

const guestLogin = async (req, res) => {
  try {
    const { name, email } = req.body;
    if (!name || !email) {
      return res.status(400).json({ error: 'Candidate Name and Email are required to enter assessment' });
    }

    const cleanEmail = email.toLowerCase().trim();
    let user = await get(`SELECT * FROM users WHERE email = ?`, [cleanEmail]);

    if (!user) {
      const passwordHash = await bcrypt.hash('candidate123', 10);
      const result = await run(
        `INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)`,
        [name.trim(), cleanEmail, passwordHash, 'student']
      );
      user = { id: result.lastID, name: name.trim(), email: cleanEmail, role: 'student' };
    }

    const token = jwt.sign(
      { id: user.id, name: user.name, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: '12h' }
    );

    res.json({
      message: 'Candidate authentication successful',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Guest candidate login error:', error);
    res.status(500).json({ error: 'Failed to process candidate login' });
  }
};

module.exports = {
  login,
  register,
  getMe,
  guestLogin
};

