const express = require('express');
const router = express.Router();
const PreviousSemesterMarks = require('../models/PreviousSemesterMarks');
const FinalSemesterPrediction = require('../models/FinalSemesterPrediction');
const RiskGroup = require('../models/RiskGroup');
const RiskGroupMember = require('../models/RiskGroupMember');
const Student = require('../models/Student');
const Mentor = require('../models/Mentor');
const { auth, authorizeRole } = require('../middleware/authMiddleware');
const mlService = require('../services/mlService');

// @route   POST /ml/train
// @desc    Train the ML model using historical data
// @access  Admin
router.post('/train', auth, authorizeRole('admin'), async (req, res) => {
    try {
        const result = await mlService.trainModel();
        res.json(result);
    } catch (err) {
        console.error('ML training error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   POST /ml/marks/previous
// @desc    Store previous semester marks for a student
// @access  Admin, Mentor
router.post('/marks/previous', auth, authorizeRole('admin', 'mentor'), async (req, res) => {
    try {
        const { 
            studentId, 
            semester, 
            mid1, 
            mid2, 
            internal, 
            assignments, 
            labMarks, 
            total,
            sgpa,
            credits 
        } = req.body;

        // Validate required fields
        if (!studentId || !semester || mid1 === undefined || mid2 === undefined || internal === undefined) {
            return res.status(400).json({ message: 'Student ID, semester, mid1, mid2, and internal are required' });
        }

        // Check if student exists and permissions
        const student = await Student.findById(studentId);
        if (!student) {
            return res.status(404).json({ message: 'Student not found' });
        }

        // Check permissions for mentors
        if (req.user.role === 'mentor' && student.mentorId?.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'You can only add marks for your assigned students' });
        }

        const marks = new PreviousSemesterMarks({
            studentId,
            semester: parseInt(semester),
            mid1: parseFloat(mid1),
            mid2: parseFloat(mid2),
            internal: parseFloat(internal),
            assignments: parseFloat(assignments) || 0,
            labMarks: parseFloat(labMarks) || 0,
            total: parseFloat(total) || (parseFloat(mid1) + parseFloat(mid2) + parseFloat(internal)),
            sgpa: parseFloat(sgpa) || 0,
            credits: parseFloat(credits) || 24
        });

        await marks.save();

        // Auto-retrain model if enough data
        const totalRecords = await PreviousSemesterMarks.countDocuments();
        if (totalRecords % 10 === 0) { // Retrain every 10 new records
            try {
                await mlService.trainModel();
            } catch (trainErr) {
                console.error('Auto-retrain failed:', trainErr);
            }
        }

        res.status(201).json({ 
            message: 'Previous semester marks stored successfully', 
            marks 
        });
    } catch (err) {
        console.error('Store previous marks error:', err);
        if (err.code === 11000) {
            return res.status(400).json({ message: 'Marks already exist for this student and semester' });
        }
        res.status(500).json({ error: err.message });
    }
});

// @route   POST /ml/predict/:studentId
// @desc    Predict GPA for a single student
// @access  Admin, Mentor
router.post('/predict/:studentId', auth, authorizeRole('admin', 'mentor'), async (req, res) => {
    try {
        const studentId = req.params.studentId;
        const { semester } = req.body;

        if (!semester) {
            return res.status(400).json({ message: 'Semester is required' });
        }

        // Check permissions
        const student = await Student.findById(studentId);
        if (!student) {
            return res.status(404).json({ message: 'Student not found' });
        }

        if (req.user.role === 'mentor' && student.mentorId?.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'You can only predict for your assigned students' });
        }

        const prediction = await mlService.predictStudentGPA(studentId, parseInt(semester));
        
        res.json(prediction);
    } catch (err) {
        console.error('Predict student GPA error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   POST /ml/predict-all
// @desc    Predict GPA for all students under a mentor
// @access  Mentor, Admin
router.post('/predict-all', auth, authorizeRole('admin', 'mentor'), async (req, res) => {
    try {
        const { semester } = req.body;

        if (!semester) {
            return res.status(400).json({ message: 'Semester is required' });
        }

        let mentorId;
        if (req.user.role === 'mentor') {
            mentorId = req.user._id;
        } else {
            // Admin needs to specify which mentor
            const { mentorId: specifiedMentorId } = req.body;
            if (!specifiedMentorId) {
                return res.status(400).json({ message: 'Mentor ID is required for admin' });
            }
            mentorId = specifiedMentorId;
        }

        const result = await mlService.predictAllStudentsForMentor(mentorId, parseInt(semester));
        
        res.json(result);
    } catch (err) {
        console.error('Predict all students error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   GET /ml/predictions/mentor/:mentorId
// @desc    Get predictions for mentor's students
// @access  Admin, Mentor (own)
router.get('/predictions/mentor/:mentorId', auth, async (req, res) => {
    try {
        const mentorId = req.params.mentorId;
        const { semester } = req.query;

        // Check permissions
        if (req.user.role === 'mentor' && req.user._id.toString() !== mentorId) {
            return res.status(403).json({ message: 'Access denied' });
        }

        if (!semester) {
            return res.status(400).json({ message: 'Semester is required' });
        }

        const result = await mlService.getPredictionsForMentor(mentorId, parseInt(semester));
        
        res.json(result);
    } catch (err) {
        console.error('Get predictions error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   POST /ml/risk-groups/create
// @desc    Create risk groups for mentor's high-risk students
// @access  Admin, Mentor
router.post('/risk-groups/create', auth, authorizeRole('admin', 'mentor'), async (req, res) => {
    try {
        const { semester } = req.body;

        if (!semester) {
            return res.status(400).json({ message: 'Semester is required' });
        }

        let mentorId;
        if (req.user.role === 'mentor') {
            mentorId = req.user._id;
        } else {
            const { mentorId: specifiedMentorId } = req.body;
            if (!specifiedMentorId) {
                return res.status(400).json({ message: 'Mentor ID is required for admin' });
            }
            mentorId = specifiedMentorId;
        }

        const result = await mlService.createRiskGroups(mentorId, parseInt(semester));
        
        res.json(result);
    } catch (err) {
        console.error('Create risk groups error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   GET /ml/risk-groups/mentor/:mentorId
// @desc    Get risk groups for mentor's students
// @access  Admin, Mentor (own)
router.get('/risk-groups/mentor/:mentorId', auth, async (req, res) => {
    try {
        const mentorId = req.params.mentorId;
        const { semester } = req.query;

        // Check permissions
        if (req.user.role === 'mentor' && req.user._id.toString() !== mentorId) {
            return res.status(403).json({ message: 'Access denied' });
        }

        if (!semester) {
            return res.status(400).json({ message: 'Semester is required' });
        }

        const riskGroups = await mlService.getRiskGroupsForMentor(mentorId, parseInt(semester));
        
        res.json(riskGroups);
    } catch (err) {
        console.error('Get risk groups error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   GET /ml/performance/student/:studentId
// @desc    Get detailed performance analysis for a student
// @access  Admin, Mentor, Student (own)
router.get('/performance/student/:studentId', auth, async (req, res) => {
    try {
        const studentId = req.params.studentId;
        const { semester } = req.query;

        // Check permissions
        if (req.user.role === 'student' && req.user._id.toString() !== studentId) {
            return res.status(403).json({ message: 'Access denied' });
        }

        if (req.user.role === 'mentor') {
            const student = await Student.findById(studentId);
            if (student.mentorId?.toString() !== req.user._id.toString()) {
                return res.status(403).json({ message: 'Access denied' });
            }
        }

        // Get student data
        const student = await Student.findById(studentId)
            .populate('userId', 'name email')
            .populate('mentorId', 'userId department');

        // Get previous marks
        const previousMarks = await PreviousSemesterMarks.find({ 
            studentId 
        }).sort({ semester: 1 });

        // Get predictions
        let predictions = [];
        if (semester) {
            predictions = await FinalSemesterPrediction.find({ 
                studentId, 
                semester: parseInt(semester) 
            });
        } else {
            predictions = await FinalSemesterPrediction.find({ studentId })
                .sort({ semester: 1 });
        }

        // Get current performance
        const currentPerformance = semester 
            ? await Performance.findOne({ studentId, semester: parseInt(semester) })
            : await Performance.find({ studentId }).sort({ semester: 1 });

        // Get risk group membership
        const riskMemberships = await RiskGroupMember.find({ 
            studentId, 
            isActive: true 
        })
        .populate('groupId', 'groupName riskLevel interventionType');

        res.json({
            student,
            previousMarks,
            predictions,
            currentPerformance,
            riskMemberships: riskMemberships.map(m => ({
                groupName: m.groupId.groupName,
                riskLevel: m.groupId.riskLevel,
                interventionType: m.groupId.interventionType,
                interventionStatus: m.interventionStatus,
                assignedDate: m.assignedDate,
                notes: m.notes
            }))
        });
    } catch (err) {
        console.error('Get student performance error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   PUT /ml/risk-group-member/:memberId
// @desc    Update risk group member intervention status
// @access  Admin, Mentor
router.put('/risk-group-member/:memberId', auth, authorizeRole('admin', 'mentor'), async (req, res) => {
    try {
        const memberId = req.params.memberId;
        const { interventionStatus, notes } = req.body;

        const member = await RiskGroupMember.findById(memberId)
            .populate('groupId')
            .populate({
                path: 'studentId',
                populate: { path: 'mentorId' }
            });

        if (!member) {
            return res.status(404).json({ message: 'Risk group member not found' });
        }

        // Check permissions
        if (req.user.role === 'mentor' && member.studentId.mentorId?.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Access denied' });
        }

        if (interventionStatus) member.interventionStatus = interventionStatus;
        if (notes !== undefined) member.notes = notes;
        if (interventionStatus === 'in_progress' || interventionStatus === 'completed') {
            member.lastInterventionDate = new Date();
        }

        await member.save();

        res.json(member);
    } catch (err) {
        console.error('Update risk group member error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   GET /ml/stats
// @desc    Get ML model statistics and overview
// @access  Admin
router.get('/stats', auth, authorizeRole('admin'), async (req, res) => {
    try {
        const totalStudents = await Student.countDocuments({ isActive: true });
        const totalMarks = await PreviousSemesterMarks.countDocuments();
        const totalPredictions = await FinalSemesterPrediction.countDocuments();
        const totalRiskGroups = await RiskGroup.countDocuments({ isActive: true });
        const totalRiskMembers = await RiskGroupMember.countDocuments({ isActive: true });

        // Risk level distribution
        const riskDistribution = await FinalSemesterPrediction.aggregate([
            {
                $group: {
                    _id: '$riskLevel',
                    count: { $sum: 1 }
                }
            }
        ]);

        // Department-wise predictions
        const departmentStats = await FinalSemesterPrediction.aggregate([
            {
                $lookup: {
                    from: 'students',
                    localField: 'studentId',
                    foreignField: '_id',
                    as: 'student'
                }
            },
            { $unwind: '$student' },
            {
                $group: {
                    _id: '$student.branch',
                    totalStudents: { $sum: 1 },
                    avgGPA: { $avg: '$predictedFinalGPA' },
                    highRiskCount: {
                        $sum: { $cond: [{ $eq: ['$riskLevel', 'HIGH'] }, 1, 0] }
                    }
                }
            }
        ]);

        res.json({
            overview: {
                totalStudents,
                totalMarks,
                totalPredictions,
                totalRiskGroups,
                totalRiskMembers
            },
            riskDistribution: riskDistribution.reduce((acc, item) => {
                acc[item._id] = item.count;
                return acc;
            }, {}),
            departmentStats,
            modelInfo: {
                version: mlService.modelVersion,
                isTrained: mlService.isTrained,
                r2: mlService.model?.r2 || null
            }
        });
    } catch (err) {
        console.error('Get ML stats error:', err);
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
