# Mentor Connect - Database Schema Documentation

## Overview
The Mentor Connect application uses MongoDB with Mongoose ODM. The database is designed to support role-based user management, academic tracking, and ML-powered performance prediction.

## Collections and Schemas

### 1. Users Collection
**Purpose**: Stores basic user information and authentication data

```javascript
{
  _id: ObjectId,
  name: String (required),
  email: String (required, unique),
  passwordHash: String (required),
  role: String (required, enum: ['admin', 'mentor', 'student']),
  isActive: Boolean (default: true),
  profilePicture: String,
  phone: String,
  address: String,
  dateOfBirth: Date,
  gender: String,
  emergencyContact: String,
  preferences: Object,
  isEmailVerified: Boolean (default: false),
  emailVerificationToken: String,
  passwordResetToken: String,
  passwordResetExpires: Date,
  loginAttempts: Number (default: 0),
  lockUntil: Date,
  lastLogin: Date,
  createdAt: Date,
  updatedAt: Date
}
```

### 2. Students Collection
**Purpose**: Stores student-specific academic information

```javascript
{
  _id: ObjectId,
  userId: ObjectId (ref: 'User', required, unique),
  jntuNo: String (required, unique),
  branch: String (required, enum: ['CSE', 'ECE', 'EEE', 'MECH', 'CIVIL', 'IT']),
  semester: Number (required, min: 1, max: 8),
  section: String (default: 'A'),
  mentorId: ObjectId (ref: 'Mentor'),
  attendancePercentage: Number (default: 0),
  isActive: Boolean (default: true),
  createdAt: Date,
  updatedAt: Date
}
```

### 3. Mentors Collection
**Purpose**: Stores mentor-specific information

```javascript
{
  _id: ObjectId,
  userId: ObjectId (ref: 'User', required, unique),
  department: String (required, enum: ['CSE', 'ECE', 'EEE', 'MECH', 'CIVIL', 'IT']),
  designation: String (default: 'Assistant Professor'),
  experience: Number (default: 0),
  maxStudents: Number (default: 30),
  currentStudents: Number (default: 0),
  isActive: Boolean (default: true),
  createdAt: Date,
  updatedAt: Date
}
```

### 4. Attendance Collection
**Purpose**: Tracks daily attendance records

```javascript
{
  _id: ObjectId,
  studentId: ObjectId (ref: 'Student', required),
  date: Date (required),
  status: String (required, enum: ['Present', 'Absent', 'Late', 'Leave']),
  branch: String (required),
  semester: Number (required),
  markedBy: ObjectId (ref: 'User'),
  remarks: String,
  createdAt: Date,
  updatedAt: Date
}
```

### 5. Marks Collection
**Purpose**: Stores student marks for various assessments

```javascript
{
  _id: ObjectId,
  studentId: ObjectId (ref: 'Student', required),
  subject: String (required),
  semester: Number (required),
  internalMarks: Number (required, min: 0, max: 50),
  externalMarks: Number (required, min: 0, max: 50),
  total: Number,
  grade: String (enum: ['O', 'A+', 'A', 'B+', 'B', 'C', 'F']),
  credits: Number (default: 4),
  examType: String (required, enum: ['MID1', 'MID2', 'FINAL', 'INTERNAL']),
  markedBy: ObjectId (ref: 'User'),
  createdAt: Date,
  updatedAt: Date
}
```

### 6. Performance Collection
**Purpose**: Stores student performance analytics and risk assessment

```javascript
{
  _id: ObjectId,
  studentId: ObjectId (ref: 'Student', required),
  semester: Number (required),
  attendancePercentage: Number (default: 0),
  avgMarks: Number (default: 0),
  gpa: Number (default: 0),
  riskLevel: String (required, enum: ['LOW', 'MEDIUM', 'HIGH']),
  predictedGrade: String,
  confidence: Number,
  modelVersion: String,
  features: Object,
  predictionDate: Date,
  isActual: Boolean (default: false),
  actualGPA: Number,
  lastUpdated: Date,
  createdAt: Date,
  updatedAt: Date
}
```

### 7. PreviousSemesterMarks Collection
**Purpose**: Historical marks data for ML training

```javascript
{
  _id: ObjectId,
  studentId: ObjectId (ref: 'Student', required),
  semester: Number (required),
  mid1: Number (required, min: 0, max: 30),
  mid2: Number (required, min: 0, max: 30),
  internal: Number (required, min: 0, max: 40),
  assignments: Number (default: 0),
  labMarks: Number (default: 0),
  total: Number,
  sgpa: Number (default: 0),
  credits: Number (default: 24),
  createdAt: Date,
  updatedAt: Date
}
```

### 8. FinalSemesterPrediction Collection
**Purpose**: ML predictions for student performance

```javascript
{
  _id: ObjectId,
  studentId: ObjectId (ref: 'Student', required),
  semester: Number (required),
  predictedFinalGPA: Number (required, min: 0, max: 10),
  riskLevel: String (required, enum: ['LOW', 'MEDIUM', 'HIGH']),
  predictionConfidence: Number (required, min: 0, max: 100),
  modelVersion: String,
  features: Object,
  predictionDate: Date,
  isActual: Boolean (default: false),
  actualGPA: Number,
  createdAt: Date,
  updatedAt: Date
}
```

### 9. RiskGroup Collection
**Purpose**: Groups for high-risk students

```javascript
{
  _id: ObjectId,
  groupName: String (required),
  description: String,
  riskLevel: String (required, enum: ['LOW', 'MEDIUM', 'HIGH']),
  mentorId: ObjectId (ref: 'Mentor'),
  department: String,
  semester: Number,
  clusterCenter: Object,
  interventionRequired: Boolean (default: false),
  interventionType: String,
  isActive: Boolean (default: true),
  studentCount: Number (default: 0),
  createdAt: Date,
  updatedAt: Date
}
```

### 10. RiskGroupMember Collection
**Purpose**: Links students to risk groups

```javascript
{
  _id: ObjectId,
  groupId: ObjectId (ref: 'RiskGroup', required),
  studentId: ObjectId (ref: 'Student', required),
  assignedDate: Date (default: Date.now),
  riskScore: Number,
  interventionStatus: String (enum: ['pending', 'in_progress', 'completed']),
  lastInterventionDate: Date,
  notes: String,
  isActive: Boolean (default: true),
  removedAt: Date,
  removedBy: ObjectId (ref: 'User'),
  createdAt: Date,
  updatedAt: Date
}
```

### 11. Messages Collection
**Purpose**: Direct messages between users

```javascript
{
  _id: ObjectId,
  senderId: ObjectId (ref: 'User', required),
  receiverId: ObjectId (ref: 'User', required),
  message: String (required),
  messageType: String (default: 'text', enum: ['text', 'file', 'image', 'voice']),
  fileUrl: String,
  fileName: String,
  fileSize: Number,
  isRead: Boolean (default: false),
  readAt: Date,
  isDeleted: Boolean (default: false),
  deletedAt: Date,
  editedAt: Date,
  createdAt: Date,
  updatedAt: Date
}
```

### 12. Groups Collection
**Purpose**: Chat groups

```javascript
{
  _id: ObjectId,
  name: String (required),
  description: String,
  createdBy: ObjectId (ref: 'User', required),
  groupType: String (enum: ['class', 'project', 'mentor_group', 'general']),
  department: String,
  semester: Number,
  isActive: Boolean (default: true),
  maxMembers: Number,
  lastActivity: Date,
  createdAt: Date,
  updatedAt: Date
}
```

### 13. GroupMember Collection
**Purpose**: Links users to groups

```javascript
{
  _id: ObjectId,
  groupId: ObjectId (ref: 'Group', required),
  userId: ObjectId (ref: 'User', required),
  role: String (default: 'member', enum: ['admin', 'member']),
  joinedAt: Date (default: Date.now),
  isActive: Boolean (default: true),
  leftAt: Date,
  lastReadAt: Date,
  unreadCount: Number (default: 0),
  createdAt: Date,
  updatedAt: Date
}
```

### 14. GroupMessage Collection
**Purpose**: Messages within groups

```javascript
{
  _id: ObjectId,
  groupId: ObjectId (ref: 'Group', required),
  senderId: ObjectId (ref: 'User', required),
  message: String (required),
  messageType: String (default: 'text', enum: ['text', 'file', 'image', 'voice']),
  fileUrl: String,
  fileName: String,
  fileSize: Number,
  replyTo: ObjectId (ref: 'GroupMessage'),
  isEdited: Boolean (default: false),
  editedAt: Date,
  isDeleted: Boolean (default: false),
  deletedAt: Date,
  readBy: [{
    userId: ObjectId (ref: 'User'),
    readAt: Date
  }],
  createdAt: Date,
  updatedAt: Date
}
```

### 15. Resources Collection
**Purpose**: Shared files and documents

```javascript
{
  _id: ObjectId,
  uploadedBy: ObjectId (ref: 'User', required),
  title: String (required),
  fileUrl: String (required),
  fileName: String (required),
  fileSize: Number (required),
  fileType: String (required),
  description: String,
  category: String (enum: ['notes', 'assignments', 'papers', 'videos', 'other']),
  subject: String,
  semester: Number,
  department: String,
  groupId: ObjectId (ref: 'Group'),
  tags: [String],
  downloadCount: Number (default: 0),
  isApproved: Boolean (default: false),
  approvedBy: ObjectId (ref: 'User'),
  visibility: String (enum: ['public', 'private', 'group', 'department']),
  createdAt: Date,
  updatedAt: Date
}
```

## Relationships and Indexes

### Key Relationships
- Users → Students (1:1)
- Users → Mentors (1:1)
- Students → Mentors (Many:1)
- Students → Attendance (1:Many)
- Students → Marks (1:Many)
- Students → Performance (1:Many)
- RiskGroups → RiskGroupMembers (1:Many)
- Groups → GroupMembers (1:Many)
- Groups → GroupMessages (1:Many)

### Important Indexes
- Users: email (unique), role
- Students: jntuNo (unique), userId (unique), mentorId
- Mentors: userId (unique), department
- Attendance: studentId, date (compound unique)
- Marks: studentId, subject, semester, examType (compound unique)
- Performance: studentId, semester (compound unique)
- Messages: senderId, receiverId, createdAt
- GroupMessages: groupId, createdAt

## Data Flow

### User Creation Flow
1. Create User document with role
2. Create role-specific profile (Student/Mentor)
3. Link User ID to profile

### Academic Data Flow
1. Attendance marked → Updates Student.attendancePercentage
2. Marks entered → Updates Performance.avgMarks and GPA
3. Performance data → ML predictions and risk assessment

### Communication Flow
1. Direct messages stored in Messages collection
2. Group messages stored in GroupMessage collection
3. Read receipts and delivery status tracked

## Security Considerations

### Password Security
- Passwords hashed using bcrypt (salt rounds: 10)
- Password reset tokens with expiration
- Account lockout after failed attempts

### Data Access
- Role-based access control implemented in middleware
- Soft deletes for data integrity
- Audit trails for important operations

## ML Integration

### Training Data
- PreviousSemesterMarks provides historical data
- Performance records provide current metrics
- Risk groups created from ML predictions

### Prediction Process
1. Collect features from previous marks
2. Apply Linear Regression model
3. Generate GPA predictions
4. Classify risk levels
5. Create intervention groups

## API Integration

### Authentication
- JWT tokens for API authentication
- Token expiration and refresh
- Role-based route protection

### Data Validation
- Mongoose schema validation
- Input sanitization
- Error handling and logging

This schema provides a comprehensive foundation for the Mentor Connect application, supporting all required features while maintaining data integrity and scalability.
