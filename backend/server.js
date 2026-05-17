require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);

// Enable CORS for Lovable React Frontend
const allowedOrigins = [
  process.env.FRONTEND_URL,
  'http://localhost:3000',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:8080',
  'http://localhost:8081',
  'http://localhost:8082',
  'http://127.0.0.1:8080',
  'http://127.0.0.1:8081',
  'http://127.0.0.1:8082'
].filter(Boolean);

// Enable CORS for all origins during development
app.use(cors({
  origin: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true
}));

app.use(express.json());

// Socket.io setup for Chat and Video Signaling
const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ['GET', 'POST'],
    credentials: true
  }
});

// Initialize Socket.IO with chat functionality
const { initializeSocket } = require('./socket/chatSocket');
initializeSocket(io);

// Make io available to routes
app.set('io', io);

// Health check route
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'OK', message: 'Mentor Connect Backend is running' });
});

// Import Routes
app.use('/auth', require('./routes/auth'));
app.use('/users', require('./routes/users'));
app.use('/students', require('./routes/students'));
app.use('/mentors', require('./routes/mentors'));
app.use('/allocations', require('./routes/allocations'));
app.use('/attendance', require('./routes/attendance'));
app.use('/marks', require('./routes/marks'));
app.use('/performance', require('./routes/performance'));
app.use('/dashboard', require('./routes/dashboard'));
app.use('/messages', require('./routes/messages'));
app.use('/groups', require('./routes/groups'));
app.use('/resources', require('./routes/resources'));
app.use('/video', require('./routes/video'));
app.use('/ml', require('./routes/ml'));
app.use('/api', require('./routes/friends'));
app.use('/api/chat', require('./routes/friendChat'));
app.use('/api/admin/performance', require('./routes/adminPerformance'));
app.use('/api/marks', require('./routes/adminMarks'));
app.use('/api/mentor', require('./routes/chat'));
app.use('/api/student', require('./routes/studentChat'));
app.use('/api/mentor', require('./routes/studentDetails'));
app.use('/api/abuse-logs', require('./routes/abuseLog'));
app.use('/api/notifications', require('./routes/notifications'));



// 404 handler - always return JSON (prevents HTML error page)
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Not Found', path: req.path });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: 'Internal Server Error', error: err.message });
});

const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/mentor_connect';

mongoose.connect(MONGO_URI)
  .then(() => {
    console.log('Connected to MongoDB');
    server.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error('MongoDB connection error:', err);
  });
