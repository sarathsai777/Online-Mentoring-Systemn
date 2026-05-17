const express = require('express');
const router = express.Router();
const Marks = require('../models/Marks');
const Performance = require('../models/Performance');
const Student = require('../models/Student');
const Mentor = require('../models/Mentor');
const { auth, authorizeRole } = require('../middleware/authMiddleware');

async function resolveMentorProfileId(userId) {
    const mentor = await Mentor.findOne({ userId }).select('_id').lean();
    return mentor?._id || null;
}

// Helper to update performance marks and grade
const updatePerformanceMarks = async (studentId) => {
    try {
        const marks = await Marks.find({ studentId });
        if (marks.length === 0) return;

        // Group by semester
        const marksBySemester = {};
        marks.forEach(mark => {
            if (!marksBySemester[mark.semester]) {
                marksBySemester[mark.semester] = [];
            }
            marksBySemester[mark.semester].push(mark);
        });

        // Update performance for each semester
        for (const semester in marksBySemester) {
            const semesterMarks = marksBySemester[semester];
            const totalSum = semesterMarks.reduce((acc, curr) => acc + curr.total, 0);
            const avgMarks = Math.round(totalSum / semesterMarks.length);

            // Calculate GPA based on average
            let gpa = 0;
            if (avgMarks >= 90) gpa = 10;
            else if (avgMarks >= 80) gpa = 9;
            else if (avgMarks >= 70) gpa = 8;
            else if (avgMarks >= 60) gpa = 7;
            else if (avgMarks >= 50) gpa = 6;
            else if (avgMarks >= 40) gpa = 5;
            else gpa = 4;

            let performance = await Performance.findOne({ studentId, semester: parseInt(semester) });
            if (!performance) {
                performance = new Performance({ 
                    studentId, 
                    semester: parseInt(semester),
                    avgMarks,
                    gpa
                });
            } else {
                performance.avgMarks = avgMarks;
                performance.gpa = gpa;
                performance.lastUpdated = new Date();
            }

            // Update risk level based on performance
            if (avgMarks < 50) {
                performance.riskLevel = 'HIGH';
            } else if (avgMarks < 60) {
                performance.riskLevel = 'MEDIUM';
            } else {
                performance.riskLevel = 'LOW';
            }

            await performance.save();
        }
    } catch (error) {
        console.error('Error updating performance marks:', error);
    }
};

// @route   POST /marks
// @desc    Enter marks for a student's subject
// @access  Admin, Mentor
router.post('/', auth, authorizeRole('admin', 'mentor'), async (req, res) => {
    try {
        console.log('[marks][POST] req.body:', req.body);
        const { studentId, subject, internalMarks, externalMarks, midMarks, semMarks, semester, examType, credits } = req.body;
        const resolvedInternal = internalMarks !== undefined ? internalMarks : midMarks;
        const resolvedExternal = externalMarks !== undefined ? externalMarks : semMarks;

        // Validate required fields
        if (!studentId || !subject || resolvedInternal === undefined || resolvedExternal === undefined || !semester || !examType) {
            return res.status(400).json({ message: 'All required fields must be provided' });
        }

        // Validate exam type
        const validExamTypes = ['MID1', 'MID2', 'FINAL', 'INTERNAL'];
        if (!validExamTypes.includes(examType)) {
            return res.status(400).json({ message: 'Invalid exam type. Must be one of: ' + validExamTypes.join(', ') });
        }

        // Check if student exists
        const student = await Student.findById(studentId);
        if (!student) {
            return res.status(404).json({ message: 'Student not found' });
        }

        // Check permissions for mentors
        if (req.user.role === 'mentor') {
            const mentorProfileId = await resolveMentorProfileId(req.user._id);
            if (!mentorProfileId || student.mentorId?.toString() !== mentorProfileId.toString()) {
                return res.status(403).json({ message: 'You can only enter marks for your assigned students' });
            }
        }

        // Check if marks already exist for this student, subject, semester, and exam type
        const existingMarks = await Marks.findOne({ 
            studentId, 
            subject, 
            semester: parseInt(semester), 
            examType 
        });
        if (existingMarks) {
            return res.status(400).json({ message: 'Marks already exist for this subject, semester, and exam type' });
        }

        const markEntry = new Marks({ 
            studentId, 
            subject, 
            internalMarks: parseFloat(resolvedInternal), 
            externalMarks: parseFloat(resolvedExternal),
            midMarks: parseFloat(resolvedInternal),
            semMarks: parseFloat(resolvedExternal),
            semester: parseInt(semester),
            examType,
            credits: credits || 4,
            markedBy: req.user._id
        });
        await markEntry.save();

        // Trigger performance recalculation
        await updatePerformanceMarks(studentId);

        const populatedMarks = await Marks.findById(markEntry._id)
            .populate('studentId', 'userId jntuNo branch semester')
            .populate('markedBy', 'name email');

        res.status(201).json(populatedMarks);
    } catch (err) {
        console.error('Create marks error:', err);
        if (err.code === 11000) return res.status(400).json({ message: 'Marks already exist for this combination' });
        res.status(500).json({ error: err.message });
    }
});

// @route   POST /marks/bulk
// @desc    Bulk marks entry for multiple students
// @access  Admin, Mentor
router.post('/bulk', auth, authorizeRole('admin', 'mentor'), async (req, res) => {
    try {
        const { marksData } = req.body;

        if (!marksData || !Array.isArray(marksData)) {
            return res.status(400).json({ message: 'Marks data array is required' });
        }

        const results = [];
        const errors = [];

        const mentorProfileId = req.user.role === 'mentor' ? await resolveMentorProfileId(req.user._id) : null;
        for (const data of marksData) {
            try {
                const { studentId, subject, internalMarks, externalMarks, midMarks, semMarks, semester, examType, credits } = data;
                const resolvedInternal = internalMarks !== undefined ? internalMarks : midMarks;
                const resolvedExternal = externalMarks !== undefined ? externalMarks : semMarks;
                
                // Validate student exists
                const student = await Student.findById(studentId);
                if (!student) {
                    errors.push({ studentId, error: 'Student not found' });
                    continue;
                }

                // Check permissions for mentors
                if (req.user.role === 'mentor' && (!mentorProfileId || student.mentorId?.toString() !== mentorProfileId.toString())) {
                    errors.push({ studentId, error: 'Not assigned to this mentor' });
                    continue;
                }

                // Check if marks already exist
                const existing = await Marks.findOne({ 
                    studentId, 
                    subject, 
                    semester: parseInt(semester), 
                    examType 
                });
                if (existing) {
                    errors.push({ studentId, error: 'Marks already exist for this combination' });
                    continue;
                }

                const marks = new Marks({
                    studentId,
                    subject,
                    internalMarks: parseFloat(resolvedInternal),
                    externalMarks: parseFloat(resolvedExternal),
                    midMarks: parseFloat(resolvedInternal),
                    semMarks: parseFloat(resolvedExternal),
                    semester: parseInt(semester),
                    examType,
                    credits: credits || 4,
                    markedBy: req.user._id
                });

                await marks.save();
                results.push(marks);

                // Update performance for each student
                await updatePerformanceMarks(studentId);

            } catch (error) {
                errors.push({ studentId: data.studentId, error: error.message });
            }
        }

        res.status(201).json({
            message: `Successfully entered marks for ${results.length} students`,
            successCount: results.length,
            errorCount: errors.length,
            errors
        });
    } catch (err) {
        console.error('Bulk marks error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   GET /marks/student/:studentId
// @desc    Get all marks entries for a student
// @access  Admin, Mentor, Student (self)
router.get('/student/:studentId', auth, async (req, res) => {
    try {
        const studentId = req.params.studentId;
        const { semester, examType, page = 1, limit = 50 } = req.query;

        // Check permissions
        if (req.user.role === 'student' && req.user._id.toString() !== studentId) {
            return res.status(403).json({ message: 'Access denied' });
        }

        let filter = { studentId };
        if (semester) filter.semester = parseInt(semester);
        if (examType) filter.examType = examType;

        const skip = (page - 1) * limit;
        
        const marks = await Marks.find(filter)
            .populate('markedBy', 'name email')
            .sort({ semester: 1, subject: 1, examType: 1 })
            .skip(skip)
            .limit(parseInt(limit));

        const total = await Marks.countDocuments(filter);

        // Calculate statistics
        const stats = {
            totalSubjects: new Set(marks.map(m => m.subject)).size,
            averageMarks: marks.length > 0 
                ? Math.round(marks.reduce((sum, m) => sum + m.total, 0) / marks.length)
                : 0,
            highestMark: marks.length > 0 ? Math.max(...marks.map(m => m.total)) : 0,
            lowestMark: marks.length > 0 ? Math.min(...marks.map(m => m.total)) : 0
        };

        res.json({
            marks,
            stats,
            pagination: {
                current: parseInt(page),
                pages: Math.ceil(total / limit),
                total,
                limit: parseInt(limit)
            }
        });
    } catch (err) {
        console.error('Get student marks error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   GET /marks
// @desc    Get marks with filtering (Admin/Mentor)
// @access  Admin, Mentor
router.get('/', auth, authorizeRole('admin', 'mentor'), async (req, res) => {
    try {
        const { branch, semester, examType, subject, page = 1, limit = 50 } = req.query;

        let filter = {};
        if (semester) filter.semester = parseInt(semester);
        if (examType) filter.examType = examType;
        if (subject) filter.subject = { $regex: subject, $options: 'i' };

        // For mentors, only show their assigned students
        if (req.user.role === 'mentor') {
            const mentorProfileId = await resolveMentorProfileId(req.user._id);
            const mentorStudents = mentorProfileId
                ? await Student.find({ mentorId: mentorProfileId }).select('_id')
                : [];
            filter.studentId = { $in: mentorStudents.map(s => s._id) };
        }

        // If branch is specified, filter by student branch
        if (branch) {
            const students = await Student.find({ branch }).select('_id');
            filter.studentId = { 
                $in: students.map(s => s._id),
                ...(filter.studentId && { $in: [...filter.studentId.$in, ...students.map(s => s._id)] })
            };
        }

        const skip = (page - 1) * limit;
        
        const marks = await Marks.find(filter)
            .populate({
                path: 'studentId',
                populate: { path: 'userId', select: 'name email' }
            })
            .populate('markedBy', 'name email')
            .sort({ semester: 1, subject: 1, examType: 1 })
            .skip(skip)
            .limit(parseInt(limit));

        const total = await Marks.countDocuments(filter);

        res.json({
            marks,
            pagination: {
                current: parseInt(page),
                pages: Math.ceil(total / limit),
                total,
                limit: parseInt(limit)
            }
        });
    } catch (err) {
        console.error('Get marks error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   PUT /marks/:id
// @desc    Update marks entry
// @access  Admin, Mentor (own)
router.put('/:id', auth, authorizeRole('admin', 'mentor'), async (req, res) => {
    try {
        console.log('[marks][PUT] req.body:', req.body);
        const marks = await Marks.findById(req.params.id);
        if (!marks) return res.status(404).json({ message: 'Marks entry not found' });

        // Check permissions for mentors
        if (req.user.role === 'mentor') {
            const student = await Student.findById(marks.studentId);
            const mentorProfileId = await resolveMentorProfileId(req.user._id);
            if (!mentorProfileId || student.mentorId?.toString() !== mentorProfileId.toString()) {
                return res.status(403).json({ message: 'You can only update marks for your assigned students' });
            }
        }

        const { internalMarks, externalMarks, midMarks, semMarks, credits } = req.body;
        if (internalMarks !== undefined || midMarks !== undefined) {
            const resolvedInternal = internalMarks !== undefined ? internalMarks : midMarks;
            marks.internalMarks = parseFloat(resolvedInternal);
            marks.midMarks = parseFloat(resolvedInternal);
        }
        if (externalMarks !== undefined || semMarks !== undefined) {
            const resolvedExternal = externalMarks !== undefined ? externalMarks : semMarks;
            marks.externalMarks = parseFloat(resolvedExternal);
            marks.semMarks = parseFloat(resolvedExternal);
        }
        if (credits !== undefined) marks.credits = parseFloat(credits);

        await marks.save();

        // Update performance
        await updatePerformanceMarks(marks.studentId);

        const updatedMarks = await Marks.findById(marks._id)
            .populate('studentId', 'userId jntuNo branch semester')
            .populate('markedBy', 'name email');

        res.json(updatedMarks);
    } catch (err) {
        console.error('Update marks error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   DELETE /marks/:id
// @desc    Delete marks entry
// @access  Admin
router.delete('/:id', auth, authorizeRole('admin'), async (req, res) => {
    try {
        const marks = await Marks.findById(req.params.id);
        if (!marks) return res.status(404).json({ message: 'Marks entry not found' });

        await Marks.findByIdAndDelete(req.params.id);

        // Update performance
        await updatePerformanceMarks(marks.studentId);

        res.json({ message: 'Marks entry deleted successfully' });
    } catch (err) {
        console.error('Delete marks error:', err);
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
