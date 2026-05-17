const mongoose = require('mongoose');

const chatMessageSchema = new mongoose.Schema({
    chatId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Chat',
        required: true
    },
    senderId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    senderRole: {
        type: String,
        enum: ['mentor', 'student'],
        required: true
    },
    content: {
        type: String,
        required: true,
        trim: true,
        maxlength: 1000
    },
    readBy: [{
        userId: mongoose.Schema.Types.ObjectId,
        readAt: {
            type: Date,
            default: Date.now
        }
    }],
    isDeleted: {
        type: Boolean,
        default: false
    },
    deletedBy: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }]
}, {
    timestamps: true
});

// Index for efficient queries
chatMessageSchema.index({ chatId: 1, createdAt: -1 });
chatMessageSchema.index({ senderId: 1 });
chatMessageSchema.index({ 'readBy.userId': 1 });

// Update chat's lastMessage when new message is saved
chatMessageSchema.post('save', async function() {
    const Chat = mongoose.model('Chat');
    await Chat.findByIdAndUpdate(this.chatId, {
        lastMessage: {
            content: this.content,
            senderId: this.senderId,
            senderRole: this.senderRole,
            createdAt: this.createdAt
        }
    });
});

module.exports = mongoose.model('ChatMessage', chatMessageSchema);
