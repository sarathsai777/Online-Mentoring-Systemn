const express = require('express');
const router = express.Router();
const Performance = require('../models/Performance');
const Student = require('../models/Student');
const Mentor = require('../models/Mentor');
const User = require('../models/User');
const Marks = require('../models/Marks');
const axios = require('axios');
const { auth, authorizeRole } = require('../middleware/authMiddleware');
const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://127.0.0.1:8000';

// @route   GET /performance/admin
// @desc    Admin performance dashboard: summary, mentor groups, monthly trend
// @access  Admin only
router.get('/admin', auth, authorizeRole('admin'), async (req, res) => {
    try {
        const { mentorId, department, dateFrom, dateTo } = req.query;
        const matchStudent = { isActive: true };
        if (department) matchStudent.branch = department;
        if (mentorId) matchStudent.mentorId = mentorId;

        // 1. Summary stats
        const totalMentors = await Mentor.countDocuments({ isActive: true });
        const totalStudents = await Student.countDocuments(matchStudent);

        const studentIds = (await Student.find(matchStudent).select('_id')).map(s => s._id);

        // Avg attendance: use Performance.attendancePercentage, else Student.attendancePercentage
        const perfAgg = await Performance.aggregate([
            { $match: { studentId: { $in: studentIds } } },
            {
                $group: {
                    _id: null,
                    avgAttendance: { $avg: '$attendancePercentage' },
                    avgPerformance: { $avg: { $ifNull: ['$gpa', '$avgMarks'] } },
                    count: { $sum: 1 }
                }
            }
        ]);

        const studentAgg = await Student.aggregate([
            { $match: matchStudent },
            {
                $group: {
                    _id: null,
                    avgAttendance: { $avg: '$attendancePercentage' },
                    avgCgpa: { $avg: '$cgpa' },
                    count: { $sum: 1 }
                }
            }
        ]);

        const perfRow = perfAgg[0];
        const studentRow = studentAgg[0];
        let avgAttendance = 0;
        let avgPerformance = 0;
        if (perfRow && perfRow.count > 0) {
            avgAttendance = Math.round(perfRow.avgAttendance || 0);
            avgPerformance = Math.round(perfRow.avgPerformance || 0);
        } else if (studentRow && studentRow.count > 0) {
            avgAttendance = Math.round(studentRow.avgAttendance || 0);
            avgPerformance = Math.round((studentRow.avgCgpa || 0) * 10);
        }

        const mentorsWithStudents = await Mentor.aggregate([
            { $match: { isActive: true } },
            {
                $lookup: {
                    from: 'students',
                    localField: '_id',
                    foreignField: 'mentorId',
                    as: 'students',
                    pipeline: [{ $match: { isActive: true } }]
                }
            },
            { $match: { 'students.0': { $exists: true } } },
            { $count: 'total' }
        ]);
        const totalMentorGroups = mentorsWithStudents[0]?.total ?? 0;

        // 2. Mentor group performance table
        const groupsAgg = await Mentor.aggregate([
            { $match: { isActive: true } },
            {
                $lookup: {
                    from: 'students',
                    localField: '_id',
                    foreignField: 'mentorId',
                    as: 'students',
                    pipeline: [
                        { $match: matchStudent },
                        { $project: { attendancePercentage: 1, cgpa: 1, _id: 1 } }
                    ]
                }
            },
            {
                $lookup: {
                    from: 'users',
                    localField: 'userId',
                    foreignField: '_id',
                    as: 'user',
                    pipeline: [{ $project: { name: 1 } }]
                }
            },
            { $unwind: { path: '$user', preserveNullAndEmptyArrays: true } },
            { $unwind: { path: '$students', preserveNullAndEmptyArrays: true } },
            {
                $group: {
                    _id: '$_id',
                    mentorName: { $first: '$user.name' },
                    department: { $first: '$department' },
                    studentCount: { $sum: { $cond: [{ $ne: ['$students', null] }, 1, 0] } },
                    avgAttendance: { $avg: '$students.attendancePercentage' },
                    avgCgpa: { $avg: '$students.cgpa' }
                }
            },
            {
                $addFields: {
                    avgAttendance: { $round: [{ $ifNull: ['$avgAttendance', 0] }, 1] },
                    avgPerformance: { $round: [{ $multiply: [{ $ifNull: ['$avgCgpa', 0] }, 10] }, 1] }
                }
            },
            { $match: { studentCount: { $gt: 0 } } },
            {
                $addFields: {
                    groupName: { $concat: [{ $ifNull: ['$department', ''] }, ' - ', { $ifNull: ['$mentorName', 'Unknown'] }] },
                    status: {
                        $switch: {
                            branches: [
                                { case: { $and: [{ $gte: ['$avgAttendance', 85] }, { $gte: ['$avgPerformance', 75] }] }, then: 'Excellent' },
                                { case: { $and: [{ $gte: ['$avgAttendance', 70] }, { $gte: ['$avgPerformance', 60] }] }, then: 'Good' },
                                { case: { $and: [{ $gte: ['$avgAttendance', 50] }, { $gte: ['$avgPerformance', 50] }] }, then: 'Needs Attention' }
                            ],
                            default: 'Needs Attention'
                        }
                    }
                }
            },
            { $sort: { avgPerformance: -1 } }
        ]);

        const groups = groupsAgg.map(g => ({
            groupName: g.groupName,
            mentorName: g.mentorName || 'Unknown',
            mentorId: g._id,
            studentCount: g.studentCount,
            avgAttendance: g.avgAttendance || 0,
            avgPerformance: g.avgPerformance || 0,
            status: g.status,
            department: g.department
        }));

        // 3. Monthly performance trend (last 6 months)
        const sixMonthsAgo = new Date();
        sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
        const monthlyTrend = await Performance.aggregate([
            { $match: { studentId: { $in: studentIds }, lastUpdated: { $gte: sixMonthsAgo } } },
            {
                $group: {
                    _id: {
                        year: { $year: '$lastUpdated' },
                        month: { $month: '$lastUpdated' }
                    },
                    avgPerformance: { $avg: { $ifNull: ['$gpa', '$avgMarks'] } },
                    avgAttendance: { $avg: '$attendancePercentage' },
                    count: { $sum: 1 }
                }
            },
            { $sort: { '_id.year': 1, '_id.month': 1 } }
        ]);

        const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const monthlyTrendFormatted = monthlyTrend.map(t => ({
            month: `${monthNames[t._id.month - 1]} ${t._id.year}`,
            performance: Math.round((t.avgPerformance || 0) * 10) / 10,
            attendance: Math.round(t.avgAttendance || 0)
        }));

        // 4. Bar chart: Mentor vs Avg Performance
        const mentorPerformanceBar = groups.map(g => ({
            name: g.mentorName,
            performance: g.avgPerformance
        }));

        // 5. Attendance distribution buckets for pie chart
        const attDist = await Student.aggregate([
            { $match: matchStudent },
            {
                $bucket: {
                    groupBy: '$attendancePercentage',
                    boundaries: [0, 50, 70, 85, 101],
                    default: 'Other',
                    output: {
                        count: { $sum: 1 },
                        label: { $first: '$attendancePercentage' }
                    }
                }
            }
        ]);
        const attendanceBuckets = [
            { name: '< 50%', value: attDist.find(b => b._id === 0)?.count ?? 0, fill: 'hsl(0 75% 55%)' },
            { name: '50-70%', value: attDist.find(b => b._id === 50)?.count ?? 0, fill: 'hsl(38 95% 50%)' },
            { name: '70-85%', value: attDist.find(b => b._id === 70)?.count ?? 0, fill: 'hsl(45 95% 55%)' },
            { name: '85%+', value: attDist.find(b => b._id === 85)?.count ?? 0, fill: 'hsl(142 76% 36%)' }
        ];

        res.json({
            summary: {
                totalMentors,
                totalStudents,
                totalMentorGroups,
                avgAttendance,
                avgPerformance
            },
            groups,
            mentorPerformanceBar,
            attendanceDistribution: attendanceBuckets,
            monthlyTrend: monthlyTrendFormatted
        });

    } catch (err) {
        console.error('Admin performance error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   GET /performance/student/:studentId
// @desc    Get the aggregated performance snapshot for a student (Attendance % & Avg Marks)
// @access  Private
router.get('/student/:studentId', auth, async (req, res) => {
    try {
        const performance = await Performance.findOne({ studentId: req.params.studentId });

        if (!performance) {
            return res.status(404).json({
                message: 'No performance data exists for this student yet.',
                attendancePercentage: 0,
                avgMarks: 0,
                riskLevel: 'Low',
                predictedGrade: 'N/A'
            });
        }

        res.json(performance);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// @route   GET /performance/predictions
// @desc    Mentor/Admin GPA predictions using midMarks + semMarks
// @access  Mentor, Admin
router.get('/predictions', auth, authorizeRole('mentor', 'admin', 'Mentor', 'Admin'), async (req, res) => {
    try {
        const { semester, branch, mentorId } = req.query;
        const sem = parseInt(semester, 10);
        if (!sem || sem < 1 || sem > 8) {
            return res.status(400).json({ message: 'Valid semester is required' });
        }

        const studentFilter = { isActive: true, semester: sem };
        if (branch) studentFilter.branch = branch;

        if (req.user.role.toLowerCase() === 'mentor') {
            const mentor = await Mentor.findOne({ userId: req.user._id }).select('_id').lean();
            if (!mentor) return res.status(404).json({ message: 'Mentor profile not found' });
            studentFilter.mentorId = mentor._id;
        } else if (mentorId) {
            studentFilter.mentorId = mentorId;
        }

        const students = await Student.find(studentFilter)
            .populate('userId', 'name')
            .lean();

        const predictions = [];
        for (const student of students) {
            // ── Read stored totals from student.marks[] (set by Admin Marks Management) ──
            // Each subject already has a pre-computed `total` (0–30 scale, via calculateTotal).
            // We average across all subjects to get currentTotal.
            const marksArr = student.marks || [];
            const currSemEntry = marksArr.find(m => m.semester === sem);
            const prevSemEntry = marksArr.find(m => m.semester === sem - 1);

            // currentTotal: avg subject.total for the current semester (0–30 scale)
            let currentTotal = null;
            if (currSemEntry && currSemEntry.subjects && currSemEntry.subjects.length > 0) {
                const subjs = currSemEntry.subjects.filter(s => s.total != null);
                if (subjs.length > 0) {
                    const sumTotal = subjs.reduce((acc, s) => acc + (s.total || 0), 0);
                    currentTotal = Number((sumTotal / subjs.length).toFixed(2));
                }
            }

            // previousSGPA: stored sgpa on the previous semester entry (or fallback to cgpa)
            let previousSGPA = (prevSemEntry && prevSemEntry.sgpa != null) ? prevSemEntry.sgpa : null;
            if (previousSGPA === null && student.cgpa) previousSGPA = student.cgpa;

            console.log(`[performance/predictions] ${student.jntuNo} currentTotal=${currentTotal}/30 previousSGPA=${previousSGPA}`);

            // Only currentTotal is required; skip with insufficientData flag if missing
            if (currentTotal === null) {
                predictions.push({
                    studentId: student._id,
                    studentName: student.userId?.name || 'Unknown',
                    jntuNo: student.jntuNo,
                    currentTotal: null,
                    previousSGPA,
                    predictedGPA: null,
                    riskLevel: 'N/A',
                    confidence: null,
                    insufficientData: true
                });
                continue;
            }

            let mlResp;
            try {
                const mlPayload = { currentTotal };
                if (previousSGPA !== null) mlPayload.previousSGPA = previousSGPA;

                const response = await axios.post(`${ML_SERVICE_URL}/predict-gpa`, mlPayload, { timeout: 3000 });
                mlResp = response.data;
                console.log(`[performance/predictions] ML response for ${student.jntuNo}:`, mlResp);
            } catch (e) {
                // Local fallback: normalise currentTotal to 0-10, blend with previousSGPA
                const normalizedCurrent = (currentTotal / 30) * 10;
                let predictedGPA;
                if (previousSGPA !== null) {
                    predictedGPA = 0.7 * normalizedCurrent + 0.3 * previousSGPA;
                } else {
                    predictedGPA = normalizedCurrent;
                }
                predictedGPA = Number(Math.max(0, Math.min(10, predictedGPA)).toFixed(2));
                const riskLevel = predictedGPA < 5 ? 'HIGH' : predictedGPA <= 7 ? 'MEDIUM' : 'LOW';
                mlResp = { predictedGPA, riskLevel, confidence: 0.8 };
                console.warn(`[performance/predictions] ML unavailable, fallback used for ${student.jntuNo}`);
            }

            predictions.push({
                studentId: student._id,
                studentName: student.userId?.name || 'Unknown',
                jntuNo: student.jntuNo,
                currentTotal,
                previousSGPA,
                predictedGPA: mlResp.predictedGPA ?? mlResp.predictedSGPA,
                riskLevel: mlResp.riskLevel,
                confidence: mlResp.confidence
            });
        }

        console.log('[performance/predictions] prediction array:', predictions);
        res.json({ predictions });
    } catch (err) {
        console.error('Performance predictions error:', err);
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
