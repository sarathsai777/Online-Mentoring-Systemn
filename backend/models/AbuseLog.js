const mongoose = require('mongoose');

/**
 * AbuseLog — records every detected toxic message event.
 * Used for admin audit trail and reporting.
 */
const abuseLogSchema = new mongoose.Schema({
    messageId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'FriendMessage',
        required: true,
    },
    senderId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    // Denormalized for fast reads in admin panel (no populate needed)
    studentName: { type: String, required: true, trim: true },
    jntuno: { type: String, required: true, uppercase: true, trim: true },
    semester: { type: Number, required: true },
    message: { type: String, required: true },
    badWord: { type: String, default: null },
    score: { type: Number, default: null },
    detectionMethod: {
        type: String,
        enum: ['model', 'keyword'],
        default: 'keyword',
    },
    notifiedAdmin: { type: Boolean, default: false },
    notifiedMentor: { type: Boolean, default: false },
    mentorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Mentor',
        default: null,
    },
}, { timestamps: true });

abuseLogSchema.index({ senderId: 1, createdAt: -1 });
abuseLogSchema.index({ flagged: 1, createdAt: -1 });

module.exports = mongoose.model('AbuseLog', abuseLogSchema);
