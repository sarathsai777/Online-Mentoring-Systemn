const mongoose = require('mongoose');

const previousSemesterMarksSchema = new mongoose.Schema({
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
    mid1: {
        type: Number,
        required: true,
        min: 0,
        max: 30,
    },
    mid2: {
        type: Number,
        required: true,
        min: 0,
        max: 30,
    },
    internal: {
        type: Number,
        required: true,
        min: 0,
        max: 40,
    },
    assignments: {
        type: Number,
        default: 0,
        min: 0,
        max: 10,
    },
    labMarks: {
        type: Number,
        default: 0,
        min: 0,
        max: 25,
    },
    total: {
        type: Number,
        required: true,
        min: 0,
        max: 100,
    },
    sgpa: {
        type: Number,
        required: true,
        min: 0,
        max: 10,
    },
    credits: {
        type: Number,
        default: 24,
        min: 20,
        max: 28,
    }
}, { timestamps: true });

previousSemesterMarksSchema.pre('save', function (next) {
    if (this.mid1 !== undefined && this.mid2 !== undefined && this.internal !== undefined) {
        this.total = this.mid1 + this.mid2 + this.internal + (this.assignments || 0) + (this.labMarks || 0);
    }
    if (typeof next === 'function') {
        next();
    }
});

previousSemesterMarksSchema.index({ studentId: 1, semester: 1 }, { unique: true });
previousSemesterMarksSchema.index({ semester: 1 });

module.exports = mongoose.model('PreviousSemesterMarks', previousSemesterMarksSchema);
