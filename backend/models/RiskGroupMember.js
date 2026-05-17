const mongoose = require('mongoose');

const riskGroupMemberSchema = new mongoose.Schema({
    groupId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'RiskGroup',
        required: true,
    },
    studentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Student',
        required: true,
    },
    assignedDate: {
        type: Date,
        default: Date.now,
    },
    riskScore: {
        type: Number,
        min: 0,
        max: 100,
    },
    interventionStatus: {
        type: String,
        enum: ['pending', 'in_progress', 'completed', 'resolved'],
        default: 'pending',
    },
    lastInterventionDate: {
        type: Date,
    },
    notes: {
        type: String,
        maxlength: 1000,
    },
    isActive: {
        type: Boolean,
        default: true,
    },
    removedAt: {
        type: Date,
    },
    removedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
    }
}, { timestamps: true });

riskGroupMemberSchema.index({ groupId: 1, studentId: 1 }, { unique: true });
riskGroupMemberSchema.index({ studentId: 1 });
riskGroupMemberSchema.index({ interventionStatus: 1 });

module.exports = mongoose.model('RiskGroupMember', riskGroupMemberSchema);
