const express = require('express');
const router = express.Router();
const Student = require('../models/Student');
const Mentor = require('../models/Mentor');
const User = require('../models/User');
const Attendance = require('../models/Attendance');
const Marks = require('../models/Marks');
const Performance = require('../models/Performance');
const FinalSemesterPrediction = require('../models/FinalSemesterPrediction');
const RiskGroup = require('../models/RiskGroup');
const RiskGroupMember = require('../models/RiskGroupMember');
const Message = require('../models/Message');
const GroupMessage = require('../models/GroupMessage');
const Resource = require('../models/Resource');
const { auth, authorizeRole } = require('../middleware/authMiddleware');

// @route   GET /dashboard/admin
// @desc    Get comprehensive system-wide analytics
// @access  Admin
router.get('/admin', auth, authorizeRole('admin'), async (req, res) => {
    try {
        const { semester, branch, timeRange = '30' } = req.query;
        
        // Basic counts
        const totalStudents = await Student.countDocuments({ isActive: true });
        const totalMentors = await Mentor.countDocuments({ isActive: true });
        const totalUsers = await User.countDocuments({ isActive: true });

        // Filter by branch if specified
        let studentFilter = { isActive: true };
        if (branch) studentFilter.branch = branch;

        // Department-wise distribution
        const departmentStats = await Student.aggregate([
            { $match: studentFilter },
            {
                $group: {
                    _id: '$branch',
                    count: { $sum: 1 },
                    avgAttendance: { $avg: '$attendancePercentage' }
                }
            },
            { $sort: { count: -1 } }
        ]);

        // Risk level distribution
        const riskDistribution = await Performance.aggregate([
            {
                $lookup: {
                    from: 'students',
                    localField: 'studentId',
                    foreignField: '_id',
                    as: 'student'
                }
            },
            { $unwind: '$student' },
            { $match: { 'student.isActive': true, ...(branch && { 'student.branch': branch }) } },
            {
                $group: {
                    _id: '$riskLevel',
                    count: { $sum: 1 }
                }
            }
        ]);

        // Attendance trends (last 30 days)
        const attendanceTrends = await Attendance.aggregate([
            {
                $match: {
                    date: { $gte: new Date(Date.now() - parseInt(timeRange) * 24 * 60 * 60 * 1000) },
                    ...(branch && { branch })
                }
            },
            {
                $group: {
                    _id: {
                        year: { $year: '$date' },
                        month: { $month: '$date' },
                        day: { $dayOfMonth: '$date' }
                    },
                    present: { $sum: { $cond: [{ $eq: ['$status', 'Present'] }, 1, 0] } },
                    absent: { $sum: { $cond: [{ $eq: ['$status', 'Absent'] }, 1, 0] } },
                    total: { $sum: 1 }
                }
            },
            { $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1 } },
            { $limit: 30 }
        ]);

        // Performance metrics
        const performanceMetrics = await Performance.aggregate([
            {
                $lookup: {
                    from: 'students',
                    localField: 'studentId',
                    foreignField: '_id',
                    as: 'student'
                }
            },
            { $unwind: '$student' },
            { $match: { 'student.isActive': true, ...(branch && { 'student.branch': branch }) } },
            {
                $group: {
                    _id: null,
                    avgAttendance: { $avg: '$attendancePercentage' },
                    avgMarks: { $avg: '$avgMarks' },
                    avgGPA: { $avg: '$gpa' },
                    highRiskCount: {
                        $sum: { $cond: [{ $eq: ['$riskLevel', 'HIGH'] }, 1, 0] }
                    },
                    totalStudents: { $sum: 1 }
                }
            }
        ]);

        // Recent activity
        const recentActivity = {
            newUsers: await User.countDocuments({ 
                createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } 
            }),
            messagesSent: await Message.countDocuments({ 
                createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } 
            }),
            resourcesUploaded: await Resource.countDocuments({ 
                createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } 
            })
        };

        // Top performing students
        const topStudents = await Performance.find({ semester: parseInt(semester) || 1 })
            .populate({
                path: 'studentId',
                match: { isActive: true },
                populate: { path: 'userId', select: 'name email' }
            })
            .sort({ gpa: -1 })
            .limit(10);

        // Students needing attention
        const needAttention = await Performance.find({ 
            riskLevel: 'HIGH',
            semester: parseInt(semester) || 1
        })
            .populate({
                path: 'studentId',
                match: { isActive: true },
                populate: { path: 'userId', select: 'name email' }
            })
            .sort({ avgMarks: 1 })
            .limit(10);

        res.json({
            overview: {
                totalStudents,
                totalMentors,
                totalUsers,
                activeUsers: totalUsers
            },
            departmentStats,
            riskDistribution: riskDistribution.reduce((acc, item) => {
                acc[item._id] = item.count;
                return acc;
            }, {}),
            attendanceTrends,
            performanceMetrics: performanceMetrics[0] || {
                avgAttendance: 0,
                avgMarks: 0,
                avgGPA: 0,
                highRiskCount: 0,
                totalStudents: 0
            },
            recentActivity,
            topStudents: topStudents.filter(p => p.studentId),
            needAttention: needAttention.filter(p => p.studentId)
        });

    } catch (err) {
        console.error('Admin dashboard error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   GET /dashboard/mentor/:mentorId
// @desc    Get comprehensive mentor-specific analytics
// @access  Admin, Mentor (own) and /dashboard/mentor/me alias for logged-in mentor
router.get('/mentor/:mentorId', auth, async (req, res) => {
    try {
        let { mentorId } = req.params;
        const { semester } = req.query;

        const userRole = (req.user.role || '').toLowerCase();

        console.log('Mentor dashboard request', {
            pathParam: mentorId,
            userId: req.user._id,
            userRole
        });

        // Support /dashboard/mentor/me for logged-in mentor
        if (mentorId === 'me') {
            if (userRole !== 'mentor') {
                return res.status(403).json({ message: 'Access denied: Mentor only endpoint' });
            }
            mentorId = req.user._id.toString();
        }

        // Only admin and mentors can access mentor dashboards
        if (userRole !== 'admin' && userRole !== 'mentor') {
            return res.status(403).json({ message: 'Access denied' });
        }

        // Mentors can only view their own dashboard
        if (userRole === 'mentor' && req.user._id.toString() !== mentorId) {
            return res.status(403).json({ message: 'Access denied' });
        }

        // Get mentor info
        const mentor = await Mentor.findOne({ userId: mentorId, isActive: true })
            .populate('userId', 'name email department');

        if (!mentor) {
            return res.status(404).json({ message: 'Mentor profile not found' });
        }

        console.log('Resolved mentor ID for dashboard:', mentor._id);

        // Get mentor's students
        const students = await Student.find({ 
            mentorId: mentor._id, 
            isActive: true 
        }).populate('userId', 'name email profilePicture');

        console.log(`Found ${students.length} assigned students for dashboard`);

        // Add attendance data from SubjectAttendance (where Admin enters data)
        const SubjectAttendance = require('../models/SubjectAttendance');
        const studentsWithAttendance = await Promise.all(students.map(async (student) => {
            try {
                const records = await SubjectAttendance.find({
                    studentId: student._id,
                    semester: student.semester
                });
                const totalAttended = records.reduce((sum, r) => sum + (r.attendedClasses || 0), 0);
                const totalClasses = records.reduce((sum, r) => sum + (r.totalClasses || 0), 0);
                const attendancePercentage = totalClasses > 0
                    ? Math.round((totalAttended / totalClasses) * 100)
                    : null;
                return { ...student.toObject(), attendancePercentage };
            } catch (err) {
                console.error(`Error calculating attendance for student ${student._id}:`, err);
                return { ...student.toObject(), attendancePercentage: null };
            }
        }));

        const studentIds = students.map(s => s._id);

        // Student statistics
        const totalStudents = students.length;
        const studentsByBranch = students.reduce((acc, student) => {
            acc[student.branch] = (acc[student.branch] || 0) + 1;
            return acc;
        }, {});

        // Performance metrics for mentor's students
        const performanceMetrics = await Performance.aggregate([
            { $match: { studentId: { $in: studentIds } } },
            {
                $group: {
                    _id: null,
                    avgAttendance: { $avg: '$attendancePercentage' },
                    avgMarks: { $avg: '$avgMarks' },
                    avgGPA: { $avg: '$gpa' },
                    highRiskCount: {
                        $sum: { $cond: [{ $eq: ['$riskLevel', 'HIGH'] }, 1, 0] }
                    },
                    mediumRiskCount: {
                        $sum: { $cond: [{ $eq: ['$riskLevel', 'MEDIUM'] }, 1, 0] }
                    },
                    lowRiskCount: {
                        $sum: { $cond: [{ $eq: ['$riskLevel', 'LOW'] }, 1, 0] }
                    }
                }
            }
        ]);

        // Ensure performanceMetrics[0] exists even if no data
        const pMetrics = performanceMetrics[0] || {
            avgAttendance: 0,
            avgMarks: 0,
            avgGPA: 0,
            highRiskCount: 0,
            mediumRiskCount: 0,
            lowRiskCount: 0
        };

        // Recent attendance summary (no daily records, using SubjectAttendance now)
        const recentAttendance = [];

        // Risk group information
        const riskGroups = await RiskGroup.find({ 
            mentorId: mentor._id, 
            isActive: true 
        });

        const riskGroupIds = riskGroups.map(g => g._id);
        const riskGroupMembers = await RiskGroupMember.find({
            groupId: { $in: riskGroupIds },
            isActive: true
        }).populate('studentId');

        // Recent predictions
        const recentPredictions = await FinalSemesterPrediction.find({
            studentId: { $in: studentIds },
            semester: parseInt(semester) || 1
        })
        .populate('studentId', 'userId jntuNo')
        .sort({ predictionDate: -1 })
        .limit(10);

        // Communication activity
        const communicationStats = await Message.aggregate([
            {
                $match: {
                    $or: [
                        { senderId: { $in: studentIds } },
                        { receiverId: { $in: studentIds } }
                    ],
                    createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
                }
            },
            {
                $group: {
                    _id: null,
                    totalMessages: { $sum: 1 }
                }
            }
        ]);

        // Top and bottom performing students
        const topPerformers = await Performance.find({ 
            studentId: { $in: studentIds },
            semester: parseInt(semester) || 1
        })
            .populate({
                path: 'studentId',
                populate: { path: 'userId', select: 'name email' }
            })
            .sort({ gpa: -1 })
            .limit(5);

        const needAttention = await Performance.find({ 
            studentId: { $in: studentIds },
            riskLevel: 'HIGH',
            semester: parseInt(semester) || 1
        })
            .populate({
                path: 'studentId',
                populate: { path: 'userId', select: 'name email' }
            })
            .sort({ avgMarks: 1 })
            .limit(5);

        res.json({
            mentor: {
                id: mentor._id,
                name: mentor.userId.name,
                email: mentor.userId.email,
                department: mentor.department,
                maxStudents: mentor.maxStudents,
                currentStudents: totalStudents
            },
            students: studentsWithAttendance,
            studentStats: {
                total: totalStudents,
                byBranch: studentsByBranch,
                riskDistribution: {
                    high: pMetrics.highRiskCount,
                    medium: pMetrics.mediumRiskCount,
                    low: pMetrics.lowRiskCount
                }
            },
            performanceMetrics: pMetrics,
            attendanceStats: recentAttendance.reduce((acc, item) => {
                acc[item._id] = item.count;
                return acc;
            }, {}),
            riskGroups: {
                total: riskGroups.length,
                totalMembers: riskGroupMembers.length,
                groups: riskGroups.map(g => ({
                    id: g._id,
                    name: g.groupName,
                    riskLevel: g.riskLevel,
                    studentCount: g.studentCount,
                    interventionRequired: g.interventionRequired
                }))
            },
            recentPredictions: recentPredictions.map(p => ({
                studentId: p.studentId?._id,
                name: p.studentId?.userId?.name || 'Student',
                jntuNo: p.studentId?.jntuNo || 'N/A',
                predictedGPA: p.predictedFinalGPA,
                riskLevel: p.riskLevel,
                confidence: p.predictionConfidence,
                predictionDate: p.predictionDate
            })),
            communicationStats: {
                messagesThisWeek: communicationStats[0]?.totalMessages || 0
            },
            topPerformers: topPerformers.map(p => ({
                studentId: p.studentId?._id,
                name: p.studentId?.userId?.name || 'Student',
                jntuNo: p.studentId?.jntuNo || 'N/A',
                gpa: p.gpa,
                attendance: p.attendancePercentage
            })),
            needAttention: needAttention.map(p => ({
                studentId: p.studentId?._id,
                name: p.studentId?.userId?.name || 'Student',
                jntuNo: p.studentId?.jntuNo || 'N/A',
                gpa: p.gpa,
                attendance: p.attendancePercentage,
                riskLevel: p.riskLevel
            }))
        });

    } catch (err) {
        console.error('Mentor dashboard error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   GET /dashboard/student/me
// @desc    Get dashboard for the currently logged-in student (resolves userId → Student)
// @access  Student
router.get('/student/me', auth, async (req, res) => {
    try {
        if ((req.user.role || '').toLowerCase() !== 'student') {
            return res.status(403).json({ message: 'Access denied: Student only endpoint' });
        }

        const { semester } = req.query;

        const student = await Student.findOne({ userId: req.user._id })
            .populate('userId', 'name email profilePicture')
            .populate('mentorId', 'userId name department');

        if (!student) {
            return res.status(404).json({ message: 'Student profile not found. Please contact admin.' });
        }

        return buildStudentDashboard(student, semester, res);
    } catch (err) {
        console.error('Student me dashboard error:', err);
        res.status(500).json({ error: err.message });
    }
});

// ─── Student sub-dashboard routes (all resolve via JWT req.user) ──────────────

// Helper: resolve logged-in user → Student document
async function resolveStudent(req, res) {
    const student = await Student.findOne({ userId: req.user._id });
    if (!student) {
        res.status(404).json({ message: 'Student profile not found. Contact admin.' });
        return null;
    }
    return student;
}

// Helper: grade from percentage
function calcGrade(pct) {
    if (pct >= 90) return 'O';
    if (pct >= 80) return 'A+';
    if (pct >= 70) return 'A';
    if (pct >= 60) return 'B+';
    if (pct >= 50) return 'B';
    if (pct >= 40) return 'C';
    return 'F';
}

// @route   GET /dashboard/student/attendance
// @access  Student
router.get('/student/attendance', auth, async (req, res) => {
    try {
        const student = await resolveStudent(req, res);
        if (!student) return;

        const SubjectAttendance = require('../models/SubjectAttendance');
        const records = await SubjectAttendance.find({
            studentId: student._id,
            semester: student.semester
        }).sort({ subject: 1 });

        const subjects = records.map(r => {
            const pct = r.totalClasses > 0
                ? Math.round((r.attendedClasses / r.totalClasses) * 100)
                : 0;
            return {
                subject: r.subject,
                totalClasses: r.totalClasses || 0,
                attendedClasses: r.attendedClasses || 0,
                percentage: pct,
                status: pct >= 75 ? 'Good' : 'Low Attendance'
            };
        });

        const totalAttended = subjects.reduce((s, r) => s + r.attendedClasses, 0);
        const totalClasses  = subjects.reduce((s, r) => s + r.totalClasses, 0);
        const overall = totalClasses > 0 ? Math.round((totalAttended / totalClasses) * 100) : 0;

        res.json({ overall, subjects, semester: student.semester });
    } catch (err) {
        console.error('Student attendance dashboard error:', err);
        res.status(500).json({ message: 'Server error. Please try again.' });
    }
});

// @route   GET /dashboard/student/marks
// @access  Student
router.get('/student/marks', auth, async (req, res) => {
    try {
        const student = await resolveStudent(req, res);
        if (!student) return;

        // Prefer new Student.marks structure (Admin Marks Management)
        const studentMarks = student.marks || [];
        if (studentMarks.length > 0) {
            const semesterList = studentMarks.map((m) => ({
                semester: m.semester,
                subjects: (m.subjects || []).map((s) => ({
                    name: s.subjectName,
                    mid1: s.mid1 || 0,
                    mid2: s.mid2 || 0,
                    internal: s.internal || 0,
                    external: 0,
                    total: s.total || 0,
                    grade: calcGrade(s.total || 0)
                })),
                sgpa: m.sgpa != null ? m.sgpa : 0
            }));

            const gradeCounts = {};
            studentMarks.forEach((m) => {
                (m.subjects || []).forEach((s) => {
                    const g = calcGrade(s.total || 0);
                    gradeCounts[g] = (gradeCounts[g] || 0) + 1;
                });
            });
            const gradeDistribution = Object.entries(gradeCounts).map(([grade, count]) => ({ grade, count }));

            return res.json({
                semesters: semesterList,
                gradeDistribution,
                cgpa: student.cgpa || 0,
                currentSemester: student.semester
            });
        }

        // Fallback: old Marks model
        const allMarks = await Marks.find({ studentId: student._id }).sort({ semester: 1, subject: 1 });

        const semMap = {};
        allMarks.forEach(m => {
            const sem = m.semester;
            if (!semMap[sem]) semMap[sem] = { semester: sem, subjects: [], sgpa: 0 };
            const pct = m.total != null ? m.total : (m.internalMarks || 0) + (m.externalMarks || 0);
            semMap[sem].subjects.push({
                name: m.subject,
                mid1: m.examType === 'MID1' ? (m.internalMarks || 0) : (m.examType !== 'MID2' ? (m.internalMarks || 0) : 0),
                mid2: m.examType === 'MID2' ? (m.internalMarks || 0) : 0,
                internal: m.internalMarks || 0,
                external: m.externalMarks || 0,
                total: pct,
                grade: m.grade || calcGrade(pct)
            });
        });

        const Performance = require('../models/Performance');
        const perfRecords = await Performance.find({ studentId: student._id }).sort({ semester: 1 });
        perfRecords.forEach(p => {
            if (semMap[p.semester]) semMap[p.semester].sgpa = p.gpa || 0;
        });

        const semesterList = Object.values(semMap);

        const gradeCounts = {};
        allMarks.forEach(m => {
            const g = m.grade || calcGrade(m.total || 0);
            gradeCounts[g] = (gradeCounts[g] || 0) + 1;
        });
        const gradeDistribution = Object.entries(gradeCounts).map(([grade, count]) => ({ grade, count }));

        const latestPerf = perfRecords.length > 0 ? perfRecords[perfRecords.length - 1] : null;
        const cgpa = student.cgpa || latestPerf?.gpa || 0;

        res.json({ semesters: semesterList, gradeDistribution, cgpa, currentSemester: student.semester });
    } catch (err) {
        console.error('Student marks dashboard error:', err);
        res.status(500).json({ message: 'Server error. Please try again.' });
    }
});

// @route   GET /dashboard/student/performance
// @access  Student
router.get('/student/performance', auth, async (req, res) => {
    try {
        const student = await resolveStudent(req, res);
        if (!student) return;

        const Performance = require('../models/Performance');
        const perfRecords = await Performance.find({ studentId: student._id }).sort({ semester: 1 });

        const sgpaTrend = perfRecords.map(p => ({
            semester: p.semester,
            sgpa: p.gpa || 0,
            attendancePercentage: p.attendancePercentage || 0,
            riskLevel: p.riskLevel || 'LOW'
        }));

        // Latest semester stats
        const latest = perfRecords.length > 0 ? perfRecords[perfRecords.length - 1] : null;

        // Compute predicted final marks from mid1+mid2 for current semester
        const SubjectAttendance = require('../models/SubjectAttendance');
        const currentMarks = await Marks.find({ studentId: student._id, semester: student.semester });
        const mid1Records = currentMarks.filter(m => m.examType === 'MID1');
        const mid2Records = currentMarks.filter(m => m.examType === 'MID2');

        let predictedFinalMarks = 0;
        if (mid1Records.length > 0 || mid2Records.length > 0) {
            const avgMid1 = mid1Records.reduce((s, m) => s + (m.internalMarks || 0), 0) / Math.max(mid1Records.length, 1);
            const avgMid2 = mid2Records.reduce((s, m) => s + (m.internalMarks || 0), 0) / Math.max(mid2Records.length, 1);
            predictedFinalMarks = Math.round(((avgMid1 + avgMid2) / 2) * 2); // scale to 100
        } else if (latest) {
            predictedFinalMarks = Math.round((latest.avgMarks || 0));
        }

        const overallPercentage = latest?.avgMarks || (
            sgpaTrend.length > 0
                ? Math.round(sgpaTrend.reduce((s, t) => s + t.sgpa, 0) / sgpaTrend.length * 10)
                : 0
        );

        let remark = 'Needs Improvement';
        if (overallPercentage >= 80) remark = 'Excellent';
        else if (overallPercentage >= 60) remark = 'Good';

        res.json({
            overallPercentage,
            predictedFinalMarks,
            remark,
            sgpaTrend,
            currentSemester: student.semester,
            cgpa: student.cgpa || latest?.gpa || 0,
            riskLevel: latest?.riskLevel || 'LOW'
        });
    } catch (err) {
        console.error('Student performance dashboard error:', err);
        res.status(500).json({ message: 'Server error. Please try again.' });
    }
});

// @route   GET /dashboard/student/communication
// @access  Student
router.get('/student/communication', auth, async (req, res) => {
    try {
        const student = await resolveStudent(req, res);
        if (!student) return;

        // Get all groups this student belongs to
        const groups = await RiskGroupMember.find({ studentId: student._id, isActive: true })
            .populate('groupId', 'groupName riskLevel interventionType description');

        // Get recent messages received by this student
        const recentMessages = await Message.find({
            $or: [{ receiverId: student._id }, { senderId: student._id }]
        })
        .sort({ createdAt: -1 })
        .limit(50)
        .populate('senderId', 'name role');

        res.json({
            groups: groups.map(g => ({
                id: g.groupId?._id,
                name: g.groupId?.groupName || 'Study Group',
                riskLevel: g.groupId?.riskLevel,
                interventionType: g.groupId?.interventionType,
                description: g.groupId?.description || ''
            })),
            recentMessages: recentMessages.map(m => ({
                id: m._id,
                senderName: m.senderId?.name || 'Unknown',
                senderRole: m.senderRole || 'mentor',
                content: m.content,
                createdAt: m.createdAt
            })),
            totalUnread: recentMessages.filter(m => !m.isRead && m.receiverId?.toString() === student._id.toString()).length
        });
    } catch (err) {
        console.error('Student communication dashboard error:', err);
        res.status(500).json({ message: 'Server error. Please try again.' });
    }
});

// @route   POST /dashboard/student/communication/send
// @access  Student
router.post('/student/communication/send', auth, async (req, res) => {
    try {
        const student = await resolveStudent(req, res);
        if (!student) return;

        const { content, receiverId } = req.body;
        if (!content?.trim()) return res.status(400).json({ message: 'Message content is required.' });

        const targetId = receiverId || student.mentorId;
        if (!targetId) return res.status(400).json({ message: 'No recipient found.' });

        const msg = new Message({
            senderId: student._id,
            receiverId: targetId,
            content: content.trim(),
            senderRole: 'student',
            isRead: false
        });
        await msg.save();

        res.json({ message: 'Message sent.', id: msg._id, createdAt: msg.createdAt });
    } catch (err) {
        console.error('Student send message error:', err);
        res.status(500).json({ message: 'Server error. Please try again.' });
    }
});

// ─────────────────────────────────────────────────────────────────────────────

// @route   GET /dashboard/student/:studentId
// @desc    Get comprehensive student-specific overview
// @access  Admin, Mentor, Student (own)
router.get('/student/:studentId', auth, async (req, res) => {
    try {
        let studentId = req.params.studentId;
        const { semester } = req.query;
        const userRole = (req.user.role || '').toLowerCase();

        // If the student passes their own User._id, resolve it to the Student document
        let student = await Student.findById(studentId)
            .populate('userId', 'name email profilePicture')
            .populate('mentorId', 'userId name department');

        // Fallback: maybe the caller passed userId instead of Student _id
        if (!student) {
            student = await Student.findOne({ userId: studentId })
                .populate('userId', 'name email profilePicture')
                .populate('mentorId', 'userId name department');
        }

        if (!student) {
            return res.status(404).json({ message: 'Student not found' });
        }

        // Check permissions
        if (userRole === 'student' && req.user._id.toString() !== student.userId._id.toString()) {
            return res.status(403).json({ message: 'Access denied' });
        }

        if (userRole === 'mentor') {
            if (student.mentorId?.toString() !== req.user._id.toString()) {
                return res.status(403).json({ message: 'Access denied' });
            }
        }

        return buildStudentDashboard(student, semester, res);
    } catch (err) {
        console.error('Student dashboard error:', err);
        res.status(500).json({ error: err.message });
    }
});

// Shared helper: builds and sends the full student dashboard response
async function buildStudentDashboard(student, semester, res) {
    try {
        const studentId = student._id;

        // Get current performance
        const currentPerformance = semester 
            ? await Performance.findOne({ studentId, semester: parseInt(semester) })
            : await Performance.findOne({ studentId }).sort({ semester: -1 });

        // Get attendance statistics
        const attendanceStats = await Attendance.aggregate([
            { $match: { studentId } },
            {
                $group: {
                    _id: null,
                    total: { $sum: 1 },
                    present: { $sum: { $cond: [{ $eq: ['$status', 'Present'] }, 1, 0] } },
                    absent: { $sum: { $cond: [{ $eq: ['$status', 'Absent'] }, 1, 0] } },
                    late: { $sum: { $cond: [{ $eq: ['$status', 'Late'] }, 1, 0] } },
                    leave: { $sum: { $cond: [{ $eq: ['$status', 'Leave'] }, 1, 0] } }
                }
            }
        ]);

        // Get marks statistics
        const marksStats = await Marks.aggregate([
            { $match: { studentId } },
            {
                $group: {
                    _id: null,
                    totalSubjects: { $addToSet: '$subject' },
                    avgMarks: { $avg: '$total' },
                    highestMark: { $max: '$total' },
                    lowestMark: { $min: '$total' },
                    totalExams: { $sum: 1 }
                }
            }
        ]);

        // Get recent predictions
        const predictions = await FinalSemesterPrediction.find({ studentId })
            .sort({ semester: -1 })
            .limit(3);

        // Get recent risk group memberships
        const riskMemberships = await RiskGroupMember.find({
            studentId,
            isActive: true
        })
        .populate('groupId', 'groupName riskLevel interventionType');

        // Recent activity
        const recentActivity = {
            messagesReceived: await Message.countDocuments({
                receiverId: studentId,
                createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
            }),
            messagesSent: await Message.countDocuments({
                senderId: studentId,
                createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
            })
        };

        // Attendance trend (last 30 days)
        const attendanceTrend = await Attendance.find({
            studentId,
            date: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }
        })
        .sort({ date: -1 })
        .limit(30);

        // Calculate dynamic attendance from SubjectAttendance
        const SubjectAttendance = require('../models/SubjectAttendance');
        const subjectAttendanceRecords = await SubjectAttendance.find({
            studentId,
            semester: student.semester
        });
        const totalAttended = subjectAttendanceRecords.reduce((sum, r) => sum + (r.attendedClasses || 0), 0);
        const totalClasses = subjectAttendanceRecords.reduce((sum, r) => sum + (r.totalClasses || 0), 0);
        const dynamicAttendancePct = totalClasses > 0 ? Math.round((totalAttended / totalClasses) * 100) : 0;

        res.json({
            student: {
                id: student._id,
                name: student.userId.name,
                email: student.userId.email,
                profilePicture: student.userId.profilePicture,
                jntuNo: student.jntuNo,
                branch: student.branch,
                semester: student.semester,
                section: student.section,
                mentor: student.mentorId ? {
                    id: student.mentorId._id,
                    name: student.mentorId.userId.name,
                    department: student.mentorId.department
                } : null
            },
            performance: (() => {
                const base = currentPerformance ? (currentPerformance.toObject ? currentPerformance.toObject() : currentPerformance) : {
                    attendancePercentage: 0,
                    avgMarks: 0,
                    gpa: 0,
                    riskLevel: 'LOW'
                };
                return {
                    ...base,
                    attendancePercentage: dynamicAttendancePct || base.attendancePercentage || 0,
                    gpa: (student.cgpa != null && student.cgpa > 0) ? student.cgpa : (base.gpa || 0)
                };
            })(),
            attendanceStats: attendanceStats[0] || {
                total: 0,
                present: 0,
                absent: 0,
                late: 0,
                leave: 0
            },
            marksStats: marksStats[0] ? {
                ...marksStats[0],
                totalSubjects: marksStats[0].totalSubjects.length
            } : {
                totalSubjects: 0,
                avgMarks: 0,
                highestMark: 0,
                lowestMark: 0,
                totalExams: 0
            },
            predictions: predictions.map(p => ({
                semester: p.semester,
                predictedGPA: p.predictedFinalGPA,
                riskLevel: p.riskLevel,
                confidence: p.predictionConfidence,
                predictionDate: p.predictionDate
            })),
            riskMemberships: riskMemberships.map(m => ({
                groupName: m.groupId.groupName,
                riskLevel: m.groupId.riskLevel,
                interventionType: m.groupId.interventionType,
                interventionStatus: m.interventionStatus,
                assignedDate: m.assignedDate
            })),
            recentActivity,
            attendanceTrend: attendanceTrend.map(a => ({
                date: a.date,
                status: a.status,
                remarks: a.remarks
            }))
        });

    } catch (err) {
        console.error('Student dashboard build error:', err);
        res.status(500).json({ error: err.message });
    }
}

// @route   GET /dashboard/stats/overview
// @desc    Get quick overview stats for all roles
// @access  Private
router.get('/stats/overview', auth, async (req, res) => {
    try {
        const userRole = req.user.role;
        let stats = {};

        if (userRole === 'admin') {
            stats = {
                totalStudents: await Student.countDocuments({ isActive: true }),
                totalMentors: await Mentor.countDocuments({ isActive: true }),
                highRiskStudents: await Performance.countDocuments({ riskLevel: 'HIGH' }),
                pendingInterventions: await RiskGroupMember.countDocuments({ 
                    interventionStatus: 'pending',
                    isActive: true 
                }),
                totalMessages: await Message.countDocuments({
                    createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) }
                })
            };
        } else if (userRole === 'mentor') {
            const mentor = await Mentor.findOne({ userId: req.user._id });
            const students = await Student.find({ mentorId: mentor._id, isActive: true });
            const studentIds = students.map(s => s._id);

            stats = {
                totalStudents: students.length,
                highRiskStudents: await Performance.countDocuments({ 
                    studentId: { $in: studentIds },
                    riskLevel: 'HIGH' 
                }),
                pendingInterventions: await RiskGroupMember.countDocuments({
                    groupId: { $in: await RiskGroup.find({ mentorId: mentor._id }).select('_id') },
                    interventionStatus: 'pending',
                    isActive: true
                }),
                unreadMessages: await Message.countDocuments({
                    receiverId: req.user._id,
                    isRead: false
                })
            };
        } else if (userRole === 'student') {
            const performance = await Performance.findOne({ studentId: req.user._id });
            
            stats = {
                attendancePercentage: performance?.attendancePercentage || 0,
                avgMarks: performance?.avgMarks || 0,
                gpa: performance?.gpa || 0,
                riskLevel: performance?.riskLevel || 'LOW',
                unreadMessages: await Message.countDocuments({
                    receiverId: req.user._id,
                    isRead: false
                })
            };
        }

        res.json(stats);

    } catch (err) {
        console.error('Overview stats error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   GET /dashboard/mentor/me
// @desc    Get comprehensive mentor-specific analytics for the logged-in mentor
// @access  Mentor
router.get('/mentor/me', auth, authorizeRole('Mentor', 'mentor'), async (req, res) => {
    try {
        console.log('Fetching dashboard for mentor User ID:', req.user._id);
        console.log('User role:', req.user.role);
        
        const mentor = await Mentor.findOne({ userId: req.user._id, isActive: true })
            .populate('userId', 'name email department');

        if (!mentor) {
            console.error('Mentor profile not found for user:', req.user._id);
            return res.status(404).json({ message: 'Mentor profile not found' });
        }

        console.log('Found Mentor ID:', mentor._id);
        const { semester } = req.query;

        // Get mentor's students
        const students = await Student.find({ 
            mentorId: mentor._id, 
            isActive: true 
        }).populate('userId', 'name email profilePicture');

        console.log(`Found ${students.length} assigned students`);
        
        // Add attendance data from SubjectAttendance (where Admin enters data)
        const SubjectAttendanceModel = require('../models/SubjectAttendance');
        const studentsWithAttendance = await Promise.all(students.map(async (student) => {
            try {
                const records = await SubjectAttendanceModel.find({
                    studentId: student._id,
                    semester: student.semester
                });
                const totalAttended = records.reduce((sum, r) => sum + (r.attendedClasses || 0), 0);
                const totalClasses = records.reduce((sum, r) => sum + (r.totalClasses || 0), 0);
                const attendancePercentage = totalClasses > 0
                    ? Math.round((totalAttended / totalClasses) * 100)
                    : null;
                return { ...student.toObject(), attendancePercentage };
            } catch (err) {
                console.error(`Error calculating attendance for student ${student._id}:`, err);
                return { ...student.toObject(), attendancePercentage: null };
            }
        }));

        const studentIds = students.map(s => s._id);

        // Student statistics
        const totalStudents = students.length;
        const studentsByBranch = students.reduce((acc, student) => {
            acc[student.branch] = (acc[student.branch] || 0) + 1;
            return acc;
        }, {});

        // Performance metrics for mentor's students
        const performanceMetrics = await Performance.aggregate([
            { $match: { studentId: { $in: studentIds } } },
            {
                $group: {
                    _id: null,
                    avgAttendance: { $avg: '$attendancePercentage' },
                    avgMarks: { $avg: '$avgMarks' },
                    avgGPA: { $avg: '$gpa' },
                    highRiskCount: {
                        $sum: { $cond: [{ $eq: ['$riskLevel', 'HIGH'] }, 1, 0] }
                    },
                    mediumRiskCount: {
                        $sum: { $cond: [{ $eq: ['$riskLevel', 'MEDIUM'] }, 1, 0] }
                    },
                    lowRiskCount: {
                        $sum: { $cond: [{ $eq: ['$riskLevel', 'LOW'] }, 1, 0] }
                    }
                }
            }
        ]);

        // Ensure performanceMetrics[0] exists even if no data
        const pMetrics = performanceMetrics[0] || {
            avgAttendance: 0,
            avgMarks: 0,
            avgGPA: 0,
            highRiskCount: 0,
            mediumRiskCount: 0,
            lowRiskCount: 0
        };

        // Recent attendance for mentor's students
        const recentAttendance = await Attendance.aggregate([
            {
                $match: {
                    studentId: { $in: studentIds },
                    date: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
                }
            },
            {
                $group: {
                    _id: '$status',
                    count: { $sum: 1 }
                }
            }
        ]);

        // Risk group information
        const riskGroups = await RiskGroup.find({ 
            mentorId: mentor._id, 
            isActive: true 
        });

        const riskGroupIds = riskGroups.map(g => g._id);
        const riskGroupMembers = await RiskGroupMember.find({
            groupId: { $in: riskGroupIds },
            isActive: true
        }).populate('studentId');

        // Recent predictions
        const recentPredictions = await FinalSemesterPrediction.find({
            studentId: { $in: studentIds },
            semester: parseInt(semester) || 1
        })
        .populate('studentId', 'userId jntuNo')
        .sort({ predictionDate: -1 })
        .limit(10);

        // Communication activity
        const communicationStats = await Message.aggregate([
            {
                $match: {
                    $or: [
                        { senderId: { $in: studentIds } },
                        { receiverId: { $in: studentIds } }
                    ],
                    createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
                }
            },
            {
                $group: {
                    _id: null,
                    totalMessages: { $sum: 1 }
                }
            }
        ]);

        // Top and bottom performing students
        const topPerformers = await Performance.find({ 
            studentId: { $in: studentIds },
            semester: parseInt(semester) || 1
        })
            .populate({
                path: 'studentId',
                populate: { path: 'userId', select: 'name email' }
            })
            .sort({ gpa: -1 })
            .limit(5);

        const needAttention = await Performance.find({ 
            studentId: { $in: studentIds },
            riskLevel: 'HIGH',
            semester: parseInt(semester) || 1
        })
            .populate({
                path: 'studentId',
                populate: { path: 'userId', select: 'name email' }
            })
            .sort({ avgMarks: 1 })
            .limit(5);

        res.json({
            mentor: {
                id: mentor._id,
                name: mentor.userId.name,
                email: mentor.userId.email,
                department: mentor.department,
                maxStudents: mentor.maxStudents,
                currentStudents: totalStudents
            },
            students: studentsWithAttendance,
            studentStats: {
                total: totalStudents,
                byBranch: studentsByBranch,
                riskDistribution: {
                    high: pMetrics.highRiskCount,
                    medium: pMetrics.mediumRiskCount,
                    low: pMetrics.lowRiskCount
                }
            },
            performanceMetrics: pMetrics,
            attendanceStats: recentAttendance.reduce((acc, item) => {
                acc[item._id] = item.count;
                return acc;
            }, {}),
            riskGroups: {
                total: riskGroups.length,
                totalMembers: riskGroupMembers.length,
                groups: riskGroups.map(g => ({
                    id: g._id,
                    name: g.groupName,
                    riskLevel: g.riskLevel,
                    studentCount: g.studentCount,
                    interventionRequired: g.interventionRequired
                }))
            },
            recentPredictions: recentPredictions.map(p => ({
                studentId: p.studentId?._id,
                name: p.studentId?.userId?.name || 'Student',
                jntuNo: p.studentId?.jntuNo || 'N/A',
                predictedGPA: p.predictedFinalGPA,
                riskLevel: p.riskLevel,
                confidence: p.predictionConfidence,
                predictionDate: p.predictionDate
            })),
            communicationStats: {
                messagesThisWeek: communicationStats[0]?.totalMessages || 0
            },
            topPerformers: topPerformers.map(p => ({
                studentId: p.studentId?._id,
                name: p.studentId?.userId?.name || 'Student',
                jntuNo: p.studentId?.jntuNo || 'N/A',
                gpa: p.gpa,
                attendance: p.attendancePercentage
            })),
            needAttention: needAttention.map(p => ({
                studentId: p.studentId?._id,
                name: p.studentId?.userId?.name || 'Student',
                jntuNo: p.studentId?.jntuNo || 'N/A',
                gpa: p.gpa,
                attendance: p.attendancePercentage,
                riskLevel: p.riskLevel
            }))
        });

    } catch (err) {
        console.error('Mentor me dashboard error:', err);
        res.status(500).json({ message: 'Error loading mentor dashboard data', error: err.message });
    }
});

module.exports = router;
