const mongoose = require('mongoose');

const allocationSchema = new mongoose.Schema({
    mentorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Mentor',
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
    }
}, { timestamps: true });

// Prevent duplicate allocations between same mentor and student
allocationSchema.index({ mentorId: 1, studentId: 1 }, { unique: true });

module.exports = mongoose.model('Allocation', allocationSchema);
