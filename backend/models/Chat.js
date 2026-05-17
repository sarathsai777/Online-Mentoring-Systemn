const mongoose = require('mongoose');

const chatSchema = new mongoose.Schema({
    type: {
        type: String,
        enum: ['individual', 'group'],
        required: true
    },
    name: {
        type: String,
        required: function() {
            return this.type === 'group';
        },
        trim: true,
        minlength: 3,
        maxlength: 50
    },
    mentorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Mentor',
        required: true
    },
    participants: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Student'
    }],
    isActive: {
        type: Boolean,
        default: true
    },
    lastMessage: {
        content: String,
        senderId: mongoose.Schema.Types.ObjectId,
        senderRole: String,
        createdAt: Date
    },
    unreadCounts: {
        mentor: { type: Number, default: 0 },
        students: [{
            studentId: mongoose.Schema.Types.ObjectId,
            count: { type: Number, default: 0 }
        }]
    }
}, {
    timestamps: true
});

// Index for efficient queries
chatSchema.index({ mentorId: 1, type: 1 });
chatSchema.index({ participants: 1 });
chatSchema.index({ 'lastMessage.createdAt': -1 });

module.exports = mongoose.model('Chat', chatSchema);
