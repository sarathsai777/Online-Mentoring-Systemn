const mongoose = require('mongoose');

const performanceSchema = new mongoose.Schema({
    studentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Student',
        required: true,
    },
    semester: {
        type: Number,
        required: true,
        min: 1,
        max: 8,
    },
    attendancePercentage: {
        type: Number,
        default: 0,
        min: 0,
        max: 100,
    },
    avgMarks: {
        type: Number,
        default: 0,
        min: 0,
        max: 100,
    },
    gpa: {
        type: Number,
        default: 0,
        min: 0,
        max: 10,
    },
    riskLevel: {
        type: String,
        enum: ['LOW', 'MEDIUM', 'HIGH'],
        default: 'LOW',
    },
    predictedGrade: {
        type: String,
        enum: ['O', 'A+', 'A', 'B+', 'B', 'C', 'F', 'N/A'],
        default: 'N/A',
    },
    confidence: {
        type: Number,
        default: 0,
        min: 0,
        max: 100,
    },
    lastUpdated: {
        type: Date,
        default: Date.now,
    }
}, { timestamps: true });

performanceSchema.index({ studentId: 1, semester: 1 }, { unique: true });
performanceSchema.index({ riskLevel: 1 });
performanceSchema.index({ semester: 1 });

module.exports = mongoose.model('Performance', performanceSchema);
