const mongoose = require('mongoose');

const finalSemesterPredictionSchema = new mongoose.Schema({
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
    predictedFinalGPA: {
        type: Number,
        required: true,
        min: 0,
        max: 10,
    },
    riskLevel: {
        type: String,
        enum: ['LOW', 'MEDIUM', 'HIGH'],
        required: true,
    },
    predictionConfidence: {
        type: Number,
        default: 0,
        min: 0,
        max: 100,
    },
    modelVersion: {
        type: String,
        default: 'v1.0',
    },
    features: {
        mid1: Number,
        mid2: Number,
        internal: Number,
        assignments: Number,
        labMarks: Number,
        attendancePercentage: Number,
        previousSgpa: Number,
    },
    predictionDate: {
        type: Date,
        default: Date.now,
    },
    isActual: {
        type: Boolean,
        default: false,
    },
    actualGPA: {
        type: Number,
        min: 0,
        max: 10,
    }
}, { timestamps: true });

finalSemesterPredictionSchema.index({ studentId: 1, semester: 1 }, { unique: true });
finalSemesterPredictionSchema.index({ riskLevel: 1 });
finalSemesterPredictionSchema.index({ predictionDate: 1 });

module.exports = mongoose.model('FinalSemesterPrediction', finalSemesterPredictionSchema);
