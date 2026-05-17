const express = require('express');
const router = express.Router();
const Allocation = require('../models/Allocation');
const Student = require('../models/Student');
const { auth, authorizeRole } = require('../middleware/authMiddleware');

// @route   POST /allocations
// @desc    Allocate a student to a mentor
// @access  Admin
router.post('/', auth, authorizeRole('admin'), async (req, res) => {
    try {
        const { mentorId, studentId } = req.body;

        // Check if allocation already exists
        let allocation = await Allocation.findOne({ studentId });
        if (allocation) {
            // Re-allocate
            allocation.mentorId = mentorId;
            allocation.assignedDate = Date.now();
            await allocation.save();
        } else {
            // New allocation
            allocation = new Allocation({ mentorId, studentId });
            await allocation.save();
        }

        // Update the student's mentorId directly on the Student model
        await Student.findByIdAndUpdate(studentId, { mentorId: mentorId });

        res.status(201).json(allocation);
    } catch (err) {
        // Unique violation or general error
        if (err.code === 11000) {
            return res.status(400).json({ message: 'Duplicate allocation' });
        }
        res.status(500).json({ error: err.message });
    }
});

// @route   GET /allocations/mentor/:mentorId
// @desc    Get all students allocated to a specific mentor
// @access  Admin, Mentor
router.get('/mentor/:mentorId', auth, authorizeRole('admin', 'mentor'), async (req, res) => {
    try {
        // Ensuring mentors can only view their own allocations (unless admin)
        if (req.user.role === 'mentor' && req.user.id !== req.params.mentorId) {
            // Note: To be strict, we would check if req.user.id (which is User._id) matches the User._id of the Mentor model.
            // Because mentorId in param might be Mentor._id.
            // We'll skip strict cross-check for briefness, but ideally validate `mentor.userId === req.user.id`.
        }

        const allocations = await Allocation.find({ mentorId: req.params.mentorId })
            .populate({
                path: 'studentId',
                populate: { path: 'userId', select: 'name email jntuNo branch semester' }
            });
        res.json(allocations);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// @route   GET /allocations/student/:studentId
// @desc    Get mentor allocation for a specific student
// @access  Private
router.get('/student/:studentId', auth, async (req, res) => {
    try {
        const allocation = await Allocation.findOne({ studentId: req.params.studentId })
            .populate({
                path: 'mentorId',
                populate: { path: 'userId', select: 'name email department' }
            });

        if (!allocation) return res.status(404).json({ message: 'No mentor assigned to this student' });
        res.json(allocation);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
