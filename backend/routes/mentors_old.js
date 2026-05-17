const express = require('express');
const router = express.Router();
const Mentor = require('../models/Mentor');
const User = require('../models/User');
const Student = require('../models/Student');
const { auth, authorizeRole } = require('../middleware/authMiddleware');

// Ensure models are registered
const mongoose = require('mongoose');
// Force model registration
mongoose.model('User');
mongoose.model('Student');

// @route   GET /mentors
// @desc    Get all mentors
// @access  Admin, Student
router.get('/', auth, async (req, res) => {
    try {
        const { department, page = 1, limit = 20, search } = req.query;
        const filter = { isActive: true };
        
        if (department) filter.department = department;
        
        // Add search functionality
        let searchFilter = {};
        if (search) {
            searchFilter = {
                $or: [
                    { 'userId.name': { $regex: search, $options: 'i' } },
                    { 'userId.email': { $regex: search, $options: 'i' } },
                    { designation: { $regex: search, $options: 'i' } }
                ]
            };
        }

        const skip = (page - 1) * limit;
        
        const mentors = await Mentor.find({ ...filter, ...searchFilter })
            .populate('userId', 'name email role profilePicture phone')
            .sort({ 'userId.name': 1 })
            .skip(skip)
            .limit(parseInt(limit));

        // Get student count for each mentor
        const mentorsWithCounts = await Promise.all(
            mentors.map(async (mentor) => {
                const studentCount = await Student.countDocuments({ 
                    mentorId: mentor._id, 
                    isActive: true 
                });
                return {
                    ...mentor.toObject(),
                    currentStudents: studentCount
                };
            })
        );

        const total = await Mentor.countDocuments({ ...filter, ...searchFilter });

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

// @route   GET /mentors/my-profile
// @desc    Get current mentor's profile
// @access  Mentor
router.get('/my-profile', auth, authorizeRole('mentor'), async (req, res) => {
    try {
        const mentor = await Mentor.findOne({ 
            userId: req.user._id,
            isActive: true 
        })
            .populate('userId', 'name email role profilePicture phone address');

        if (!mentor) return res.status(404).json({ message: 'Mentor profile not found' });
        
        // Get assigned students directly from Student collection
        const students = await Student.find({ 
            mentorId: mentor._id, 
            isActive: true 
        }).populate('userId', 'name email profilePicture');
        
        res.json({
            ...mentor.toObject(),
            students,
            currentStudents: students.length
        });
    } catch (err) {
        console.error('Get mentor profile error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   GET /mentors/:id
// @desc    Get mentor by ID
// @access  Private
router.get('/:id', auth, async (req, res) => {
    try {
        const mentor = await Mentor.findById(req.params.id)
            .populate('userId', 'name email role profilePicture phone address designation experience')
            .populate({
                path: 'students',
                match: { isActive: true },
                populate: { 
                    path: 'userId',
                    select: 'name email profilePicture'
                }
            });

        if (!mentor) return res.status(404).json({ message: 'Mentor not found' });
        
        // Get actual student count
        const studentCount = await Student.countDocuments({ 
            mentorId: mentor._id, 
            isActive: true 
        });
        
        res.json({
            ...mentor.toObject(),
            currentStudents: studentCount
        });
    } catch (err) {
        console.error('Get mentor error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   POST /mentors
// @desc    Admin manually creating a mentor profile
// @access  Admin
router.post('/', auth, authorizeRole('admin'), async (req, res) => {
    try {
        const { userId, department, designation, experience, maxStudents } = req.body;

        // Validate required fields
        if (!userId || !department) {
            return res.status(400).json({ message: 'User ID and department are required' });
        }

        // Verify user exists and is a mentor
        const user = await User.findById(userId);
        if (!user || user.role !== 'mentor') {
            return res.status(400).json({ message: 'Invalid User ID or User is not designated as mentor' });
        }

        // Check if mentor profile already exists
        const existingMentor = await Mentor.findOne({ userId });
        if (existingMentor) {
            return res.status(400).json({ message: 'Mentor profile already exists for this user' });
        }

        const newMentor = new Mentor({ 
            userId, 
            department,
            designation: designation || 'Assistant Professor',
            experience: experience || 0,
            maxStudents: maxStudents || 30
        });
        await newMentor.save();
        
        const populatedMentor = await Mentor.findById(newMentor._id)
            .populate('userId', 'name email role profilePicture');

        res.status(201).json(populatedMentor);
    } catch (err) {
        console.error('Create mentor error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   PUT /mentors/:id
// @desc    Update mentor details
// @access  Admin, Mentor (own)
router.put('/:id', auth, async (req, res) => {
    try {
        const mentor = await Mentor.findById(req.params.id);
        if (!mentor) return res.status(404).json({ message: 'Mentor not found' });

        // Check permissions
        if (req.user.role === 'mentor' && mentor.userId.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'You can only update your own profile' });
        }

        // Admins can update everything, mentors have limited access
        const allowedFields = req.user.role === 'admin' 
            ? ['department', 'designation', 'experience', 'maxStudents', 'isActive']
            : ['designation', 'experience'];

        const updateData = {};
        allowedFields.forEach(field => {
            if (req.body[field] !== undefined) {
                updateData[field] = req.body[field];
            }
        });

        const updatedMentor = await Mentor.findByIdAndUpdate(
            req.params.id,
            { $set: updateData },
            { new: true, runValidators: true }
        )
        .populate('userId', 'name email role profilePicture');

        res.json(updatedMentor);
    } catch (err) {
        console.error('Update mentor error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   DELETE /mentors/:id
// @desc    Delete mentor profile (soft delete)
// @access  Admin
router.delete('/:id', auth, authorizeRole('admin'), async (req, res) => {
    try {
        const mentor = await Mentor.findById(req.params.id);
        if (!mentor) return res.status(404).json({ message: 'Mentor not found' });

        // Check if mentor has assigned students
        const studentCount = await Student.countDocuments({ 
            mentorId: mentor._id, 
            isActive: true 
        });
        
        if (studentCount > 0) {
            return res.status(400).json({ 
                message: 'Cannot deactivate mentor with assigned students. Please reassign students first.',
                studentCount 
            });
        }

        // Soft delete - set isActive to false
        mentor.isActive = false;
        await mentor.save();

        // Also deactivate the user account
        await User.findByIdAndUpdate(mentor.userId, { isActive: false });

        res.json({ message: 'Mentor profile deactivated successfully' });
    } catch (err) {
        console.error('Delete mentor error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   GET /mentors/:id/students
// @desc    Get all students assigned to a mentor
// @access  Admin, Mentor (own)
router.get('/:id/students', auth, async (req, res) => {
    try {
        const mentorId = req.params.id;
        
        // Check permissions
        if (req.user.role === 'mentor') {
            const mentor = await Mentor.findOne({ userId: req.user._id });
            if (!mentor || mentor._id.toString() !== mentorId) {
                return res.status(403).json({ message: 'Access denied' });
            }
        }

        const { page = 1, limit = 20, search } = req.query;
        const filter = { mentorId, isActive: true };
        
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
            .populate('userId', 'name email role profilePicture phone')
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
        console.error('Get mentor students error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   GET /mentors/department/:department
// @desc    Get mentors by department
// @access  Private
router.get('/department/:department', auth, async (req, res) => {
    try {
        const mentors = await Mentor.find({ 
            department: req.params.department,
            isActive: true 
        })
            .populate('userId', 'name email role profilePicture')
            .sort({ 'userId.name': 1 });

        res.json(mentors);
    } catch (err) {
        console.error('Get mentors by department error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   GET /mentors/my-students
// @desc    Get all students assigned to the logged-in mentor
// @access  Mentor
router.get('/my-students', auth, authorizeRole('mentor'), async (req, res) => {
    try {
        console.log('Fetching students for mentor User ID:', req.user._id);
        
        const mentor = await Mentor.findOne({ userId: req.user._id });
        if (!mentor) {
            console.error('Mentor profile not found for user:', req.user._id);
            return res.status(404).json({ message: 'Mentor profile not found' });
        }

        console.log('Found Mentor ID:', mentor._id);
        const { page = 1, limit = 20, search } = req.query;
        const filter = { mentorId: mentor._id, isActive: true };
        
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
        
        console.log('Query filter:', { ...filter, ...searchFilter });
        
        // Get students first
        const students = await Student.find({ ...filter, ...searchFilter })
            .lean()
            .sort({ jntuNo: 1 })
            .skip(skip)
            .limit(parseInt(limit));

        // Then manually populate user data
        const userIds = students.map(s => s.userId);
        const users = await User.find({ _id: { $in: userIds } })
            .lean()
            .select('name email role profilePicture phone');
        
        // Create user map for quick lookup
        const userMap = users.reduce((map, user) => {
            map[user._id.toString()] = user;
            return map;
        }, {});
        
        // Attach user data to each student
        const studentsWithUsers = students.map(student => ({
            ...student,
            userId: userMap[student.userId.toString()] || student.userId
        }));

        const total = await Student.countDocuments({ ...filter, ...searchFilter });
        
        console.log(`Found ${students.length} students (total: ${total})`);
        studentsWithUsers.forEach(s => {
            console.log(`- Student ID: ${s._id}`);
            console.log(`  User ID: ${s.userId}`);
            console.log(`  User ID type: ${typeof s.userId}`);
            if (s.userId && typeof s.userId === 'object') {
                console.log(`  Name: ${s.userId.name || 'Undefined'}`);
                console.log(`  Email: ${s.userId.email || 'Undefined'}`);
            }
        });

        res.json({
            students: studentsWithUsers,
            pagination: {
                current: parseInt(page),
                pages: Math.ceil(total / limit),
                total,
                limit: parseInt(limit)
            }
        });
    } catch (err) {
        console.error('Get my students error:', err);
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
