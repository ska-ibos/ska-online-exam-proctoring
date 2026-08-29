const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');

const { initDatabase } = require('./config/database');
const seedData = require('./utils/seedData');
const initProctorSocket = require('./sockets/proctorSocket');

const authRoutes = require('./routes/authRoutes');
const examRoutes = require('./routes/examRoutes');
const attemptRoutes = require('./routes/attemptRoutes');
const adminRoutes = require('./routes/adminRoutes');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE']
  }
});

// Middleware
app.use(cors());
app.use(express.json());

// Attach io instance to req for controllers
app.use((req, res, next) => {
  req.io = io;
  next();
});

// Socket initialization
initProctorSocket(io);

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/exams', examRoutes);
app.use('/api/attempts', attemptRoutes);
app.use('/api/admin', adminRoutes);

// Healthcheck
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// JSON 404 Handler for API routes
app.use('/api', (req, res) => {
  res.status(404).json({ error: `API route not found: ${req.method} ${req.originalUrl}` });
});

// JSON Global Error Handler
app.use((err, req, res, next) => {
  console.error('Unhandled API Server Error:', err);
  res.status(err.status || 500).json({ error: err.message || 'Internal Server Error' });
});

const PORT = process.env.PORT || 5000;

// Initialize Database & Boot Server
const startServer = async () => {
  try {
    await initDatabase();
    await seedData();

    server.listen(PORT, '0.0.0.0', () => {
      console.log(`====================================================`);
      console.log(`Online Examination System Backend Running on Port ${PORT}`);
      console.log(`API Base URL: http://0.0.0.0:${PORT}/api`);
      console.log(`====================================================`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
  }
};

startServer();
