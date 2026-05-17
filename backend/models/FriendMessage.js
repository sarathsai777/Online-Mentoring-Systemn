const mongoose = require('mongoose');

const friendMessageSchema = new mongoose.Schema({
    sender: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    receiver: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    message: {
        type: String,
        required: true,
        trim: true,
        maxlength: 2000,
    },
    timestamp: {
        type: Date,
        default: Date.now,
    },
    isDeletedForEveryone: {
        type: Boolean,
        default: false
    },
    deletedBy: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }],
    // ── Abuse detection fields ─────────────────────────────────────────────
    flagged: {
        type: Boolean,
        default: false,
        index: true,
    },
    badWord: {
        type: String,
        default: null,
        trim: true,
    },
    abuseScore: {
        type: Number,
        default: null,
        min: 0,
        max: 1,
    },
}, { timestamps: true });

friendMessageSchema.index({ sender: 1, receiver: 1, timestamp: -1 });
friendMessageSchema.index({ receiver: 1, sender: 1, timestamp: -1 });

module.exports = mongoose.model('FriendMessage', friendMessageSchema);
