const mongoose = require('mongoose');

const marksSchema = new mongoose.Schema({
    studentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Student',
        required: true,
    },
    subject: {
        type: String,
        required: true,
        trim: true,
    },
    semester: {
        type: Number,
        required: true,
        min: 1,
        max: 8,
    },
    internalMarks: {
        type: Number,
        required: true,
        min: 0,
        max: 50,
    },
    midMarks: {
        type: Number,
        min: 0,
        max: 100,
    },
    externalMarks: {
        type: Number,
        required: true,
        min: 0,
        max: 50,
    },
    semMarks: {
        type: Number,
        min: 0,
        max: 100,
    },
    total: {
        type: Number,
        required: false,
        min: 0,
        max: 100,
    },
    grade: {
        type: String,
        enum: ['O', 'A+', 'A', 'B+', 'B', 'C', 'F'],
    },
    credits: {
        type: Number,
        default: 4,
        min: 1,
        max: 6,
    },
    examType: {
        type: String,
        enum: ['MID1', 'MID2', 'FINAL', 'INTERNAL'],
        required: true,
    },
    markedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    }
}, { timestamps: true });

// Keep backward compatibility: support midMarks/semMarks aliases.
marksSchema.pre('validate', function (next) {
    if (this.internalMarks === undefined && this.midMarks !== undefined) {
        this.internalMarks = this.midMarks;
    }
    if (this.externalMarks === undefined && this.semMarks !== undefined) {
        this.externalMarks = this.semMarks;
    }
    if (this.midMarks === undefined && this.internalMarks !== undefined) {
        this.midMarks = this.internalMarks;
    }
    if (this.semMarks === undefined && this.externalMarks !== undefined) {
        this.semMarks = this.externalMarks;
    }
    if (typeof next === 'function') next();
});

marksSchema.pre('save', function (next) {
    if (this.internalMarks !== undefined && this.externalMarks !== undefined) {
        this.total = this.internalMarks + this.externalMarks;
        
        // Auto-grade calculation
        if (this.total >= 90) this.grade = 'O';
        else if (this.total >= 80) this.grade = 'A+';
        else if (this.total >= 70) this.grade = 'A';
        else if (this.total >= 60) this.grade = 'B+';
        else if (this.total >= 50) this.grade = 'B';
        else if (this.total >= 40) this.grade = 'C';
        else this.grade = 'F';
    }
    if (typeof next === 'function') {
        next();
    }
});

marksSchema.index({ studentId: 1, semester: 1, examType: 1 });
marksSchema.index({ subject: 1 });

module.exports = mongoose.model('Marks', marksSchema);
