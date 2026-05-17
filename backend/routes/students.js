const express = require('express');
const router = express.Router();
const Student = require('../models/Student');
const User = require('../models/User');
const Attendance = require('../models/Attendance');
const Marks = require('../models/Marks');
const { auth, authorizeRole } = require('../middleware/authMiddleware');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// @route   GET /students
// @desc    Get all students (with optional branch & semester filtering)
// @access  Admin, Mentor
router.get('/', auth, authorizeRole('admin', 'mentor'), async (req, res) => {
    try {
        const { branch, semester, page = 1, limit = 20, search } = req.query;
        const filter = { isActive: true };
        
        if (branch) filter.branch = branch;
        if (semester) filter.semester = parseInt(semester);
        
        // Add search functionality
        let searchFilter = {};
        if (search) {
            searchFilter = {
                $or: [
                    { 'userId.name': { $regex: search, $options: 'i' } },
                    { 'userId.email': { $regex: search, $options: 'i' } },
                    { jntuNo: { $regex: search, $options: 'i' } }
                ]
            };
        }

        const skip = (page - 1) * limit;
        
        const students = await Student.find({ ...filter, ...searchFilter })
            .populate('userId', 'name email role profilePicture')
            .populate({
                path: 'mentorId',
                populate: { path: 'userId', select: 'name email' }
            })
            .sort({ 'userId.name': 1 })
            .skip(skip)
            .limit(parseInt(limit));

        const total = await Student.countDocuments({ ...filter, ...searchFilter });

        res.json({
            students,
            pagination: {
                current: parseInt(page),
                pages: Math.ceil(total / limit),
                total,
                limit: parseInt(limit)
            }
        });
    } catch (err) {
        console.error('Get students error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   GET /students/jntu/:jntuNo
// @desc    Get student by JNTU Number
// @access  Private
router.get('/jntu/:jntuNo', auth, async (req, res) => {
    try {
        const student = await Student.findOne({ 
            jntuNo: req.params.jntuNo.toUpperCase(),
            isActive: true 
        })
            .populate('userId', 'name email role profilePicture phone')
            .populate({
                path: 'mentorId',
                populate: { path: 'userId', select: 'name email department' }
            });

        if (!student) return res.status(404).json({ message: 'Student not found' });
        res.json(student);
    } catch (err) {
        console.error('Get student by JNTU error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   GET /students/my-profile
// @desc    Get current student's profile
// @access  Student
router.get('/my-profile', auth, authorizeRole('student'), async (req, res) => {
    try {
        const student = await Student.findOne({ 
            userId: req.user._id,
            isActive: true 
        })
            .populate('userId', 'name email role profilePicture phone address')
            .populate({
                path: 'mentorId',
                populate: { path: 'userId', select: 'name email department phone' }
            });

        if (!student) return res.status(404).json({ message: 'Student profile not found' });
        res.json(student);
    } catch (err) {
        console.error('Get student profile error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   POST /students
// @desc    Admin manually creating a student
// @access  Admin
router.post('/', auth, authorizeRole('admin'), async (req, res) => {
    try {
        console.log('Incoming Data:', req.body);
        console.log('Saving parentEmail:', req.body.parentEmail);
        const { userId, jntuNo, branch, semester, section, parentEmail } = req.body;

        // Validate required fields
        if (!userId || !jntuNo || !branch || !semester || !section) {
            return res.status(400).json({ message: 'All required fields must be provided' });
        }

        if (parentEmail !== undefined && parentEmail !== null && String(parentEmail).trim() !== '') {
            const normalizedParentEmail = String(parentEmail).trim().toLowerCase();
            if (!EMAIL_REGEX.test(normalizedParentEmail)) {
                return res.status(400).json({ message: 'Invalid parentEmail format' });
            }
        }

        // Verify user exists and is a student
        const user = await User.findById(userId);
        if (!user || user.role !== 'student') {
            return res.status(400).json({ message: 'Invalid User ID or User is not designated as student' });
        }

        // Check if student profile already exists
        const existingStudent = await Student.findOne({ userId });
        if (existingStudent) {
            return res.status(400).json({ message: 'Student profile already exists for this user' });
        }

        // Check if JNTU number is already taken
        const existingJntu = await Student.findOne({ jntuNo: jntuNo.toUpperCase() });
        if (existingJntu) {
            return res.status(400).json({ message: 'JNTU number already exists' });
        }

        const newStudent = new Student({ 
            userId, 
            jntuNo: jntuNo.toUpperCase(), 
            branch, 
            semester: parseInt(semester), 
            section: section.toUpperCase(),
            parentEmail: parentEmail !== undefined && parentEmail !== null && String(parentEmail).trim() !== ''
                ? String(parentEmail).trim().toLowerCase()
                : undefined
        });
        await newStudent.save();
        
        const populatedStudent = await Student.findById(newStudent._id)
            .populate('userId', 'name email role')
            .populate({
                path: 'mentorId',
                populate: { path: 'userId', select: 'name email' }
            });

        res.status(201).json(populatedStudent);
    } catch (err) {
        console.error('Create student error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   PUT /students/:id
// @desc    Update student details
// @access  Admin, Mentor (limited)
router.put('/:id', auth, authorizeRole('admin', 'mentor'), async (req, res) => {
    try {
        console.log('Incoming Data:', req.body);
        console.log('Saving parentEmail:', req.body.parentEmail);
        const student = await Student.findById(req.params.id);
        if (!student) return res.status(404).json({ message: 'Student not found' });

        // Mentors can only update their own students
        if (req.user.role === 'mentor' && student.mentorId?.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'You can only update your assigned students' });
        }

        // Admins can update everything, mentors have limited access
        const allowedFields = req.user.role === 'admin' 
            ? ['jntuNo', 'branch', 'semester', 'section', 'mentorId', 'isActive', 'parentEmail']
            : ['mentorId'];

        const updateData = {};
        let parentEmailValidationError = null;
        allowedFields.forEach(field => {
            if (req.body[field] !== undefined) {
                if (field === 'jntuNo') {
                    updateData[field] = req.body[field].toUpperCase();
                } else if (field === 'section') {
                    updateData[field] = req.body[field].toUpperCase();
                } else if (field === 'semester') {
                    updateData[field] = parseInt(req.body[field]);
                } else if (field === 'parentEmail') {
                    const value = req.body[field];
                    if (value === null || String(value).trim() === '') {
                        updateData[field] = '';
                    } else {
                        const normalized = String(value).trim().toLowerCase();
                        if (!EMAIL_REGEX.test(normalized)) {
                            parentEmailValidationError = 'Invalid parentEmail format';
                            return;
                        }
                        updateData[field] = normalized;
                    }
                } else {
                    updateData[field] = req.body[field];
                }
            }
        });

        if (parentEmailValidationError) {
            return res.status(400).json({ message: parentEmailValidationError });
        }

        const updatedStudent = await Student.findByIdAndUpdate(
            req.params.id,
            { $set: updateData },
            { new: true, runValidators: true }
        )
        .populate('userId', 'name email role')
        .populate({
            path: 'mentorId',
            populate: { path: 'userId', select: 'name email' }
        });

        res.json(updatedStudent);
    } catch (err) {
        console.error('Update student error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   DELETE /students/:id
// @desc    Delete student profile (soft delete)
// @access  Admin
router.delete('/:id', auth, authorizeRole('admin'), async (req, res) => {
    try {
        const student = await Student.findById(req.params.id);
        if (!student) return res.status(404).json({ message: 'Student not found' });

        // Soft delete - set isActive to false
        student.isActive = false;
        await student.save();

        // Also deactivate the user account
        await User.findByIdAndUpdate(student.userId, { isActive: false });

        res.json({ message: 'Student profile deactivated successfully' });
    } catch (err) {
        console.error('Delete student error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   GET /students/:id/attendance
// @desc    Get student attendance statistics
// @access  Admin, Mentor, Student (own)
router.get('/:id/attendance', auth, async (req, res) => {
    try {
        const studentId = req.params.id;
        
        // Check permissions
        if (req.user.role === 'student' && req.user._id.toString() !== studentId) {
            return res.status(403).json({ message: 'Access denied' });
        }

        const attendance = await Attendance.find({ studentId })
            .sort({ date: -1 })
            .limit(100);

        const stats = {
            total: attendance.length,
            present: attendance.filter(a => a.status === 'Present').length,
            absent: attendance.filter(a => a.status === 'Absent').length,
            late: attendance.filter(a => a.status === 'Late').length,
            leave: attendance.filter(a => a.status === 'Leave').length,
            percentage: attendance.length > 0 
                ? Math.round((attendance.filter(a => a.status === 'Present').length / attendance.length) * 100)
                : 0
        };

        res.json({ attendance, stats });
    } catch (err) {
        console.error('Get student attendance error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   GET /students/:id/marks
// @desc    Get student marks
// @access  Admin, Mentor, Student (own)
router.get('/:id/marks', auth, async (req, res) => {
    try {
        const studentId = req.params.id;
        const { semester } = req.query;
        
        // Check permissions
        if (req.user.role === 'student' && req.user._id.toString() !== studentId) {
            return res.status(403).json({ message: 'Access denied' });
        }

        const filter = { studentId };
        if (semester) filter.semester = parseInt(semester);

        const marks = await Marks.find(filter)
            .sort({ semester: 1, subject: 1, examType: 1 });

        // Calculate statistics
        const stats = {
            totalSubjects: new Set(marks.map(m => m.subject)).size,
            averageMarks: marks.length > 0 
                ? Math.round(marks.reduce((sum, m) => sum + m.total, 0) / marks.length)
                : 0,
            highestMark: marks.length > 0 ? Math.max(...marks.map(m => m.total)) : 0,
            lowestMark: marks.length > 0 ? Math.min(...marks.map(m => m.total)) : 0
        };

        res.json({ marks, stats });
    } catch (err) {
        console.error('Get student marks error:', err);
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
