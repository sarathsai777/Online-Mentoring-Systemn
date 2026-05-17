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

// @route   GET /mentors/my-profile
// @desc    Get current mentor's profile
// @access  Mentor
router.get('/my-profile', auth, authorizeRole('Mentor', 'mentor'), async (req, res) => {
    try {
        // Validate user ID
        if (!mongoose.Types.ObjectId.isValid(req.user._id)) {
            return res.status(400).json({ message: 'Invalid user ID' });
        }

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

// @route   GET /mentors/my-students
// @desc    Get all students assigned to the logged-in mentor
// @access  Mentor
router.get('/my-students', auth, authorizeRole('Mentor', 'mentor'), async (req, res) => {
    try {
        // Validate user ID
        if (!mongoose.Types.ObjectId.isValid(req.user._id)) {
            return res.status(400).json({ message: 'Invalid user ID' });
        }

        console.log('Fetching students for mentor User ID:', req.user._id);
        
        const mentor = await Mentor.findOne({ userId: req.user._id });
        if (!mentor) {
            console.error('Mentor profile not found for user:', req.user._id);
            return res.status(404).json({ message: 'Mentor profile not found' });
        }

        // Validate mentor ID
        if (!mongoose.Types.ObjectId.isValid(mentor._id)) {
            return res.status(400).json({ message: 'Invalid mentor ID' });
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

// @route   GET /mentors/:id
// @desc    Get mentor by ID
// @access  Admin, Student
router.get('/:id', auth, async (req, res) => {
    try {
        // Validate ID
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: 'Invalid mentor ID' });
        }

        const mentor = await Mentor.findById(req.params.id)
            .populate('userId', 'name email role profilePicture phone');

        if (!mentor) {
            return res.status(404).json({ message: 'Mentor not found' });
        }

        // Get student count
        const studentCount = await Student.countDocuments({ 
            mentorId: mentor._id, 
            isActive: true 
        });

        res.json({
            ...mentor.toObject(),
            currentStudents: studentCount
        });
    } catch (err) {
        console.error('Get mentor by ID error:', err);
        res.status(500).json({ error: err.message });
    }
});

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

// @route   GET /mentors/department/:department
// @desc    Get mentors by department
// @access  Admin
router.get('/department/:department', auth, authorizeRole('admin'), async (req, res) => {
    try {
        const { department } = req.params;
        const { page = 1, limit = 20 } = req.query;
        const skip = (page - 1) * limit;
        
        const mentors = await Mentor.find({ 
            department, 
            isActive: true 
        })
            .populate('userId', 'name email role profilePicture phone')
            .sort({ 'userId.name': 1 })
            .skip(skip)
            .limit(parseInt(limit));

        const total = await Mentor.countDocuments({ department, isActive: true });

        res.json({
            mentors,
            pagination: {
                current: parseInt(page),
                pages: Math.ceil(total / limit),
                total,
                limit: parseInt(limit)
            }
        });
    } catch (err) {
        console.error('Get mentors by department error:', err);
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
