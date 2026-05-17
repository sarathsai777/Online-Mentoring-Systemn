const express = require('express');
const router = express.Router();
const Mentor = require('../models/Mentor');
const Student = require('../models/Student');
const User = require('../models/User');
const { auth, authorizeRole } = require('../middleware/authMiddleware');

function getStatus(cgpa, attendance) {
    if (cgpa >= 8 && attendance >= 85) return 'excellent';
    if (cgpa >= 7) return 'good';
    return 'warning';
}

// @route   GET /api/admin/performance/mentors
// @desc    List mentor groups with avg CGPA and student count
// @access  Admin
router.get('/mentors', auth, authorizeRole('admin'), async (req, res) => {
    try {
        const mentors = await Mentor.aggregate([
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
            {
                $project: {
                    mentorId: '$_id',
                    mentorName: '$user.name',
                    department: 1,
                    studentCount: { $size: '$students' },
                    semesters: '$students.semester',
                    cgpas: '$students.cgpa'
                }
            },
            { $match: { studentCount: { $gt: 0 } } },
            {
                $addFields: {
                    avgCGPA: {
                        $round: [
                            {
                                $divide: [
                                    { $reduce: { input: '$cgpas', initialValue: 0, in: { $add: ['$$value', { $ifNull: ['$$this', 0] }] } } },
                                    { $max: [1, '$studentCount'] }
                                ]
                            },
                            1
                        ]
                    },
                    semester: {
                        $cond: {
                            if: { $gt: [{ $size: '$semesters' }, 0] },
                            then: { $round: { $avg: '$semesters' } },
                            else: 0
                        }
                    }
                }
            },
            {
                $project: {
                    mentorId: 1,
                    mentorName: 1,
                    department: 1,
                    semester: 1,
                    studentCount: 1,
                    avgCGPA: 1
                }
            },
            { $sort: { avgCGPA: -1 } }
        ]);

        const result = mentors.map((m) => ({
            mentorId: m.mentorId.toString(),
            mentorName: m.mentorName || 'Unknown',
            department: m.department || 'N/A',
            semester: m.semester ?? 0,
            studentCount: m.studentCount,
            avgCGPA: m.avgCGPA || 0
        }));

        res.json({ mentors: result });
    } catch (err) {
        console.error('Admin performance mentors error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   GET /api/admin/performance/:mentorId
// @desc    Mentor performance detail with students
// @access  Admin
router.get('/:mentorId', auth, authorizeRole('admin'), async (req, res) => {
    try {
        const { mentorId } = req.params;

        const mentor = await Mentor.findById(mentorId, 'department userId')
            .populate('userId', 'name email');

        if (!mentor) {
            return res.status(404).json({ message: 'Mentor not found' });
        }

        const students = await Student.find({ mentorId, isActive: true })
            .populate('userId', 'name email')
            .sort({ jntuNo: 1 })
            .lean();

        const studentsWithStatus = students.map((s) => {
            const cgpa = s.cgpa || 0;
            const attendance = s.attendancePercentage || 0;
            return {
                _id: s._id,
                name: s.userId?.name || 'Unknown',
                jntuNo: s.jntuNo,
                cgpa,
                attendance,
                status: getStatus(cgpa, attendance)
            };
        });

        const avgCGPA = studentsWithStatus.length > 0
            ? Math.round(
                studentsWithStatus.reduce((sum, s) => sum + s.cgpa, 0) / studentsWithStatus.length * 10
            ) / 10
            : 0;

        const primarySemester = students.length > 0
            ? Math.round(
                students.reduce((sum, s) => sum + (s.semester || 0), 0) / students.length
            )
            : 0;

        res.json({
            mentorName: mentor.userId?.name || 'Unknown',
            department: mentor.department || 'N/A',
            semester: primarySemester,
            avgCGPA,
            students: studentsWithStatus
        });
    } catch (err) {
        console.error('Admin performance detail error:', err);
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
