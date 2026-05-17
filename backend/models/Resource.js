const mongoose = require('mongoose');

const resourceSchema = new mongoose.Schema({
    uploadedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    title: {
        type: String,
        required: true,
        trim: true,
        maxlength: 200,
    },
    fileUrl: {
        type: String,
        required: true,
    },
    fileName: {
        type: String,
        required: true,
    },
    fileSize: {
        type: Number,
        required: true,
    },
    fileType: {
        type: String,
        required: true,
    },
    description: {
        type: String,
        maxlength: 1000,
    },
    category: {
        type: String,
        enum: ['notes', 'assignments', 'papers', 'videos', 'other'],
        default: 'other',
    },
    subject: {
        type: String,
        trim: true,
    },
    semester: {
        type: Number,
        min: 1,
        max: 8,
    },
    department: {
        type: String,
        enum: ['CSE', 'ECE', 'EEE', 'MECH', 'CIVIL', 'IT'],
    },
    visibility: {
        type: String,
        enum: ['public', 'private', 'group', 'department'],
        default: 'public',
    },
    groupId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Group',
    },
    tags: [{
        type: String,
        trim: true,
    }],
    downloadCount: {
        type: Number,
        default: 0,
    },
    isApproved: {
        type: Boolean,
        default: true,
    },
    approvedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
    }
}, { timestamps: true });

resourceSchema.index({ uploadedBy: 1 });
resourceSchema.index({ category: 1 });
resourceSchema.index({ department: 1, semester: 1 });
resourceSchema.index({ visibility: 1 });
resourceSchema.index({ tags: 1 });

module.exports = mongoose.model('Resource', resourceSchema);
