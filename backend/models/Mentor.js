const mongoose = require('mongoose');

const DEPARTMENTS = ['CSE', 'ECE', 'EEE', 'MECH', 'CIVIL', 'IT'];

const mentorSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        unique: true,
    },
    department: {
        type: String,
        required: true,
        enum: DEPARTMENTS,
        uppercase: true,
        trim: true,
    },
    maxStudents: {
        type: Number,
        default: 30,
        min: 1,
        max: 50,
    },
    currentStudents: {
        type: Number,
        default: 0,
    },
    isActive: {
        type: Boolean,
        default: true,
    },
    designation: {
        type: String,
        default: 'Assistant Professor',
    },
    experience: {
        type: Number,
        default: 0,
        min: 0,
    }
}, { timestamps: true });

mentorSchema.index({ department: 1 });
mentorSchema.index({ isActive: 1 });

module.exports = mongoose.model('Mentor', mentorSchema);
