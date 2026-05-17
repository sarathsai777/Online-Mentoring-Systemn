const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const User = require('../models/User');
const Student = require('../models/Student');
const Mentor = require('../models/Mentor');
const PreviousSemesterMarks = require('../models/PreviousSemesterMarks');
const Marks = require('../models/Marks');
require('dotenv').config();

// Sample subjects for each semester and branch
const SUBJECTS = {
    CSE: {
        1: ['Mathematics-I', 'Physics', 'Chemistry', 'C Programming', 'English'],
        2: ['Mathematics-II', 'Digital Logic', 'Data Structures', 'Electrical Engineering', 'Mechanical Engineering'],
        3: ['Mathematics-III', 'Computer Organization', 'Operating Systems', 'Database Systems', 'Discrete Mathematics'],
        4: ['Design & Analysis of Algorithms', 'Computer Networks', 'Theory of Computation', 'Compiler Design', 'Software Engineering'],
        5: ['Web Technologies', 'Machine Learning', 'Cloud Computing', 'Internet of Things', 'Data Mining'],
        6: ['Artificial Intelligence', 'Blockchain Technology', 'Cyber Security', 'Big Data Analytics', 'Mobile Computing'],
        7: ['Distributed Systems', 'Parallel Computing', 'Computer Graphics', 'Natural Language Processing', 'Software Project Management'],
        8: ['Advanced Topics in AI', 'Quantum Computing', 'Bioinformatics', 'Computational Intelligence', 'Capstone Project']
    },
    ECE: {
        1: ['Mathematics-I', 'Physics', 'Chemistry', 'Basic Electronics', 'English'],
        2: ['Mathematics-II', 'Network Analysis', 'Electronic Devices', 'C Programming', 'Electrical Machines'],
        3: ['Mathematics-III', 'Digital Signal Processing', 'Analog Communications', 'Microprocessors', 'Electromagnetic Theory'],
        4: ['Digital Communications', 'Control Systems', 'VLSI Design', 'Antenna Theory', 'Digital Signal Processing'],
        5: ['Wireless Communications', 'Embedded Systems', 'Digital Image Processing', 'Microwave Engineering', 'Optical Communications'],
        6: ['Mobile Communications', 'Satellite Communications', 'Radar Systems', 'Biomedical Instrumentation', 'FPGA Design'],
        7: ['Advanced DSP', 'Neural Networks', 'Robotics', 'IoT Systems', 'Communication Networks'],
        8: ['Advanced VLSI', 'Photonics', 'Speech Processing', 'Medical Imaging', 'Capstone Project']
    },
    EEE: {
        1: ['Mathematics-I', 'Physics', 'Chemistry', 'Basic Electrical Engineering', 'English'],
        2: ['Mathematics-II', 'Circuit Analysis', 'Electronic Devices', 'C Programming', 'Electrical Machines-I'],
        3: ['Mathematics-III', 'Power Systems-I', 'Control Systems', 'Measurements & Instrumentation', 'Digital Electronics'],
        4: ['Power Systems-II', 'Power Electronics', 'Electrical Machines-II', 'Industrial Electronics', 'Transmission & Distribution'],
        5: ['Renewable Energy Sources', 'Smart Grid Technology', 'High Voltage Engineering', 'Power Quality', 'Energy Management'],
        6: ['Industrial Drives', 'Power System Protection', 'Electrical Safety', 'Building Services', 'Automation'],
        7: ['Advanced Power Systems', 'Distributed Generation', 'Energy Storage Systems', 'Power Market', 'Smart Cities'],
        8: ['Power System Planning', 'FACTS Devices', 'Microgrids', 'Electric Vehicles', 'Capstone Project']
    },
    MECH: {
        1: ['Mathematics-I', 'Physics', 'Chemistry', 'Engineering Graphics', 'English'],
        2: ['Mathematics-II', 'Engineering Mechanics', 'Strength of Materials', 'Thermodynamics', 'Manufacturing Technology'],
        3: ['Mathematics-III', 'Fluid Mechanics', 'Heat Transfer', 'Machine Design', 'Material Science'],
        4: ['Theory of Machines', 'Production Technology', 'Automobile Engineering', 'Industrial Engineering', 'CAD/CAM'],
        5: ['Finite Element Analysis', 'Computational Fluid Dynamics', 'Robotics', 'Mechatronics', 'Advanced Manufacturing'],
        6: ['Power Plant Engineering', 'Refrigeration & Air Conditioning', 'Project Management', 'Quality Control', 'Supply Chain Management'],
        7: ['Advanced Materials', 'Nanotechnology', 'Biomechanics', 'Aerospace Engineering', 'Renewable Energy Systems'],
        8: ['Advanced Manufacturing', 'Smart Materials', 'Automation Systems', 'Product Design', 'Capstone Project']
    },
    CIVIL: {
        1: ['Mathematics-I', 'Physics', 'Chemistry', 'Engineering Graphics', 'English'],
        2: ['Mathematics-II', 'Strength of Materials', 'Building Materials', 'Surveying', 'Fluid Mechanics'],
        3: ['Mathematics-III', 'Structural Analysis-I', 'Concrete Technology', 'Soil Mechanics', 'Transportation Engineering'],
        4: ['Structural Analysis-II', 'Design of Concrete Structures', 'Design of Steel Structures', 'Foundation Engineering', 'Environmental Engineering'],
        5: ['Construction Management', 'Quantity Surveying', 'Town Planning', 'Water Resources Engineering', 'Remote Sensing'],
        6: ['Advanced Structural Design', 'Prestressed Concrete', 'Bridge Engineering', 'Earthquake Engineering', 'Geotechnical Engineering'],
        7: ['Advanced Construction Technology', 'Smart Cities', 'Urban Planning', 'Disaster Management', 'Infrastructure Development'],
        8: ['Sustainable Construction', 'Green Buildings', 'Transport Planning', 'Water Treatment', 'Capstone Project']
    },
    IT: {
        1: ['Mathematics-I', 'Physics', 'Chemistry', 'Programming in C', 'English'],
        2: ['Mathematics-II', 'Digital Logic', 'Data Structures', 'Computer Organization', 'Discrete Mathematics'],
        3: ['Mathematics-III', 'Operating Systems', 'Database Systems', 'Computer Networks', 'Software Engineering'],
        4: ['Web Programming', 'Java Programming', 'System Software', 'Data Mining', 'Information Security'],
        5: ['Cloud Computing', 'Big Data Analytics', 'Mobile Application Development', 'DevOps', 'UI/UX Design'],
        6: ['Machine Learning', 'Blockchain Technology', 'Cyber Security', 'Internet of Things', 'Agile Methodologies'],
        7: ['Advanced Web Technologies', 'Enterprise Architecture', 'Digital Marketing', 'E-Commerce', 'Business Intelligence'],
        8: ['Advanced AI Applications', 'Cloud Architecture', 'Digital Transformation', 'IT Strategy', 'Capstone Project']
    }
};

// Sample student names and data
const SAMPLE_STUDENTS = [
    { name: 'Rahul Kumar', email: 'rahul.kumar@example.com', jntuNo: '22BT1A1201' },
    { name: 'Priya Sharma', email: 'priya.sharma@example.com', jntuNo: '22BT1A1202' },
    { name: 'Amit Patel', email: 'amit.patel@example.com', jntuNo: '22BT1A1203' },
    { name: 'Sneha Reddy', email: 'sneha.reddy@example.com', jntuNo: '22BT1A1204' },
    { name: 'Vijay Singh', email: 'vijay.singh@example.com', jntuNo: '22BT1A1205' },
    { name: 'Anjali Gupta', email: 'anjali.gupta@example.com', jntuNo: '22BT1A1206' },
    { name: 'Rohit Kumar', email: 'rohit.kumar@example.com', jntuNo: '22BT1A1207' },
    { name: 'Kavya Nair', email: 'kavya.nair@example.com', jntuNo: '22BT1A1208' },
    { name: 'Arjun Verma', email: 'arjun.verma@example.com', jntuNo: '22BT1A1209' },
    { name: 'Divya Rao', email: 'divya.rao@example.com', jntuNo: '22BT1A1210' }
];

// Sample mentor names
const SAMPLE_MENTORS = [
    { name: 'Dr. Ramesh Kumar', email: 'ramesh.kumar@example.com', department: 'CSE', designation: 'Professor' },
    { name: 'Dr. Sunita Devi', email: 'sunita.devi@example.com', department: 'ECE', designation: 'Associate Professor' },
    { name: 'Dr. Amit Singh', email: 'amit.singh@example.com', department: 'EEE', designation: 'Professor' },
    { name: 'Dr. Priya Nair', email: 'priya.nair@example.com', department: 'MECH', designation: 'Assistant Professor' },
    { name: 'Dr. Vijay Kumar', email: 'vijay.kumar@example.com', department: 'CIVIL', designation: 'Associate Professor' },
    { name: 'Dr. Anjali Reddy', email: 'anjali.reddy@example.com', department: 'IT', designation: 'Professor' }
];

// Function to generate random marks
function generateRandomMarks(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Function to generate SGPA based on marks
function calculateSGPA(mid1, mid2, internal, assignments, labMarks) {
    const total = mid1 + mid2 + internal + assignments + labMarks;
    const percentage = (total / 100) * 100;
    
    if (percentage >= 90) return (9.0 + Math.random() * 1.0).toFixed(2);
    if (percentage >= 80) return (8.0 + Math.random() * 1.0).toFixed(2);
    if (percentage >= 70) return (7.0 + Math.random() * 1.0).toFixed(2);
    if (percentage >= 60) return (6.0 + Math.random() * 1.0).toFixed(2);
    if (percentage >= 50) return (5.0 + Math.random() * 1.0).toFixed(2);
    return (4.0 + Math.random() * 1.0).toFixed(2);
}

const createSampleData = async () => {
    try {
        // Connect to MongoDB
        await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/mentor_connect');
        console.log('Connected to MongoDB');

        // Create mentors
        console.log('Creating mentors...');
        const createdMentors = [];
        
        for (const mentorData of SAMPLE_MENTORS) {
            // Check if mentor already exists
            const existingUser = await User.findOne({ email: mentorData.email });
            if (existingUser) {
                console.log(`Mentor ${mentorData.email} already exists`);
                continue;
            }

            const hashedPassword = await bcrypt.hash('Mentor@123', 10);
            
            const user = new User({
                name: mentorData.name,
                email: mentorData.email,
                passwordHash: hashedPassword,
                role: 'mentor',
                isActive: true,
                isEmailVerified: true
            });

            await user.save();

            const mentor = new Mentor({
                userId: user._id,
                department: mentorData.department,
                designation: mentorData.designation,
                experience: Math.floor(Math.random() * 15) + 5,
                maxStudents: 30,
                currentStudents: 0,
                isActive: true
            });

            await mentor.save();
            createdMentors.push(mentor);
            console.log(`Created mentor: ${mentorData.name}`);
        }

        // Create students
        console.log('Creating students...');
        const createdStudents = [];
        const branches = ['CSE', 'ECE', 'EEE', 'MECH', 'CIVIL', 'IT'];
        
        for (let i = 0; i < SAMPLE_STUDENTS.length; i++) {
            const studentData = SAMPLE_STUDENTS[i];
            const branch = branches[i % branches.length];
            
            // Check if student already exists
            const existingUser = await User.findOne({ email: studentData.email });
            if (existingUser) {
                console.log(`Student ${studentData.email} already exists`);
                continue;
            }

            const hashedPassword = await bcrypt.hash('Student@123', 10);
            
            const user = new User({
                name: studentData.name,
                email: studentData.email,
                passwordHash: hashedPassword,
                role: 'student',
                isActive: true,
                isEmailVerified: true
            });

            await user.save();

            const student = new Student({
                userId: user._id,
                jntuNo: studentData.jntuNo,
                branch: branch,
                semester: 3, // Start from semester 3
                section: 'A',
                mentorId: createdMentors.find(m => m.department === branch)?._id || createdMentors[0]._id,
                attendancePercentage: Math.floor(Math.random() * 20) + 75,
                isActive: true
            });

            await student.save();
            createdStudents.push(student);
            console.log(`Created student: ${studentData.name} (${branch})`);
        }

        // Create previous semester marks for ML training
        console.log('Creating previous semester marks for ML training...');
        
        for (const student of createdStudents) {
            const branch = student.branch;
            
            // Create data for semesters 1-2 (previous semesters)
            for (let semester = 1; semester <= 2; semester++) {
                const subjects = SUBJECTS[branch]?.[semester] || [];
                
                for (const subject of subjects) {
                    const mid1 = generateRandomMarks(15, 28);
                    const mid2 = generateRandomMarks(15, 28);
                    const internal = generateRandomMarks(25, 38);
                    const assignments = generateRandomMarks(5, 9);
                    const labMarks = generateRandomMarks(15, 23);
                    
                    const total = mid1 + mid2 + internal + assignments + labMarks;
                    const sgpa = parseFloat(calculateSGPA(mid1, mid2, internal, assignments, labMarks));
                    
                    const previousMarks = new PreviousSemesterMarks({
                        studentId: student._id,
                        semester: semester,
                        mid1: mid1,
                        mid2: mid2,
                        internal: internal,
                        assignments: assignments,
                        labMarks: labMarks,
                        total: total,
                        sgpa: sgpa,
                        credits: 24
                    });
                    
                    await previousMarks.save();
                }
            }
            
            // Create current semester marks
            const currentSubjects = SUBJECTS[branch]?.[3] || [];
            for (const subject of currentSubjects) {
                const internalMarks = generateRandomMarks(20, 45);
                const externalMarks = generateRandomMarks(35, 48);
                
                const marks = new Marks({
                    studentId: student._id,
                    subject: subject,
                    semester: 3,
                    internalMarks: internalMarks,
                    externalMarks: externalMarks,
                    examType: 'MID1',
                    markedBy: createdMentors.find(m => m.department === branch)?.userId || createdMentors[0].userId
                });
                
                await marks.save();
            }
        }

        console.log('\n✅ Sample data creation completed!');
        console.log('\n📊 Created Data Summary:');
        console.log(`- Mentors: ${createdMentors.length}`);
        console.log(`- Students: ${createdStudents.length}`);
        console.log(`- Previous Semester Records: ${createdStudents.length * 2 * 5} (2 semesters × 5 subjects per student)`);
        console.log(`- Current Semester Marks: ${createdStudents.length * 5} (5 subjects per student)`);
        
        console.log('\n🔑 Login Credentials:');
        console.log('\nStudents (Password: Student@123):');
        createdStudents.forEach(student => {
            console.log(`- ${student.userId.email} (${student.branch})`);
        });
        
        console.log('\nMentors (Password: Mentor@123):');
        createdMentors.forEach(mentor => {
            console.log(`- ${mentor.userId.email} (${mentor.department})`);
        });

    } catch (error) {
        console.error('Error creating sample data:', error);
    } finally {
        await mongoose.disconnect();
    }
};

createSampleData();
