const express = require('express');
const router = express.Router();
const Attendance = require('../models/Attendance');
const Student = require('../models/Student');
const Performance = require('../models/Performance');
const SubjectAttendance = require('../models/SubjectAttendance');
const Mentor = require('../models/Mentor');
const { sendParentEmail } = require('../services/emailService');
const { auth, authorizeRole } = require('../middleware/authMiddleware');

// Helper to update performance after attendance change
const updatePerformanceAttendance = async (studentId, semester, attendancePercentage) => {
    try {
        // If attendancePercentage is not provided, calculate it from SubjectAttendance
        let finalPercentage = attendancePercentage;
        
        if (finalPercentage === undefined) {
            const allSubjects = await SubjectAttendance.find({ studentId, semester });
            let totalAll = 0;
            let attendedAll = 0;
            
            allSubjects.forEach(s => {
                totalAll += s.totalClasses || 0;
                attendedAll += s.attendedClasses || 0;
            });

            finalPercentage = totalAll > 0 ? Math.round((attendedAll / totalAll) * 100) : 0;
        }

        // Update student's attendance percentage
        await Student.findByIdAndUpdate(studentId, { attendancePercentage: finalPercentage });

        // Update performance record
        let performance = await Performance.findOne({ studentId, semester });
        if (!performance) {
            performance = new Performance({ 
                studentId, 
                semester: semester || 1,
                attendancePercentage: finalPercentage 
            });
        } else {
            performance.attendancePercentage = finalPercentage;
            
            // Calculate risk level based on attendance
            if (finalPercentage < 65) {
                performance.riskLevel = 'HIGH';
            } else if (finalPercentage < 75) {
                performance.riskLevel = 'MEDIUM';
            } else {
                performance.riskLevel = 'LOW';
            }
            
            performance.lastUpdated = new Date();
        }
        await performance.save();
    } catch (error) {
        console.error('Error updating performance attendance:', error);
    }
};

// @route   POST /attendance
// @desc    Record attendance (Admin or Mentor)
// @access  Admin, Mentor
router.post('/', auth, authorizeRole('admin', 'mentor'), async (req, res) => {
    try {
        const { studentId, date, status, branch, semester, remarks } = req.body;

        // Validate required fields
        if (!studentId || !date || !status || !branch || !semester) {
            return res.status(400).json({ message: 'All required fields must be provided' });
        }

        // Validate status
        const validStatuses = ['Present', 'Absent', 'Late', 'Leave'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ message: 'Invalid status. Must be one of: ' + validStatuses.join(', ') });
        }

        // Check if student exists and get branch/semester info
        const student = await Student.findById(studentId).populate('userId', 'name email');
        if (!student) {
            return res.status(404).json({ message: 'Student not found' });
        }

        // Check permissions for mentors
        if (req.user.role === 'mentor' && student.mentorId?.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'You can only mark attendance for your assigned students' });
        }

        // Check if attendance already exists for this date
        const existingAttendance = await Attendance.findOne({ 
            studentId, 
            date: new Date(date).setHours(0, 0, 0, 0) 
        });
        if (existingAttendance) {
            return res.status(400).json({ message: 'Attendance already recorded for this date' });
        }

        const attendance = new Attendance({ 
            studentId, 
            date: new Date(date), 
            status, 
            branch, 
            semester: parseInt(semester),
            markedBy: req.user._id,
            remarks 
        });
        await attendance.save();

        // Trigger performance update
        await updatePerformanceAttendance(studentId, parseInt(semester));

        const populatedAttendance = await Attendance.findById(attendance._id)
            .populate('studentId', 'userId jntuNo branch semester')
            .populate('markedBy', 'name email');

        res.status(201).json(populatedAttendance);
    } catch (err) {
        console.error('Create attendance error:', err);
        if (err.code === 11000) return res.status(400).json({ message: 'Attendance already recorded for this date' });
        res.status(500).json({ error: err.message });
    }
});

// @route   POST /attendance/bulk
// @desc    Bulk attendance marking for multiple students
// @access  Admin, Mentor
router.post('/bulk', auth, authorizeRole('admin', 'mentor'), async (req, res) => {
    try {
        const { date, attendanceData } = req.body;

        if (!date || !attendanceData || !Array.isArray(attendanceData)) {
            return res.status(400).json({ message: 'Date and attendance data array are required' });
        }

        const results = [];
        const errors = [];

        for (const data of attendanceData) {
            try {
                const { studentId, status, remarks } = data;
                
                // Validate student exists
                const student = await Student.findById(studentId);
                if (!student) {
                    errors.push({ studentId, error: 'Student not found' });
                    continue;
                }

                // Check permissions for mentors
                if (req.user.role === 'mentor' && student.mentorId?.toString() !== req.user._id.toString()) {
                    errors.push({ studentId, error: 'Not assigned to this mentor' });
                    continue;
                }

                // Check if attendance already exists
                const existing = await Attendance.findOne({ 
                    studentId, 
                    date: new Date(date).setHours(0, 0, 0, 0) 
                });
                if (existing) {
                    errors.push({ studentId, error: 'Attendance already recorded' });
                    continue;
                }

                const attendance = new Attendance({
                    studentId,
                    date: new Date(date),
                    status,
                    branch: student.branch,
                    semester: student.semester,
                    markedBy: req.user._id,
                    remarks
                });

                await attendance.save();
                results.push(attendance);

                // Update performance for each student
                await updatePerformanceAttendance(studentId, student.semester);

            } catch (error) {
                errors.push({ studentId: data.studentId, error: error.message });
            }
        }

        res.status(201).json({
            message: `Successfully marked attendance for ${results.length} students`,
            successCount: results.length,
            errorCount: errors.length,
            errors
        });
    } catch (err) {
        console.error('Bulk attendance error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   GET /attendance/student/:studentId
// @desc    Get attendance for a specific student
// @access  Admin, Mentor, Student (self)
router.get('/student/:studentId', auth, async (req, res) => {
    try {
        const studentId = req.params.studentId;
        const { startDate, endDate, page = 1, limit = 50 } = req.query;

        // Check permissions
        if (req.user.role === 'student' && req.user._id.toString() !== studentId) {
            return res.status(403).json({ message: 'Access denied' });
        }

        let filter = { studentId };
        if (startDate || endDate) {
            filter.date = {};
            if (startDate) filter.date.$gte = new Date(startDate);
            if (endDate) filter.date.$lte = new Date(endDate);
        }

        const skip = (page - 1) * limit;
        
        const attendanceRecords = await Attendance.find(filter)
            .populate('markedBy', 'name email')
            .sort({ date: -1 })
            .skip(skip)
            .limit(parseInt(limit));

        const total = await Attendance.countDocuments(filter);

        // Calculate statistics
        const stats = {
            total: total,
            present: attendanceRecords.filter(a => a.status === 'Present').length,
            absent: attendanceRecords.filter(a => a.status === 'Absent').length,
            late: attendanceRecords.filter(a => a.status === 'Late').length,
            leave: attendanceRecords.filter(a => a.status === 'Leave').length,
            percentage: total > 0 
                ? Math.round((attendanceRecords.filter(a => a.status === 'Present').length / total) * 100)
                : 0
        };

        res.json({
            attendance: attendanceRecords,
            stats,
            pagination: {
                current: parseInt(page),
                pages: Math.ceil(total / limit),
                total,
                limit: parseInt(limit)
            }
        });
    } catch (err) {
        console.error('Get student attendance error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   GET /attendance
// @desc    Filtered queries for Admin/Mentors (by branch, semester, jntuNo)
// @access  Admin, Mentor
router.get('/', auth, authorizeRole('admin', 'mentor'), async (req, res) => {
    try {
        const { branch, semester, jntuNo, date, page = 1, limit = 50 } = req.query;

        let filter = {};
        if (branch) filter.branch = branch;
        if (semester) filter.semester = parseInt(semester);
        if (date) {
            const startDate = new Date(date);
            const endDate = new Date(date);
            endDate.setDate(endDate.getDate() + 1);
            filter.date = { $gte: startDate, $lt: endDate };
        }

        if (jntuNo) {
            const student = await Student.findOne({ jntuNo: jntuNo.toUpperCase() });
            if (student) filter.studentId = student._id;
            else return res.json({ attendance: [], pagination: { total: 0 } });
        }

        // For mentors, only show their assigned students
        if (req.user.role === 'mentor') {
            const mentorStudents = await Student.find({ mentorId: req.user._id }).select('_id');
            filter.studentId = { $in: mentorStudents.map(s => s._id) };
        }

        const skip = (page - 1) * limit;
        
        const attendanceRecords = await Attendance.find(filter)
            .populate({
                path: 'studentId',
                populate: { path: 'userId', select: 'name email' }
            })
            .populate('markedBy', 'name email')
            .sort({ date: -1 })
            .skip(skip)
            .limit(parseInt(limit));

        const total = await Attendance.countDocuments(filter);

        res.json({
            attendance: attendanceRecords,
            pagination: {
                current: parseInt(page),
                pages: Math.ceil(total / limit),
                total,
                limit: parseInt(limit)
            }
        });
    } catch (err) {
        console.error('Get attendance error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   PUT /attendance/:id
// @desc    Update attendance record
// @access  Admin, Mentor (own)
router.put('/:id', auth, authorizeRole('admin', 'mentor'), async (req, res) => {
    try {
        const attendance = await Attendance.findById(req.params.id);
        if (!attendance) return res.status(404).json({ message: 'Attendance record not found' });

        // Check permissions for mentors
        if (req.user.role === 'mentor') {
            const student = await Student.findById(attendance.studentId);
            if (student.mentorId?.toString() !== req.user._id.toString()) {
                return res.status(403).json({ message: 'You can only update attendance for your assigned students' });
            }
        }

        const { status, remarks } = req.body;
        if (status) attendance.status = status;
        if (remarks !== undefined) attendance.remarks = remarks;

        await attendance.save();

        // Update performance
        await updatePerformanceAttendance(attendance.studentId);

        const updatedAttendance = await Attendance.findById(attendance._id)
            .populate('studentId', 'userId jntuNo branch semester')
            .populate('markedBy', 'name email');

        res.json(updatedAttendance);
    } catch (err) {
        console.error('Update attendance error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   DELETE /attendance/:id
// @desc    Delete attendance record
// @access  Admin
router.delete('/:id', auth, authorizeRole('admin'), async (req, res) => {
    try {
        const attendance = await Attendance.findById(req.params.id);
        if (!attendance) return res.status(404).json({ message: 'Attendance record not found' });

        await Attendance.findByIdAndDelete(req.params.id);

        // Update performance
        await updatePerformanceAttendance(attendance.studentId);

        res.json({ message: 'Attendance record deleted successfully' });
    } catch (err) {
        console.error('Delete attendance error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   GET /attendance/student/:studentId/subjects
// @desc    Get subject-wise attendance for a student
// @access  Admin, Mentor, Student
router.get('/student/:studentId/subjects', auth, async (req, res) => {
    try {
        const studentId = req.params.studentId;
        const { semester } = req.query;

        let filter = { studentId };
        if (semester) filter.semester = parseInt(semester);

        const subjectAttendance = await SubjectAttendance.find(filter);
        res.json(subjectAttendance);
    } catch (err) {
        console.error('Get subject attendance error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   POST /attendance/student/:studentId/subjects
// @desc    Update/Create subject-wise attendance
// @access  Admin, Mentor
router.post('/student/:studentId/subjects', auth, authorizeRole('admin', 'mentor'), async (req, res) => {
    try {
        const studentId = req.params.studentId;
        const { subject, semester, totalClasses, attendedClasses } = req.body;

        let record = await SubjectAttendance.findOne({ studentId, subject, semester });

        if (record) {
            record.totalClasses = totalClasses;
            record.attendedClasses = attendedClasses;
            await record.save();
        } else {
            record = new SubjectAttendance({
                studentId,
                subject,
                semester,
                totalClasses,
                attendedClasses
            });
            await record.save();
        }

        // Update overall student attendance percentage
        const allSubjects = await SubjectAttendance.find({ studentId, semester });
        let totalAll = 0;
        let attendedAll = 0;
        
        allSubjects.forEach(s => {
            totalAll += s.totalClasses || 0;
            attendedAll += s.attendedClasses || 0;
        });

        const overallPercentage = totalAll > 0 ? Math.round((attendedAll / totalAll) * 100) : 0;
        
        // Update the student record and performance with the new percentage
        await updatePerformanceAttendance(studentId, semester, overallPercentage);

        res.json(record);
    } catch (err) {
        console.error('Update subject attendance error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   POST /attendance/email-parent
// @desc    Send low attendance alert email to parent
// @access  Mentor
router.post('/email-parent', auth, authorizeRole('mentor', 'Mentor'), async (req, res) => {
    try {
        const { studentId, percentage } = req.body;
        if (!studentId) {
            return res.status(400).json({ message: 'studentId is required' });
        }

        const mentor = await Mentor.findOne({ userId: req.user._id }).select('_id').lean();
        if (!mentor) {
            return res.status(404).json({ message: 'Mentor profile not found' });
        }

        const student = await Student.findById(studentId)
            .populate('userId', 'name email')
            .lean();
        if (!student) {
            return res.status(404).json({ message: 'Student not found' });
        }

        if (!student.mentorId || student.mentorId.toString() !== mentor._id.toString()) {
            return res.status(403).json({ message: 'You can only email parents of your assigned students' });
        }

        if (!student.parentEmail || !String(student.parentEmail).trim()) {
            return res.status(400).json({ message: 'Parent email not available' });
        }
        console.log('Sending email to:', student.parentEmail);

        const emailStudent = {
            ...student,
            attendancePercentage: percentage !== undefined ? Number(percentage) : student.attendancePercentage,
        };

        await sendParentEmail(emailStudent);
        console.log(`[attendance] Parent email sent for student=${student._id} to=${student.parentEmail}`);
        return res.json({ success: true, message: 'Email sent successfully' });
    } catch (err) {
        console.error('EMAIL ERROR:', err);
        return res.status(500).json({
            success: false,
            message: err?.message || 'Failed to send parent email',
            error: err?.message || 'Unknown email error'
        });
    }
});

module.exports = router;
