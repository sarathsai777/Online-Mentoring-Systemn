const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const User = require('../models/User');
const Student = require('../models/Student');
const Mentor = require('../models/Mentor');
const { auth, authorizeRole } = require('../middleware/authMiddleware');

const VALID_DEPARTMENTS = ['CSE', 'ECE', 'EEE', 'MECH', 'CIVIL', 'IT'];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeDepartment(value) {
    if (value == null || typeof value !== 'string') return null;
    const upper = value.trim().toUpperCase();
    return VALID_DEPARTMENTS.includes(upper) ? upper : null;
}

// @route   PUT /users/admin/unlock/:userId
// @desc    Admin override: unlock a user account (reset login lock)
// @access  Admin only
router.put('/admin/unlock/:userId', auth, authorizeRole('admin'), async (req, res) => {
    try {
        const user = await User.findById(req.params.userId);
        if (!user) return res.status(404).json({ message: 'User not found' });

        user.loginAttempts = 0;
        user.lockUntil = undefined;
        await user.save();

        res.json({
            message: 'Account unlocked successfully',
            userId: user._id,
            email: user.email
        });
    } catch (err) {
        console.error('Unlock user error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   POST /users/admin/create-mentor
// @desc    Create a new mentor (Admin only)
// @access  Admin
router.post('/admin/create-mentor', auth, authorizeRole('admin'), async (req, res) => {
    try {
        const { name, email, department, password, designation, experience, maxStudents } = req.body;

        const trimmedName = name != null ? String(name).trim() : '';
        const trimmedEmail = email != null ? String(email).trim().toLowerCase() : '';

        if (!trimmedName || !trimmedEmail || !password) {
            return res.status(400).json({
                message: 'Name, email, and password are required',
                fields: {
                    name: !trimmedName ? 'Name is required' : undefined,
                    email: !trimmedEmail ? 'Email is required' : undefined,
                    password: !password ? 'Password is required' : undefined
                }
            });
        }

        const normalizedDept = normalizeDepartment(department);
        if (!normalizedDept) {
            return res.status(400).json({
                message: `Invalid department. Allowed values: ${VALID_DEPARTMENTS.join(', ')}`,
                field: 'department',
                allowed: VALID_DEPARTMENTS
            });
        }

        const existingUser = await User.findOne({ email: trimmedEmail });
        if (existingUser) {
            return res.status(400).json({
                message: 'User with this email already exists',
                field: 'email'
            });
        }

        const salt = await bcrypt.genSalt(10);
        const passwordHash = await bcrypt.hash(password, salt);

        const user = new User({
            name: trimmedName,
            email: trimmedEmail,
            passwordHash,
            role: 'mentor',
            isActive: true,
            isEmailVerified: true
        });

        await user.save();

        const mentor = new Mentor({
            userId: user._id,
            department: normalizedDept,
            designation: (designation && String(designation).trim()) || 'Assistant Professor',
            experience: Math.max(0, parseInt(experience, 10) || 0),
            maxStudents: Math.min(50, Math.max(1, parseInt(maxStudents, 10) || 30)),
            currentStudents: 0,
            isActive: true
        });

        await mentor.save();

        const userResponse = {
            id: user._id,
            name: user.name,
            email: user.email,
            role: user.role,
            isActive: user.isActive,
            createdAt: user.createdAt
        };

        res.status(201).json({
            message: 'Mentor created successfully',
            user: userResponse,
            mentor: {
                _id: mentor._id,
                department: mentor.department,
                designation: mentor.designation,
                experience: mentor.experience,
                maxStudents: mentor.maxStudents
            }
        });

    } catch (err) {
        console.error('Create mentor error:', err);

        if (err.name === 'ValidationError') {
            const errors = Object.entries(err.errors || {}).map(([path, e]) => ({
                field: path,
                message: e.message
            }));
            return res.status(400).json({
                message: 'Validation failed',
                errors
            });
        }

        res.status(500).json({
            message: 'Failed to create mentor',
            error: process.env.NODE_ENV === 'development' ? err.message : undefined
        });
    }
});

// @route   POST /users/admin/create-student
// @desc    Create a new student (Admin only)
// @access  Admin
router.post('/admin/create-student', auth, authorizeRole('admin'), async (req, res) => {
    try {
        console.log('Incoming Data:', req.body);
        console.log('Saving parentEmail:', req.body.parentEmail);
        const { name, email, jntuNo, branch, semester, section, password, mentorId, parentEmail } = req.body;

        const trimmedName = name != null ? String(name).trim() : '';
        const trimmedEmail = email != null ? String(email).trim().toLowerCase() : '';
        const trimmedJntu = jntuNo != null ? String(jntuNo).trim().toUpperCase() : '';

        if (!trimmedName || !trimmedEmail || !trimmedJntu || !semester || !password) {
            return res.status(400).json({
                message: 'Name, email, JNTU No, semester, and password are required',
                fields: {
                    name: !trimmedName ? 'Name is required' : undefined,
                    email: !trimmedEmail ? 'Email is required' : undefined,
                    jntuNo: !trimmedJntu ? 'JNTU No is required' : undefined,
                    semester: !semester ? 'Semester is required' : undefined,
                    password: !password ? 'Password is required' : undefined
                }
            });
        }

        let normalizedParentEmail;
        if (parentEmail !== undefined && parentEmail !== null && String(parentEmail).trim() !== '') {
            normalizedParentEmail = String(parentEmail).trim().toLowerCase();
            if (!EMAIL_REGEX.test(normalizedParentEmail)) {
                return res.status(400).json({
                    message: 'Invalid parentEmail format',
                    field: 'parentEmail'
                });
            }
        }

        const normalizedBranch = normalizeDepartment(branch);
        if (!normalizedBranch) {
            return res.status(400).json({
                message: `Invalid branch. Allowed values: ${VALID_DEPARTMENTS.join(', ')}`,
                field: 'branch',
                allowed: VALID_DEPARTMENTS
            });
        }

        const existingUser = await User.findOne({ email: trimmedEmail });
        if (existingUser) {
            return res.status(400).json({
                message: 'User with this email already exists',
                field: 'email'
            });
        }

        const existingStudent = await Student.findOne({ jntuNo: trimmedJntu });
        if (existingStudent) {
            return res.status(400).json({
                message: 'Student with this JNTU number already exists',
                field: 'jntuNo'
            });
        }

        const salt = await bcrypt.genSalt(10);
        const passwordHash = await bcrypt.hash(password, salt);

        const user = new User({
            name: trimmedName,
            email: trimmedEmail,
            passwordHash,
            role: 'student',
            isActive: true,
            isEmailVerified: true
        });

        await user.save();

        const student = new Student({
            userId: user._id,
            jntuNo: trimmedJntu,
            branch: normalizedBranch,
            semester: parseInt(semester, 10),
            section: (section && String(section).trim().toUpperCase()) || 'A',
            parentEmail: normalizedParentEmail,
            mentorId: mentorId || null,
            attendancePercentage: 0,
            isActive: true
        });

        await student.save();

        // Update mentor's student count if mentor is assigned
        if (mentorId) {
            await Mentor.findByIdAndUpdate(mentorId, {
                $inc: { currentStudents: 1 }
            });
        }

        // Return user without password
        const userResponse = {
            id: user._id,
            name: user.name,
            email: user.email,
            role: user.role,
            isActive: user.isActive,
            createdAt: user.createdAt
        };

        res.status(201).json({
            message: 'Student created successfully',
            user: userResponse,
            student
        });

    } catch (err) {
        console.error('Create student error:', err);
        if (err.name === 'ValidationError') {
            const errors = Object.entries(err.errors || {}).map(([path, e]) => ({
                field: path,
                message: e.message
            }));
            return res.status(400).json({ message: 'Validation failed', errors });
        }
        res.status(500).json({
            message: 'Failed to create student',
            error: process.env.NODE_ENV === 'development' ? err.message : undefined
        });
    }
});

// @route   GET /users/mentors
// @desc    Get all mentors (Admin only)
// @access  Admin
router.get('/mentors', auth, authorizeRole('admin'), async (req, res) => {
    try {
        const { page = 1, limit = 20, search, department } = req.query;

        let filter = { isActive: true };
        
        if (department) filter.department = department;
        
        // Search functionality
        if (search) {
            filter.$or = [
                { 'userId.name': { $regex: search, $options: 'i' } },
                { 'userId.email': { $regex: search, $options: 'i' } },
                { designation: { $regex: search, $options: 'i' } }
            ];
        }

        const skip = (page - 1) * limit;

        const mentors = await Mentor.find(filter)
            .populate('userId', 'name email role profilePicture phone isActive createdAt')
            .sort({ 'userId.name': 1 })
            .skip(skip)
            .limit(parseInt(limit));

        // Get student count for each mentor by actual query
        const mentorsWithCounts = await Promise.all(
            mentors.map(async (mentor) => {
                const studentCount = await Student.countDocuments({ 
                    mentorId: mentor._id, 
                    isActive: true 
                });
                
                // Also update the cached count in the mentor document if it's different
                if (mentor.currentStudents !== studentCount) {
                    await Mentor.findByIdAndUpdate(mentor._id, { currentStudents: studentCount });
                }

                return {
                    ...mentor.toObject(),
                    currentStudents: studentCount
                };
            })
        );

        const total = await Mentor.countDocuments(filter);

        res.json({
            mentors: mentorsWithCounts,
            pagination: {
                current: parseInt(page),
                pages: Math.ceil(total / limit),
                total,
                limit: parseInt(limit)
            }
        });

    } catch (err) {
        console.error('Get mentors error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   GET /users/students
// @desc    Get all students (Admin only)
// @access  Admin
router.get('/students', auth, authorizeRole('admin'), async (req, res) => {
    try {
        const { page = 1, limit = 20, search, branch, semester, mentorId } = req.query;

        let filter = { isActive: true };
        
        if (branch) filter.branch = branch;
        if (semester) filter.semester = parseInt(semester);
        if (mentorId) filter.mentorId = mentorId;
        
        // Search functionality
        if (search) {
            filter.$or = [
                { 'userId.name': { $regex: search, $options: 'i' } },
                { 'userId.email': { $regex: search, $options: 'i' } },
                { jntuNo: { $regex: search, $options: 'i' } }
            ];
        }

        const skip = (page - 1) * limit;

        const students = await Student.find(filter)
            .populate('userId', 'name email role profilePicture phone isActive createdAt')
            .populate({
                path: 'mentorId',
                model: 'Mentor',
                populate: {
                    path: 'userId',
                    model: 'User',
                    select: 'name email'
                }
            })
            .sort({ 'userId.name': 1 })
            .skip(skip)
            .limit(parseInt(limit));

        const total = await Student.countDocuments(filter);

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

// @route   PUT /users/:id
// @desc    Update user (Admin only)
// @access  Admin
router.put('/:id', auth, authorizeRole('admin'), async (req, res) => {
    try {
        const { name, email, isActive } = req.body;
        console.log('Incoming Data:', req.body);
        console.log('Saving parentEmail:', req.body.parentEmail);
        const userId = req.params.id;

        // Find user
        const user = await User.findById(userId);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        // Check if email is being changed and if it's already taken
        if (email && email !== user.email) {
            const existingUser = await User.findOne({ email });
            if (existingUser) {
                return res.status(400).json({ message: 'Email already exists' });
            }
        }

        // Update user
        if (name) user.name = name;
        if (email) user.email = email;
        if (isActive !== undefined) user.isActive = isActive;

        await user.save();

        // Update role-specific profile if needed
        if (user.role === 'mentor') {
            const mentor = await Mentor.findOne({ userId });
            if (mentor) {
                const { department, designation, experience, maxStudents } = req.body;
                if (department) mentor.department = department;
                if (designation) mentor.designation = designation;
                if (experience !== undefined) mentor.experience = experience;
                if (maxStudents) mentor.maxStudents = maxStudents;
                await mentor.save();
            }
        } else if (user.role === 'student') {
            const student = await Student.findOne({ userId });
            if (student) {
                const { branch, semester, section, mentorId, parentEmail } = req.body;
                if (branch) student.branch = branch;
                if (semester) student.semester = parseInt(semester);
                if (section) student.section = section;
                if (parentEmail !== undefined) {
                    if (parentEmail === null || String(parentEmail).trim() === '') {
                        student.parentEmail = '';
                    } else {
                        const normalizedParentEmail = String(parentEmail).trim().toLowerCase();
                        if (!EMAIL_REGEX.test(normalizedParentEmail)) {
                            return res.status(400).json({ message: 'Invalid parentEmail format', field: 'parentEmail' });
                        }
                        student.parentEmail = normalizedParentEmail;
                    }
                }
                if (mentorId !== undefined) {
                    // Update old mentor count
                    if (student.mentorId) {
                        await Mentor.findByIdAndUpdate(student.mentorId, {
                            $inc: { currentStudents: -1 }
                        });
                    }
                    // Update new mentor count
                    if (mentorId) {
                        await Mentor.findByIdAndUpdate(mentorId, {
                            $inc: { currentStudents: 1 }
                        });
                    }
                    student.mentorId = mentorId;
                }
                await student.save();
            }
        }

        // Return updated user
        const updatedUser = await User.findById(userId)
            .select('-passwordHash')
            .populate('role');

        res.json({
            message: 'User updated successfully',
            user: updatedUser
        });

    } catch (err) {
        console.error('Update user error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   DELETE /users/:id
// @desc    Delete user (Admin only)
// @access  Admin
router.delete('/:id', auth, authorizeRole('admin'), async (req, res) => {
    try {
        const userId = req.params.id;

        // Find user
        const user = await User.findById(userId);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        // Prevent deletion of the initial admin
        if (user.email === 'admin@example.com') {
            return res.status(403).json({ message: 'Cannot delete the initial admin account' });
        }

        // Soft delete user
        user.isActive = false;
        await user.save();

        // Soft delete role-specific profile
        if (user.role === 'mentor') {
            await Mentor.findOneAndUpdate(
                { userId },
                { isActive: false }
            );
            
            // Update student assignments
            await Student.updateMany(
                { mentorId: user._id },
                { mentorId: null }
            );
        } else if (user.role === 'student') {
            await Student.findOneAndUpdate(
                { userId },
                { isActive: false }
            );
            
            // Update mentor's student count
            const student = await Student.findOne({ userId });
            if (student && student.mentorId) {
                await Mentor.findByIdAndUpdate(student.mentorId, {
                    $inc: { currentStudents: -1 }
                });
            }
        }

        res.json({ message: 'User deleted successfully' });

    } catch (err) {
        console.error('Delete user error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   DELETE /users/students/:studentId
// @desc    Delete student (Admin only)
// @access  Admin
router.delete('/students/:studentId', auth, authorizeRole('admin'), async (req, res) => {
    try {
        const studentId = req.params.studentId;

        // Find the student
        const student = await Student.findById(studentId);
        if (!student) {
            return res.status(404).json({ message: 'Student not found' });
        }

        // Update mentor's student count if student has a mentor
        if (student.mentorId) {
            await Mentor.findByIdAndUpdate(student.mentorId, {
                $inc: { currentStudents: -1 }
            });
        }

        // Soft delete the student
        student.isActive = false;
        await student.save();

        // Also soft delete the user account
        await User.findByIdAndUpdate(student.userId, { isActive: false });

        res.json({ message: 'Student deleted successfully' });

    } catch (err) {
        console.error('Delete student error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   PUT /users/students/:studentId/assign-mentor
// @desc    Assign mentor to student (Admin only)
// @access  Admin
router.put('/students/:studentId/assign-mentor', auth, authorizeRole('admin'), async (req, res) => {
    try {
        const { mentorId } = req.body;
        const studentId = req.params.studentId;

        // Find the student
        const student = await Student.findById(studentId);
        if (!student) {
            return res.status(404).json({ message: 'Student not found' });
        }

        const oldMentorId = student.mentorId;

        // Don't do anything if the mentor is already assigned
        if (oldMentorId && oldMentorId.toString() === mentorId) {
            return res.json({ message: 'Mentor already assigned', student });
        }

        // Update old mentor student count
        if (oldMentorId) {
            await Mentor.findByIdAndUpdate(oldMentorId, {
                $inc: { currentStudents: -1 }
            });
        }

        // Update new mentor student count
        if (mentorId) {
            await Mentor.findByIdAndUpdate(mentorId, {
                $inc: { currentStudents: 1 }
            });
        }

        // Update student mentor assignment
        student.mentorId = mentorId || null;
        await student.save();

        res.json({
            message: 'Mentor assigned successfully',
            student
        });

    } catch (err) {
        console.error('Assign mentor error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   GET /users/stats
// @desc    Get user statistics (Admin only)
// @access  Admin
router.get('/stats', auth, authorizeRole('admin'), async (req, res) => {
    try {
        const totalUsers = await User.countDocuments({ isActive: true });
        const totalAdmins = await User.countDocuments({ role: 'admin', isActive: true });
        const totalMentors = await User.countDocuments({ role: 'mentor', isActive: true });
        const totalStudents = await User.countDocuments({ role: 'student', isActive: true });

        // Department-wise student distribution
        const studentByDepartment = await Student.aggregate([
            { $match: { isActive: true } },
            {
                $group: {
                    _id: '$branch',
                    count: { $sum: 1 }
                }
            },
            { $sort: { count: -1 } }
        ]);

        // Department-wise mentor distribution
        const mentorByDepartment = await Mentor.aggregate([
            { $match: { isActive: true } },
            {
                $group: {
                    _id: '$department',
                    count: { $sum: 1 }
                }
            },
            { $sort: { count: -1 } }
        ]);

        res.json({
            totalUsers,
            totalAdmins,
            totalMentors,
            totalStudents,
            studentByDepartment,
            mentorByDepartment
        });

    } catch (err) {
        console.error('Get user stats error:', err);
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
