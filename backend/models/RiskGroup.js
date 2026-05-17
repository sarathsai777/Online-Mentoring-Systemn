const mongoose = require('mongoose');

const riskGroupSchema = new mongoose.Schema({
    groupName: {
        type: String,
        required: true,
        trim: true,
        maxlength: 100,
    },
    description: {
        type: String,
        maxlength: 500,
    },
    riskLevel: {
        type: String,
        enum: ['LOW', 'MEDIUM', 'HIGH'],
        required: true,
    },
    mentorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Mentor',
        required: true,
    },
    department: {
        type: String,
        enum: ['CSE', 'ECE', 'EEE', 'MECH', 'CIVIL', 'IT'],
        required: true,
    },
    semester: {
        type: Number,
        required: true,
        min: 1,
        max: 8,
    },
    clusterCenter: {
        predictedGPA: Number,
        attendancePercentage: Number,
        avgMarks: Number,
    },
    interventionRequired: {
        type: Boolean,
        default: false,
    },
    interventionType: {
        type: String,
        enum: ['counseling', 'extra_classes', 'peer_support', 'parent_meeting'],
    },
    isActive: {
        type: Boolean,
        default: true,
    },
    studentCount: {
        type: Number,
        default: 0,
    }
}, { timestamps: true });

riskGroupSchema.index({ mentorId: 1 });
riskGroupSchema.index({ riskLevel: 1 });
riskGroupSchema.index({ department: 1, semester: 1 });

module.exports = mongoose.model('RiskGroup', riskGroupSchema);
