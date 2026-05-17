const mongoose = require('mongoose');

const groupSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true,
        maxlength: 100,
    },
    description: {
        type: String,
        maxlength: 500,
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    groupType: {
        type: String,
        enum: ['class', 'project', 'mentor_group', 'general'],
        default: 'general',
    },
    department: {
        type: String,
        enum: ['CSE', 'ECE', 'EEE', 'MECH', 'CIVIL', 'IT'],
    },
    semester: {
        type: Number,
        min: 1,
        max: 8,
    },
    isActive: {
        type: Boolean,
        default: true,
    },
    maxMembers: {
        type: Number,
        default: 50,
        min: 2,
        max: 200,
    },
    lastActivity: {
        type: Date,
        default: Date.now,
    }
}, { timestamps: true });

groupSchema.index({ createdBy: 1 });
groupSchema.index({ groupType: 1 });
groupSchema.index({ department: 1, semester: 1 });

module.exports = mongoose.model('Group', groupSchema);
