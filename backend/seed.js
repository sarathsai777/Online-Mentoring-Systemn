const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const User = require('./models/User');
const Student = require('./models/Student');
const Mentor = require('./models/Mentor');
const Performance = require('./models/Performance');

async function seed() {
    await mongoose.connect('mongodb://127.0.0.1:27017/mentor_connect');
    console.log('Connected to DB...');

    // Clean DB - remove both old and new demo users
    const demoEmails = [
        'admin@mentoring.edu', 'jrivera@mentoring.edu', 'achen@mentoring.edu',
        'admin@example.com', 'ramesh.kumar@example.com', 'rahul.kumar@example.com'
    ];
    await User.deleteMany({ email: { $in: demoEmails } });

    const salt = await bcrypt.genSalt(12);

    // Admin (matches Login.tsx demo)
    const adminPass = await bcrypt.hash('Admin@123', salt);
    const admin = new User({
        name: 'System Admin',
        email: 'admin@example.com',
        passwordHash: adminPass,
        role: 'admin',
        isActive: true,
        isEmailVerified: true
    });
    await admin.save();
    console.log('Created Admin: admin@example.com / Admin@123');

    // Mentor (matches Login.tsx demo)
    const mentorPass = await bcrypt.hash('Mentor@123', salt);
    const mentorUser = new User({
        name: 'Ramesh Kumar',
        email: 'ramesh.kumar@example.com',
        passwordHash: mentorPass,
        role: 'mentor',
        isActive: true,
        isEmailVerified: true
    });
    await mentorUser.save();

    const mentor = await Mentor.findOneAndUpdate(
        { userId: mentorUser._id },
        { userId: mentorUser._id, department: 'CSE', designation: 'Faculty Mentor', experience: 10 },
        { upsert: true, new: true }
    );
    console.log('Created Mentor: ramesh.kumar@example.com / Mentor@123');

    // Student (matches Login.tsx demo)
    const studentPass = await bcrypt.hash('Student@123', salt);
    const studentUser = new User({
        name: 'Rahul Kumar',
        email: 'rahul.kumar@example.com',
        passwordHash: studentPass,
        role: 'student',
        isActive: true,
        isEmailVerified: true
    });
    await studentUser.save();

    const student = await Student.findOneAndUpdate(
        { userId: studentUser._id },
        { userId: studentUser._id, jntuNo: '22BT1A1201', branch: 'CSE', semester: 5, section: 'A', mentorId: mentor._id, attendancePercentage: 88, cgpa: 8.5 },
        { upsert: true, new: true }
    );
    console.log('Created Student: rahul.kumar@example.com / Student@123');

    // Performance record for Admin Performance dashboard
    await Performance.findOneAndUpdate(
        { studentId: student._id, semester: 5 },
        { studentId: student._id, semester: 5, attendancePercentage: 88, avgMarks: 82, gpa: 8.5, riskLevel: 'LOW', lastUpdated: new Date() },
        { upsert: true }
    );
    console.log('Created sample Performance data');

    // Add 2 more students for richer dashboard data
    const student2User = new User({ name: 'Priya Sharma', email: 'priya@example.com', passwordHash: studentPass, role: 'student', isActive: true });
    await student2User.save();
    const student2 = await Student.create({ userId: student2User._id, jntuNo: '22BT1A1202', branch: 'CSE', semester: 5, section: 'A', mentorId: mentor._id, attendancePercentage: 72, cgpa: 7.2 });
    await Performance.create({ studentId: student2._id, semester: 5, attendancePercentage: 72, avgMarks: 68, gpa: 7.2, riskLevel: 'MEDIUM', lastUpdated: new Date() });

    const student3User = new User({ name: 'Amit Patel', email: 'amit@example.com', passwordHash: studentPass, role: 'student', isActive: true });
    await student3User.save();
    const student3 = await Student.create({ userId: student3User._id, jntuNo: '22BT1A1203', branch: 'CSE', semester: 5, section: 'B', mentorId: mentor._id, attendancePercentage: 95, cgpa: 9.1 });
    await Performance.create({ studentId: student3._id, semester: 5, attendancePercentage: 95, avgMarks: 90, gpa: 9.1, riskLevel: 'LOW', lastUpdated: new Date() });

    console.log('Added 2 more students with performance data');

    console.log('Done!');
    process.exit(0);
}

seed().catch(console.error);
