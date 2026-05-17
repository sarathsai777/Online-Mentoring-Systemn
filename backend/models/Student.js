const mongoose = require('mongoose');

const studentSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        unique: true,
    },
    jntuNo: {
        type: String,
        required: true,
        unique: true,
        uppercase: true,
        trim: true,
    },
    branch: {
        type: String,
        required: true,
        enum: ['CSE', 'ECE', 'EEE', 'MECH', 'CIVIL', 'IT'],
    },
    semester: {
        type: Number,
        required: true,
        min: 1,
        max: 8,
    },
    section: {
        type: String,
        required: true,
        uppercase: true,
        trim: true,
    },
    mentorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Mentor',
        default: null,
    },
    isActive: {
        type: Boolean,
        default: true,
    },
    attendancePercentage: {
        type: Number,
        min: 0,
        max: 100,
        default: 0,
    },
    cgpa: {
        type: Number,
        min: 0,
        max: 10,
        default: 0,
    },
    phone: {
        type: String,
        trim: true,
    },
    parentEmail: {
        type: String,
        required: false,
        trim: true,
        lowercase: true,
    },
    // Semester-wise marks (Admin Marks Management)
    marks: [{
        semester: {
            type: Number,
            required: true,
            min: 1,
            max: 8,
        },
        subjects: [{
            subjectName: { type: String, required: true, trim: true },
            mid1: { type: Number, default: 0, min: 0, max: 40 },
            mid2: { type: Number, default: 0, min: 0, max: 40 },
            internal: { type: Number, default: 0, min: 0, max: 30 },
            total: { type: Number, default: 0, min: 0, max: 30 },
        }],
        sgpa: { type: Number, min: 0, max: 10, default: null },
    }],
}, { timestamps: true });

studentSchema.index({ branch: 1, semester: 1 });
studentSchema.index({ mentorId: 1 });

module.exports = mongoose.model('Student', studentSchema);
