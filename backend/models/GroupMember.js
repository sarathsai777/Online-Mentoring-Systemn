const mongoose = require('mongoose');

const groupMemberSchema = new mongoose.Schema({
    groupId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Group',
        required: true,
    },
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    role: {
        type: String,
        enum: ['admin', 'moderator', 'member'],
        default: 'member',
    },
    joinedAt: {
        type: Date,
        default: Date.now,
    },
    isActive: {
        type: Boolean,
        default: true,
    },
    leftAt: {
        type: Date,
    },
    lastReadAt: {
        type: Date,
        default: Date.now,
    },
    unreadCount: {
        type: Number,
        default: 0,
    }
}, { timestamps: true });

groupMemberSchema.index({ groupId: 1, userId: 1 }, { unique: true });
groupMemberSchema.index({ userId: 1 });
groupMemberSchema.index({ groupId: 1, isActive: 1 });

module.exports = mongoose.model('GroupMember', groupMemberSchema);
