# Mentor Connect - Folder Structure
.\venv\Scripts\python.exe app.py
.\venv\Scripts\python.exe abuse_detector.py
## Backend Structure

```
backend/
├── config/                    # Configuration files
│   └── database.js           # Database connection config
├── middleware/                 # Custom middleware
│   └── authMiddleware.js      # JWT authentication middleware
├── models/                    # Mongoose data models
│   ├── User.js               # User schema
│   ├── Student.js            # Student schema
│   ├── Mentor.js             # Mentor schema
│   ├── Attendance.js         # Attendance schema
│   ├── Marks.js              # Marks schema
│   ├── Performance.js        # Performance schema
│   ├── PreviousSemesterMarks.js
│   ├── FinalSemesterPrediction.js
│   ├── RiskGroup.js          # Risk group schema
│   ├── RiskGroupMember.js
│   ├── Message.js            # Direct messages
│   ├── Group.js              # Chat groups
│   ├── GroupMember.js
│   ├── GroupMessage.js
│   └── Resource.js            # File resources
├── routes/                    # API route handlers
│   ├── auth.js               # Authentication routes
│   ├── users.js              # User management (NEW)
│   ├── students.js           # Student management
│   ├── mentors.js            # Mentor management
│   ├── attendance.js         # Attendance tracking
│   ├── marks.js              # Marks management
│   ├── performance.js        # Performance analytics
│   ├── dashboard.js          # Dashboard analytics
│   ├── messages.js           # Direct messages
│   ├── groups.js             # Group messages
│   ├── resources.js          # File sharing
│   ├── video.js              # Video calling
│   └── ml.js                 # Machine learning
├── services/                  # Business logic services
│   └── mlService.js          # ML prediction service
├── sockets/                   # Socket.io handlers
│   └── socketHandler.js      # Real-time communication
├── scripts/                   # Utility scripts
│   └── createAdmin.js        # Create initial admin (NEW)
├── uploads/                   # File upload directory
│   └── resources/            # Uploaded files
├── .env.example              # Environment variables template
├── package.json              # Dependencies and scripts
├── server.js                 # Main server file
└── README.md                 # Backend documentation
```

## Frontend Structure

```
frontend/
├── public/                    # Static assets
│   ├── index.html
│   └── favicon.ico
├── src/
│   ├── components/            # React components
│   │   ├── admin/             # Admin components (NEW)
│   │   │   ├── AdminDashboard.jsx
│   │   │   └── UserManagement.jsx
│   │   ├── mentor/            # Mentor components
│   │   │   └── MentorDashboard.jsx
│   │   ├── student/           # Student components
│   │   │   └── StudentDashboard.jsx
│   │   ├── Login.jsx           # Login page (NEW)
│   │   └── ProtectedRoute.jsx  # Route protection (NEW)
│   ├── services/              # API services (NEW)
│   │   ├── authService.js     # Authentication service
│   │   └── userService.js     # User management service
│   ├── utils/                 # Utility functions
│   ├── App.jsx                 # Main app component (NEW)
│   ├── index.js               # App entry point
│   └── App.css                # Global styles
├── package.json               # Dependencies and scripts
└── README.md                 # Frontend documentation
```

## Key Files and Their Purpose

### Backend Files

#### Core Files
- `server.js` - Main Express server setup
- `package.json` - Dependencies and npm scripts
- `.env.example` - Environment variables template

#### Authentication & User Management
- `routes/auth.js` - Login, registration, password reset
- `routes/users.js` - Admin user management APIs (NEW)
- `middleware/authMiddleware.js` - JWT authentication
- `scripts/createAdmin.js` - Create initial admin account (NEW)

#### Data Models
- `models/User.js` - Base user schema with roles
- `models/Student.js` - Student academic profile
- `models/Mentor.js` - Mentor profile and assignments

#### Academic Management
- `routes/attendance.js` - Attendance tracking
- `routes/marks.js` - Marks entry and management
- `routes/performance.js` - Performance analytics

#### ML & Analytics
- `routes/ml.js` - Machine learning predictions
- `services/mlService.js` - ML prediction logic
- `routes/dashboard.js` - Analytics dashboards

#### Communication
- `sockets/socketHandler.js` - Real-time chat and video
- `routes/messages.js` - Direct messages
- `routes/groups.js` - Group messages

#### File Management
- `routes/resources.js` - File upload and sharing

### Frontend Files

#### Core Components
- `App.jsx` - Main app with routing (NEW)
- `Login.jsx` - Login page (NEW)
- `ProtectedRoute.jsx` - Route protection (NEW)

#### Admin Components
- `components/admin/AdminDashboard.jsx` - Admin dashboard (NEW)
- `components/admin/UserManagement.jsx` - User management (NEW)

#### Services
- `services/authService.js` - Authentication service (NEW)
- `services/userService.js` - User management service (NEW)

## API Endpoints

### Authentication
- `POST /auth/login` - User login
- `POST /auth/register` - User registration
- `GET /auth/me` - Get current user

### User Management (Admin Only)
- `POST /users/admin/create-mentor` - Create mentor
- `POST /users/admin/create-student` - Create student
- `GET /users/mentors` - Get all mentors
- `GET /users/students` - Get all students
- `PUT /users/:id` - Update user
- `DELETE /users/:id` - Delete user
- `GET /users/stats` - User statistics

### Academic Management
- `POST /attendance` - Mark attendance
- `GET /attendance/student/:id` - Get student attendance
- `POST /marks` - Enter marks
- `GET /marks/student/:id` - Get student marks

### Analytics
- `GET /dashboard/admin` - Admin dashboard
- `GET /dashboard/mentor/:id` - Mentor dashboard
- `GET /dashboard/student/:id` - Student dashboard

### ML Features
- `POST /ml/train` - Train ML model
- `POST /ml/predict/:id` - Predict student performance
- `POST /ml/risk-groups/create` - Create risk groups

## Environment Variables

### Backend (.env)
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/mentor_connect
JWT_SECRET=your_jwt_secret_key
FRONTEND_URL=http://localhost:3000
```

### Frontend (.env)
```env
REACT_APP_API_URL=http://localhost:5000
```

## Database Collections

### Core Collections
- `users` - User accounts and authentication
- `students` - Student academic profiles
- `mentors` - Mentor profiles
- `attendance` - Attendance records
- `marks` - Student marks
- `performance` - Performance analytics

### Communication Collections
- `messages` - Direct messages
- `groups` - Chat groups
- `groupmembers` - Group memberships
- `groupmessages` - Group messages

### ML Collections
- `previoussemestermarks` - Historical marks data
- `finalsemesterprediction` - ML predictions
- `riskgroups` - Risk assessment groups
- `riskgroupmembers` - Risk group memberships

### File Management
- `resources` - Shared files and documents

## Security Features

### Authentication
- JWT token-based authentication
- Password hashing with bcrypt
- Role-based access control
- Account lockout protection

### Data Protection
- Input validation and sanitization
- SQL injection prevention
- XSS protection
- CORS configuration

### Access Control
- Protected routes with middleware
- Role-based API access
- Soft delete for data integrity
- Audit trails

## Development Workflow

### Backend Development
1. Set up environment variables
2. Run `npm install` for dependencies
3. Create initial admin: `node scripts/createAdmin.js`
4. Start server: `npm start` or `npm run dev`

### Frontend Development
1. Set up environment variables
2. Run `npm install` for dependencies
3. Start development server: `npm start`
4. Login with admin credentials

### Database Setup
1. Install MongoDB locally or use MongoDB Atlas
2. Update MONGO_URI in .env file
3. Run initial admin creation script

## Deployment Considerations

### Backend Deployment
- Use environment variables for configuration
- Enable HTTPS in production
- Set up proper CORS origins
- Configure rate limiting
- Set up logging and monitoring

### Frontend Deployment
- Build for production: `npm run build`
- Configure API URL for production
- Enable HTTPS
- Set up proper routing

### Database Deployment
- Use MongoDB Atlas for production
- Set up proper indexes
- Configure backup strategy
- Monitor performance

This structure provides a solid foundation for the Mentor Connect application with clear separation of concerns, proper security measures, and scalable architecture.
