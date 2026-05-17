const mongoose = require('mongoose');

const subjectAttendanceSchema = new mongoose.Schema({
    studentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Student',
        required: true,
    },
    subject: {
        type: String,
        required: true,
    },
    semester: {
        type: Number,
        required: true,
    },
    totalClasses: {
        type: Number,
        default: 0,
    },
    attendedClasses: {
        type: Number,
        default: 0,
    },
    percentage: {
        type: Number,
        default: 0,
    }
}, { timestamps: true });

subjectAttendanceSchema.pre('save', function() {
    if (this.totalClasses > 0) {
        this.percentage = Math.round((this.attendedClasses / this.totalClasses) * 100);
    } else {
        this.percentage = 0;
    }
});

subjectAttendanceSchema.index({ studentId: 1, subject: 1, semester: 1 }, { unique: true });

module.exports = mongoose.model('SubjectAttendance', subjectAttendanceSchema);
