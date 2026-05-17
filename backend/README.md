# College Mentor Connect - Backend

A comprehensive, production-ready Node.js backend for the College Mentor Connect application. This backend provides complete REST APIs with JWT authentication, role-based access control, real-time chat, video calling, ML-powered performance prediction, and comprehensive analytics.

## 🚀 Features

- **Authentication & Authorization**: JWT-based auth with role-based access control (Admin, Mentor, Student)
- **User Management**: Complete CRUD operations for students and mentors
- **Attendance System**: Bulk and individual attendance tracking with automatic performance updates
- **Marks Management**: Comprehensive marks entry with auto-grade calculation and GPA tracking
- **ML Performance Prediction**: Machine learning models for student performance prediction and risk analysis
- **Real-time Communication**: Socket.io powered chat and WebRTC video calling
- **Resource Sharing**: File upload system with categorization and access control
- **Analytics Dashboard**: Comprehensive analytics for all user roles
- **Risk Management**: Automated risk grouping and intervention tracking

## 🛠️ Tech Stack

- **Backend**: Node.js, Express.js
- **Database**: MongoDB with Mongoose ODM
- **Authentication**: JWT (JSON Web Tokens)
- **Real-time**: Socket.io
- **File Upload**: Multer
- **Machine Learning**: ml-regression, simple-statistics
- **Validation**: Built-in Mongoose validation

## 📋 Prerequisites

- Node.js (v18+)
- MongoDB (local or Atlas)
- npm or yarn

## 🚀 Quick Start

1. **Clone and Navigate**
   ```bash
   cd backend
   ```

2. **Install Dependencies**
   ```bash
   npm install
   ```

3. **Environment Setup**
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

4. **Start Development Server**
   ```bash
   npm run dev
   # or
   npm start
   ```

5. **Server is running on**: `http://localhost:5000`

## ⚙️ Environment Variables

Create a `.env` file with the following variables:

```env
# Server Configuration
PORT=5000
NODE_ENV=development

# Database Configuration
MONGO_URI=mongodb://127.0.0.1:27017/mentor_connect

# JWT Configuration
JWT_SECRET=your_super_secret_jwt_key_here_change_in_production

# CORS Configuration
FRONTEND_URL=http://localhost:3000

# File Upload Configuration
MAX_FILE_SIZE=52428800
UPLOAD_DIR=./uploads

# Email Configuration (Optional)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_app_password

# Redis Configuration (Optional - for caching)
REDIS_URL=redis://localhost:6379

# Logging Configuration
LOG_LEVEL=info
LOG_FILE=./logs/app.log

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100

# Session Configuration
SESSION_SECRET=your_session_secret_here
SESSION_MAX_AGE=86400000

# ML Model Configuration
ML_MODEL_VERSION=v1.0
ML_RETRAIN_THRESHOLD=10
```

## 🗄️ Database Schema

### Core Collections

#### Users
```javascript
{
  name: String,
  email: String,
  passwordHash: String,
  role: ['admin', 'mentor', 'student'],
  isActive: Boolean,
  profilePicture: String,
  phone: String,
  address: String,
  // ... additional fields
}
```

#### Students
```javascript
{
  userId: ObjectId,
  jntuNo: String, // unique
  branch: ['CSE', 'ECE', 'EEE', 'MECH', 'CIVIL', 'IT'],
  semester: Number,
  section: String,
  mentorId: ObjectId,
  attendancePercentage: Number,
  isActive: Boolean
}
```

#### Mentors
```javascript
{
  userId: ObjectId,
  department: ['CSE', 'ECE', 'EEE', 'MECH', 'CIVIL', 'IT'],
  maxStudents: Number,
  currentStudents: Number,
  designation: String,
  experience: Number,
  isActive: Boolean
}
```

#### Attendance
```javascript
{
  studentId: ObjectId,
  date: Date,
  status: ['Present', 'Absent', 'Late', 'Leave'],
  branch: String,
  semester: Number,
  markedBy: ObjectId,
  remarks: String
}
```

#### Marks
```javascript
{
  studentId: ObjectId,
  subject: String,
  semester: Number,
  internalMarks: Number,
  externalMarks: Number,
  total: Number,
  grade: ['O', 'A+', 'A', 'B+', 'B', 'C', 'F'],
  credits: Number,
  examType: ['MID1', 'MID2', 'FINAL', 'INTERNAL'],
  markedBy: ObjectId
}
```

#### Performance
```javascript
{
  studentId: ObjectId,
  semester: Number,
  attendancePercentage: Number,
  avgMarks: Number,
  gpa: Number,
  riskLevel: ['LOW', 'MEDIUM', 'HIGH'],
  predictedGrade: String,
  confidence: Number
}
```

#### ML Prediction Models
```javascript
// PreviousSemesterMarks
{
  studentId: ObjectId,
  semester: Number,
  mid1: Number,
  mid2: Number,
  internal: Number,
  assignments: Number,
  labMarks: Number,
  total: Number,
  sgpa: Number
}

// FinalSemesterPrediction
{
  studentId: ObjectId,
  semester: Number,
  predictedFinalGPA: Number,
  riskLevel: ['LOW', 'MEDIUM', 'HIGH'],
  predictionConfidence: Number,
  features: Object,
  modelVersion: String
}
```

#### Communication
```javascript
// Messages (Direct)
{
  senderId: ObjectId,
  receiverId: ObjectId,
  message: String,
  messageType: ['text', 'file', 'image', 'voice'],
  fileUrl: String,
  isRead: Boolean,
  readAt: Date
}

// Groups
{
  name: String,
  description: String,
  createdBy: ObjectId,
  groupType: ['class', 'project', 'mentor_group', 'general'],
  department: String,
  semester: Number,
  isActive: Boolean
}
```

#### Resources
```javascript
{
  uploadedBy: ObjectId,
  title: String,
  fileUrl: String,
  fileName: String,
  fileSize: Number,
  fileType: String,
  description: String,
  category: ['notes', 'assignments', 'papers', 'videos', 'other'],
  subject: String,
  semester: Number,
  department: String,
  visibility: ['public', 'private', 'group', 'department'],
  tags: [String],
  downloadCount: Number,
  isApproved: Boolean
}
```

## 📡 API Documentation

### Authentication Endpoints

#### POST /auth/register
Register a new user with role-specific profile data.

**Request Body:**
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "password123",
  "role": "student",
  "jntuNo": "22BT1A1234",
  "branch": "CSE",
  "semester": 3,
  "section": "A"
}
```

#### POST /auth/login
Authenticate user and return JWT token.

**Request Body:**
```json
{
  "email": "john@example.com",
  "password": "password123"
}
```

**Response:**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "64f8a1b2c3d4e5f6",
    "name": "John Doe",
    "email": "john@example.com",
    "role": "student"
  }
}
```

#### GET /auth/me
Get current user profile with role-specific data.

**Headers:** `Authorization: Bearer <token>`

### Student Management

#### GET /students
Get all students with filtering and pagination.

**Query Parameters:**
- `branch`: Filter by branch
- `semester`: Filter by semester
- `page`: Page number (default: 1)
- `limit`: Items per page (default: 20)
- `search`: Search by name, email, or JNTU number

#### GET /students/jntu/:jntuNo
Get student by JNTU number.

#### GET /students/my-profile
Get current student's complete profile.

#### POST /students
Create new student (Admin only).

#### PUT /students/:id
Update student details.

#### DELETE /students/:id
Soft delete student (Admin only).

### Mentor Management

#### GET /mentors
Get all mentors with filtering.

#### GET /mentors/my-profile
Get current mentor's profile with student count.

#### GET /mentors/:id/students
Get all students assigned to a mentor.

### Attendance System

#### POST /attendance
Record attendance for a student.

**Request Body:**
```json
{
  "studentId": "64f8a1b2c3d4e5f6",
  "date": "2024-01-15",
  "status": "Present",
  "branch": "CSE",
  "semester": 3,
  "remarks": "On time"
}
```

#### POST /attendance/bulk
Bulk attendance marking for multiple students.

#### GET /attendance/student/:studentId
Get attendance history for a student.

### Marks Management

#### POST /marks
Enter marks for a student.

**Request Body:**
```json
{
  "studentId": "64f8a1b2c3d4e5f6",
  "subject": "Data Structures",
  "internalMarks": 25,
  "externalMarks": 35,
  "semester": 3,
  "examType": "MID1",
  "credits": 4
}
```

#### GET /marks/student/:studentId
Get marks history for a student.

### ML Prediction System

#### POST /ml/train
Train the ML model using historical data (Admin only).

#### POST /ml/marks/previous
Store previous semester marks for ML training.

#### POST /ml/predict/:studentId
Predict GPA for a specific student.

#### GET /ml/predictions/mentor/:mentorId
Get all predictions for mentor's students.

#### POST /ml/risk-groups/create
Create risk groups for high-risk students.

### Dashboard Analytics

#### GET /dashboard/admin
Comprehensive system-wide analytics.

#### GET /dashboard/mentor/:mentorId
Mentor-specific analytics and student performance.

#### GET /dashboard/student/:studentId
Student-specific performance overview.

#### GET /dashboard/stats/overview
Quick overview stats for current user.

### Communication

#### GET /messages/:user1/:user2
Get direct message history between two users.

#### GET /groups/user/:userId
Get user's groups.

#### POST /groups
Create a new group.

### Resource Sharing

#### POST /resources
Upload a new resource (file upload).

#### GET /resources
Get resources with filtering and search.

#### GET /resources/:id
Download a specific resource.

#### GET /resources/stats
Get resource statistics.

## 🔌 WebSocket Events

### Connection and Authentication

```javascript
// Connect to socket
const socket = io('http://localhost:5000');

// Authenticate
socket.emit('authenticate', {
  token: 'your-jwt-token',
  userId: 'user-id'
});

// Listen for authentication result
socket.on('authenticated', (data) => {
  console.log('Authenticated as:', data.user);
});
```

### Direct Messaging

```javascript
// Send direct message
socket.emit('send-direct-message', {
  senderId: 'user1',
  receiverId: 'user2',
  message: 'Hello there!',
  messageType: 'text'
});

// Listen for messages
socket.on('receive-direct-message', (message) => {
  console.log('New message:', message);
});
```

### Group Messaging

```javascript
// Join group
socket.emit('join-group', {
  groupId: 'group-id',
  userId: 'user-id'
});

// Send group message
socket.emit('send-group-message', {
  groupId: 'group-id',
  senderId: 'user-id',
  message: 'Hello group!',
  messageType: 'text'
});
```

### Video Calling

```javascript
// Create video room
socket.emit('create-video-room', {
  userId: 'user-id',
  isGroup: false
});

// Join existing room
socket.emit('join-video-room', {
  roomId: 'room-id',
  userId: 'user-id'
});

// WebRTC signaling
socket.emit('video-offer', {
  targetUserId: 'target-user',
  offer: rtcOffer
});
```

## 💻 Frontend Integration

### Axios Configuration

```javascript
import axios from 'axios';

const api = axios.create({
  baseURL: 'http://localhost:5000',
});

// Request interceptor for JWT
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);
```

### Example API Calls

```javascript
// Login
export const login = async (email, password) => {
  const response = await api.post('/auth/login', { email, password });
  localStorage.setItem('token', response.data.token);
  return response.data;
};

// Get student performance
export const getStudentPerformance = async (studentId) => {
  const response = await api.get(`/performance/student/${studentId}`);
  return response.data;
};

// Upload resource
export const uploadResource = async (formData) => {
  const response = await api.post('/resources', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
  return response.data;
};

// Get dashboard stats
export const getDashboardStats = async () => {
  const response = await api.get('/dashboard/stats/overview');
  return response.data;
};
```

### Socket.io Client Setup

```javascript
import io from 'socket.io-client';

class ChatService {
  constructor() {
    this.socket = null;
    this.connected = false;
  }

  connect(token, userId) {
    this.socket = io('http://localhost:5000');
    
    this.socket.emit('authenticate', { token, userId });
    
    this.socket.on('authenticated', () => {
      this.connected = true;
    });
    
    this.socket.on('receive-direct-message', (message) => {
      // Handle incoming messages
    });
    
    this.socket.on('receive-group-message', (message) => {
      // Handle group messages
    });
  }

  sendDirectMessage(senderId, receiverId, message) {
    this.socket.emit('send-direct-message', {
      senderId,
      receiverId,
      message,
      messageType: 'text'
    });
  }
}

export default new ChatService();
```

## 🤖 Machine Learning Features

### Performance Prediction

The system uses Linear Regression to predict student performance based on:
- Previous semester marks (mid1, mid2, internal)
- Attendance percentage
- Historical GPA

### Risk Analysis

Students are automatically categorized into risk levels:
- **HIGH**: Predicted GPA < 6.0
- **MEDIUM**: Predicted GPA 6.0-7.0
- **LOW**: Predicted GPA > 7.0

### Risk Grouping

High-risk students are automatically clustered using K-means algorithm based on:
- Predicted GPA
- Attendance percentage
- Average marks

## 🔧 Development

### Project Structure

```
backend/
├── config/           # Configuration files
├── controllers/       # Route controllers
├── middleware/        # Custom middleware
├── models/           # Mongoose models
├── routes/           # API routes
├── services/         # Business logic services
├── sockets/          # Socket.io handlers
├── uploads/          # File upload directory
├── .env.example      # Environment variables template
├── package.json      # Dependencies
└── server.js         # Main server file
```

### Running Tests

```bash
npm test
```

### Development Mode

```bash
npm run dev
```

### Production Build

```bash
npm start
```

## 📊 Monitoring and Logging

### Logging Levels

- `error`: Error messages
- `warn`: Warning messages
- `info`: Informational messages
- `debug`: Debug messages

### Health Check

```bash
GET /health
```

Returns server status and database connection.

## 🔒 Security Features

- JWT-based authentication
- Role-based access control
- Input validation and sanitization
- Rate limiting
- File upload restrictions
- CORS configuration
- Password hashing with bcrypt

## 📈 Scalability Considerations

- Database indexing for performance
- Pagination for large datasets
- Caching strategies (Redis optional)
- Connection pooling
- Load balancing ready

## 🚀 Deployment

### Environment Setup

1. Set production environment variables
2. Configure MongoDB connection
3. Set up reverse proxy (nginx/Apache)
4. Configure SSL certificates
5. Set up monitoring and logging

### Docker Deployment

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 5000
CMD ["npm", "start"]
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📝 License

This project is licensed under the ISC License.

## 🆘 Support

For support and questions, please open an issue in the repository.

---

**Base API URL**: `http://localhost:5000`
**Documentation**: This README
**API Endpoints**: See sections above
**WebSocket Events**: See Socket.io section
