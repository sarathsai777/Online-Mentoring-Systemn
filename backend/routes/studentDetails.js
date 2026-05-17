const express = require('express');
const router = express.Router();
const Student = require('../models/Student');
const User = require('../models/User');
const Attendance = require('../models/Attendance');
const Marks = require('../models/Marks');
const SGPA = require('../models/SGPA');
const { auth, authorizeRole } = require('../middleware/authMiddleware');

// Canonical semester subjects (mirrors frontend semesterSubjects in mockData.ts)
const semesterSubjects = {
    CSE: {
        1: ["Mathematics-I", "Physics", "Chemistry", "English", "Engineering Drawing", "C Programming"],
        2: ["Mathematics-II", "Applied Physics", "Environmental Science", "Data Structures", "Digital Electronics", "OOP with Java"],
        3: ["Mathematics-III", "Data Structures & Algorithms", "Database Systems", "Computer Organization", "Discrete Mathematics", "OOP Advanced"],
        4: ["Operating Systems", "Computer Networks", "Software Engineering", "Theory of Computation", "Microprocessors", "Statistics"],
        5: ["Web Technologies", "Compiler Design", "AI & ML", "Information Security", "Cloud Computing", "Elective-I"],
        6: ["Machine Learning", "Big Data Analytics", "IoT", "Mobile App Development", "Elective-II", "Mini Project"],
        7: ["Deep Learning", "Blockchain", "NLP", "Cyber Security", "Elective-III", "Major Project-I"],
        8: ["Major Project-II", "Internship", "Seminar", "Elective-IV"],
    },
    ECE: {
        1: ["Mathematics-I", "Applied Physics", "Chemistry", "English", "Engineering Workshop", "C Programming"],
        2: ["Mathematics-II", "Network Theory", "Electronic Devices", "Signals & Systems", "Digital Logic Design", "Python"],
        3: ["Analog Circuits", "Electromagnetic Fields", "Control Systems", "Probability Theory", "Electronic Circuit Analysis", "Data Structures"],
        4: ["Analog Communications", "Digital Communications", "Microprocessors & Microcontrollers", "Antennas & Propagation", "Computer Architecture", "VLSI Design"],
        5: ["Digital Signal Processing", "Microwave Engineering", "Embedded Systems", "Optical Communications", "Information Theory", "Elective-I"],
        6: ["Cellular & Mobile Communications", "DSP Processors", "VLSI Testing", "Satellite Communications", "Elective-II", "Mini Project"],
        7: ["Radar Systems", "Wireless Sensor Networks", "RF Circuit Design", "Image Processing", "Elective-III", "Major Project-I"],
        8: ["Major Project-II", "Internship", "Seminar", "Elective-IV"],
    },
    EEE: {
        1: ["Mathematics-I", "Physics", "Chemistry", "English", "Basic Electrical Engineering", "C Programming"],
        2: ["Mathematics-II", "Circuit Theory", "Electrical Machines-I", "Electronic Devices", "Engineering Graphics", "Python"],
        3: ["Electrical Machines-II", "Power Systems-I", "Control Systems", "Electromagnetic Fields", "Network Analysis", "Analog Electronics"],
        4: ["Electrical Machines-III", "Power Systems-II", "Power Electronics", "Digital Electronics", "Measurements & Instrumentation", "Math-III"],
        5: ["Microprocessors", "Electrical Machine Design", "Utilization of Electrical Energy", "Control Systems-II", "Signals & Systems", "Elective-I"],
        6: ["Switchgear & Protection", "Power System Operation", "HVDC Transmission", "Electric Drives", "Elective-II", "Mini Project"],
        7: ["Smart Grids", "Flexible AC Transmission", "Renewable Energy Sources", "Power Quality", "Elective-III", "Major Project-I"],
        8: ["Major Project-II", "Internship", "Seminar", "Elective-IV"],
    },
    MECH: {
        1: ["Mathematics-I", "Physics", "Chemistry", "English", "Engineering Drawing", "C Programming"],
        2: ["Mathematics-II", "Engineering Mechanics", "Material Science", "Thermodynamics", "Workshop Practice", "Python"],
        3: ["Mechanics of Solids", "Fluid Mechanics", "Kinematics of Machinery", "Manufacturing Technology", "Applied Thermodynamics", "Metallurgy"],
        4: ["Dynamics of Machinery", "Machine Design-I", "Heat Transfer", "Instrumentation", "Metrology", "IC Engines"],
        5: ["Machine Design-II", "CAD/CAM", "Industrial Management", "Thermal Engineering", "Turbomachinery", "Elective-I"],
        6: ["Refrigeration & AC", "Automobile Engineering", "Robotics", "Operations Research", "Elective-II", "Mini Project"],
        7: ["Finite Element Analysis", "Mechatronics", "Power Plant Engineering", "Additive Manufacturing", "Elective-III", "Major Project-I"],
        8: ["Major Project-II", "Internship", "Seminar", "Elective-IV"],
    },
    CIVIL: {
        1: ["Mathematics-I", "Physics", "Chemistry", "English", "Engineering Drawing", "C Programming"],
        2: ["Mathematics-II", "Engineering Mechanics", "Surveying", "Building Materials", "Workshop Practice", "Python"],
        3: ["Strength of Materials", "Fluid Mechanics", "Engineering Geology", "Concrete Technology", "Structural Analysis-I", "Math-III"],
        4: ["Structural Analysis-II", "Hydraulics", "Geotechnical Engineering-I", "Transportation Engineering", "Building Planning", "Environmental Engineering"],
        5: ["Design of Steel Structures", "Geotechnical Engineering-II", "Hydrology", "Construction Management", "Water Resource Engineering", "Elective-I"],
        6: ["Design of RCC Structures", "Environmental Engineering-II", "Bridge Engineering", "Remote Sensing", "Elective-II", "Mini Project"],
        7: ["Estimation & Costing", "Pavement Design", "Prestressed Concrete", "Earthquake Engineering", "Elective-III", "Major Project-I"],
        8: ["Major Project-II", "Internship", "Seminar", "Elective-IV"],
    }
};

// Shared helper to build full student details object with security checks
async function buildStudentDetails(req, res) {
    const { studentId } = req.params;
    const mentorUserId = req.user._id;

    // Get mentor profile
    const Mentor = require('../models/Mentor');
    const mentor = await Mentor.findOne({ userId: mentorUserId });
    
    if (!mentor) {
        res.status(403).json({ message: 'Mentor profile not found' });
        return null;
    }

    // Get student and verify assignment
    const student = await Student.findById(studentId).populate('userId');
    
    if (!student) {
        res.status(404).json({ message: 'Student not found' });
        return null;
    }

    // Verify mentor assignment using proper ObjectId comparison
    if (!student.mentorId || student.mentorId.toString() !== mentor._id.toString()) {
        res.status(403).json({ message: 'Access denied: Student not assigned to you' });
        return null;
    }

    const semester = student.semester || 1;
    const branch = student.branch || 'CSE';

    // Canonical subjects for this student's branch + semester (matches Admin portal)
    const branchSubjects = semesterSubjects[branch]?.[semester] || [];

    // --- Subject & Attendance Merge Logic (Admin-configured subjects only) ---
    const SubjectAttendance = require('../models/SubjectAttendance');
    const attendanceRecords = await SubjectAttendance.find({
        studentId,
        semester,
        subject: { $in: branchSubjects }
    });

    const attendanceSubjects = branchSubjects.map(subjectName => {
        const record = attendanceRecords.find(r => r.subject === subjectName);
        const totalClasses = record?.totalClasses || 0;
        const attendedClasses = record?.attendedClasses || 0;
        const percentage = totalClasses > 0
            ? Math.round((attendedClasses / totalClasses) * 100)
            : 0;

        return {
            subjectName,
            attended: attendedClasses,
            total: totalClasses,
            percentage
        };
    });

    const totalAttended = attendanceSubjects.reduce((sum, s) => sum + (s.attended || 0), 0);
    const totalClasses = attendanceSubjects.reduce((sum, s) => sum + (s.total || 0), 0);

    const overallAttendance = totalClasses > 0
        ? Math.round((totalAttended / totalClasses) * 100)
        : 0;

    // Get marks data - ensure all semester subjects (from Admin portal) are present
    const MarksModel = require('../models/Marks');
    const marksRecords = await MarksModel.find({
        studentId,
        semester,
        subject: { $in: branchSubjects }
    });

    const marks = attendanceSubjects.map(subjectInfo => {
        const subjectName = subjectInfo.subjectName;
        const subjectMarks = marksRecords.filter(m => m.subject === subjectName);

        let mid1 = 0;
        let mid2 = 0;
        let final = 0;

        subjectMarks.forEach(record => {
            if (record.examType === 'MID1') {
                mid1 = record.internalMarks;
            } else if (record.examType === 'MID2') {
                mid2 = record.internalMarks;
            } else if (record.examType === 'FINAL') {
                final = record.total || 0;
            }
        });

        return {
            subjectName,
            mid1,
            mid2,
            final
        };
    });

    // Get SGPA trend
    const sgpaRecords = await SGPA.find({ studentId }).sort({ semester: 1 });
    const sgpaTrend = sgpaRecords.map(record => ({
        semester: record.semester,
        sgpa: record.sgpa
    }));

    // Format response
    return {
        _id: student._id,
        name: student.userId?.name || 'Unknown',
        rollNo: student.jntuNo || 'N/A',
        branch: student.branch || 'N/A',
        semester: student.semester || 1,
        cgpa: student.cgpa || 0,
        attendance: {
            overall: overallAttendance,
            subjects: attendanceSubjects
        },
        marks,
        sgpaTrend,
        email: student.userId?.email || 'N/A',
        phone: student.phone || 'N/A',
        isActive: student.isActive
    };
}

// @route   GET /api/mentor/student/:studentId/details
// @desc    Get detailed information about a specific student (combined payload)
// @access  Mentor (only if student is assigned to them)
router.get('/student/:studentId/details', auth, authorizeRole('Mentor', 'mentor'), async (req, res) => {
    try {
        const studentDetails = await buildStudentDetails(req, res);
        if (!studentDetails) return;
        res.json(studentDetails);
    } catch (err) {
        console.error('Get student details error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// Additional REST-style endpoints for mentor student dashboard

// @route   GET /api/mentor/students/:studentId
// @desc    Basic student profile + high-level stats
// @access  Mentor (only if student is assigned to them)
router.get('/students/:studentId', auth, authorizeRole('Mentor', 'mentor'), async (req, res) => {
    try {
        const details = await buildStudentDetails(req, res);
        if (!details) return;
        const { attendance, marks, sgpaTrend, ...profile } = details;
        res.json({ ...profile, attendanceSummary: attendance, marksSummary: marks, sgpaTrend });
    } catch (err) {
        console.error('Get mentor student profile error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// @route   GET /api/mentor/students/:studentId/attendance
// @desc    Detailed attendance data for a student
// @access  Mentor (only if student is assigned to them)
router.get('/students/:studentId/attendance', auth, authorizeRole('Mentor', 'mentor'), async (req, res) => {
    try {
        const details = await buildStudentDetails(req, res);
        if (!details) return;
        res.json(details.attendance);
    } catch (err) {
        console.error('Get mentor student attendance error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// @route   GET /api/mentor/students/:studentId/marks
// @desc    Subject-wise marks data
// @access  Mentor (only if student is assigned to them)
router.get('/students/:studentId/marks', auth, authorizeRole('Mentor', 'mentor'), async (req, res) => {
    try {
        const details = await buildStudentDetails(req, res);
        if (!details) return;
        res.json({ marks: details.marks });
    } catch (err) {
        console.error('Get mentor student marks error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// @route   GET /api/mentor/students/:studentId/sgpa-trend
// @desc    Semester-wise SGPA trend
// @access  Mentor (only if student is assigned to them)
router.get('/students/:studentId/sgpa-trend', auth, authorizeRole('Mentor', 'mentor'), async (req, res) => {
    try {
        const details = await buildStudentDetails(req, res);
        if (!details) return;
        res.json({ sgpaTrend: details.sgpaTrend });
    } catch (err) {
        console.error('Get mentor student SGPA trend error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;
