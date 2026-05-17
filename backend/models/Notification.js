const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    studentName: { type: String, required: true },
    jntuno: { type: String, required: true },
    semester: { type: Number, required: true },
    message: { type: String, required: true },
    badWord: { type: String },
    role: { type: String, enum: ['admin', 'mentor'], required: true },
    mentorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Mentor' },
    read: { type: Boolean, default: false }
}, { timestamps: true });

// Indexes for performance (Task 12)
notificationSchema.index({ role: 1, createdAt: -1 });
notificationSchema.index({ mentorId: 1, createdAt: -1 });
notificationSchema.index({ read: 1 });

module.exports = mongoose.model('Notification', notificationSchema);
