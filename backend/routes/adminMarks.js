const express = require('express');
const router = express.Router();
const Student = require('../models/Student');
const User = require('../models/User');
const Mentor = require('../models/Mentor');
const { auth, authorizeRole } = require('../middleware/authMiddleware');

function emitMarksUpdated(io, student, cgpa) {
    if (!io) return;
    const userId = student.userId?.toString?.() || student.userId;
    if (userId) io.to(`user:${userId}`).emit('marksUpdated', { cgpa });
    if (student.mentorId) {
        Mentor.findById(student.mentorId).then((mentor) => {
            if (mentor?.userId) {
                io.to(`user:${mentor.userId}`).emit('marksUpdated', { studentId: student._id, cgpa });
            }
        }).catch(() => {});
    }
}

const MAX_MID = 40;
const MAX_INTERNAL = 30;

function calculateTotal(mid1, mid2, internal) {
    const m1 = Number(mid1) || 0;
    const m2 = Number(mid2) || 0;
    const int = Number(internal) || 0;
    let total = 0.8 * (Math.max(m1, m2) / 2) + 0.2 * (Math.min(m1, m2) / 2) + (int / 3);
    total = Math.max(0, Math.min(30, total));
    return Math.round(total * 100) / 100;
}

function recalculateCgpa(student) {
    const marks = student.marks || [];
    const sgpas = marks.filter((m) => m.sgpa != null && m.sgpa > 0).map((m) => m.sgpa);
    if (sgpas.length === 0) return 0;
    const sum = sgpas.reduce((a, b) => a + b, 0);
    return Math.round((sum / sgpas.length) * 100) / 100;
}

// @route   GET /api/marks/:studentId
// @desc    Get marks for a student
// @access  Admin
router.get('/:studentId', auth, authorizeRole('admin'), async (req, res) => {
    try {
        const student = await Student.findById(req.params.studentId)
            .populate('userId', 'name email')
            .lean();
        if (!student) {
            return res.status(404).json({ message: 'Student not found' });
        }
        const marks = student.marks || [];
        const cgpa = recalculateCgpa(student);
        res.json({
            marks,
            cgpa,
            currentSemester: student.semester,
            student: {
                _id: student._id,
                name: student.userId?.name,
                jntuNo: student.jntuNo,
                branch: student.branch,
                semester: student.semester,
            },
        });
    } catch (err) {
        console.error('Get marks error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// @route   POST /api/marks/:studentId
// @desc    Insert semester marks
// @access  Admin
router.post('/:studentId', auth, authorizeRole('admin'), async (req, res) => {
    try {
        const { studentId } = req.params;
        const { semester, subjects, sgpa } = req.body;

        const student = await Student.findById(studentId);
        if (!student) {
            return res.status(404).json({ message: 'Student not found' });
        }

        const sem = parseInt(semester);
        const currentSem = student.semester || 1;

        if (sem > currentSem) {
            return res.status(400).json({ message: 'Cannot add marks for future semester' });
        }

        const marks = student.marks || [];
        if (marks.some((m) => m.semester === sem)) {
            return res.status(400).json({ message: 'Marks for this semester already exist. Use Update instead.' });
        }

        const isCompletedSem = sem < currentSem;
        let finalSgpa = null;
        if (sgpa != null && sgpa !== '' && !Number.isNaN(parseFloat(sgpa))) {
            if (!isCompletedSem) {
                return res.status(400).json({ message: 'SGPA can only be entered for completed semesters' });
            }
            finalSgpa = Math.min(10, Math.max(0, parseFloat(sgpa)));
        }

        const validatedSubjects = [];
        for (const s of subjects || []) {
            const m1Raw = Number(s.mid1);
            const m2Raw = Number(s.mid2);
            const intRaw = Number(s.internal);
            if (Number.isNaN(m1Raw) || m1Raw < 0 || m1Raw > MAX_MID ||
                Number.isNaN(m2Raw) || m2Raw < 0 || m2Raw > MAX_MID ||
                Number.isNaN(intRaw) || intRaw < 0 || intRaw > MAX_INTERNAL) {
                return res.status(400).json({ message: 'Invalid marks entered' });
            }
            validatedSubjects.push({
                subjectName: String(s.subjectName || '').trim() || 'Subject',
                mid1: m1Raw,
                mid2: m2Raw,
                internal: intRaw,
                total: calculateTotal(m1Raw, m2Raw, intRaw),
            });
        }

        marks.push({
            semester: sem,
            subjects: validatedSubjects,
            sgpa: finalSgpa,
        });
        marks.sort((a, b) => a.semester - b.semester);

        const newCgpa = recalculateCgpa({ marks });
        student.marks = marks;
        student.cgpa = newCgpa;
        await student.save();

        emitMarksUpdated(req.app.get('io'), student, newCgpa);

        res.status(201).json({
            message: 'Marks added successfully',
            marks: student.marks,
            cgpa: newCgpa,
        });
    } catch (err) {
        console.error('Post marks error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// @route   PUT /api/marks/:studentId/:semester
// @desc    Update semester marks
// @access  Admin
router.put('/:studentId/:semester', auth, authorizeRole('admin'), async (req, res) => {
    try {
        const { studentId, semester } = req.params;
        const { subjects, sgpa } = req.body;

        const student = await Student.findById(studentId);
        if (!student) {
            return res.status(404).json({ message: 'Student not found' });
        }

        const sem = parseInt(semester);
        const currentSem = student.semester || 1;
        const marks = student.marks || [];
        const idx = marks.findIndex((m) => m.semester === sem);

        if (idx < 0) {
            return res.status(404).json({ message: 'Marks for this semester not found' });
        }

        const isCompletedSem = sem < currentSem;

        if (subjects && Array.isArray(subjects)) {
            const validatedSubjects = [];
            for (const s of subjects) {
                const m1Raw = Number(s.mid1);
                const m2Raw = Number(s.mid2);
                const intRaw = Number(s.internal);
                if (Number.isNaN(m1Raw) || m1Raw < 0 || m1Raw > MAX_MID ||
                    Number.isNaN(m2Raw) || m2Raw < 0 || m2Raw > MAX_MID ||
                    Number.isNaN(intRaw) || intRaw < 0 || intRaw > MAX_INTERNAL) {
                    return res.status(400).json({ message: 'Invalid marks entered' });
                }
                validatedSubjects.push({
                    subjectName: String(s.subjectName || '').trim() || 'Subject',
                    mid1: m1Raw,
                    mid2: m2Raw,
                    internal: intRaw,
                    total: calculateTotal(m1Raw, m2Raw, intRaw),
                });
            }
            marks[idx].subjects = validatedSubjects;
        }

        if (sgpa !== undefined && sgpa !== null && sgpa !== '') {
            if (!isCompletedSem) {
                return res.status(400).json({ message: 'SGPA can only be set for completed semesters' });
            }
            marks[idx].sgpa = Math.min(10, Math.max(0, parseFloat(sgpa)));
        } else if (isCompletedSem && sgpa === '' || sgpa === null) {
            marks[idx].sgpa = null;
        }

        const newCgpa = recalculateCgpa({ marks });
        student.marks = marks;
        student.cgpa = newCgpa;
        await student.save();

        emitMarksUpdated(req.app.get('io'), student, newCgpa);

        res.json({
            message: 'Marks updated successfully',
            marks: student.marks,
            cgpa: newCgpa,
        });
    } catch (err) {
        console.error('Put marks error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// @route   DELETE /api/marks/:studentId/:semester
// @desc    Delete semester marks
// @access  Admin
router.delete('/:studentId/:semester', auth, authorizeRole('admin'), async (req, res) => {
    try {
        const { studentId, semester } = req.params;

        const student = await Student.findById(studentId);
        if (!student) {
            return res.status(404).json({ message: 'Student not found' });
        }

        const sem = parseInt(semester);
        const marks = (student.marks || []).filter((m) => m.semester !== sem);
        student.marks = marks;

        const newCgpa = recalculateCgpa({ marks });
        student.cgpa = newCgpa;
        await student.save();

        emitMarksUpdated(req.app.get('io'), student, newCgpa);

        res.json({
            message: 'Semester marks deleted successfully',
            marks: student.marks,
            cgpa: newCgpa,
        });
    } catch (err) {
        console.error('Delete marks error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;
