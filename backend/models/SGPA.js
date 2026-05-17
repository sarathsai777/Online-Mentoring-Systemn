const mongoose = require('mongoose');

const sgpaSchema = new mongoose.Schema({
    studentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Student',
        required: true
    },
    semester: {
        type: Number,
        required: true,
        min: 1,
        max: 8
    },
    sgpa: {
        type: Number,
        required: true,
        min: 0,
        max: 10
    },
    totalCredits: {
        type: Number,
        required: true,
        min: 0
    },
    totalGradePoints: {
        type: Number,
        required: true,
        min: 0
    }
}, { timestamps: true });

sgpaSchema.index({ studentId: 1, semester: 1 }, { unique: true });

module.exports = mongoose.model('SGPA', sgpaSchema);
