const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 587,
    secure: false,
    auth: {
        // Use Gmail App Password, not your normal Gmail password.
        user: process.env.EMAIL_USER || process.env.SMTP_USER,
        pass: process.env.EMAIL_PASS || process.env.SMTP_PASS,
    },
});

async function sendParentEmail(student) {
    const studentName = student?.userId?.name || 'Student';
    const jntuno = student?.jntuNo || 'N/A';
    const percentage = student?.attendancePercentage ?? 0;
    const parentEmail = student?.parentEmail;

    if (!parentEmail) {
        throw new Error('Parent email not available');
    }

    if (!(process.env.EMAIL_USER || process.env.SMTP_USER) || !(process.env.EMAIL_PASS || process.env.SMTP_PASS)) {
        throw new Error('Email credentials missing. Set EMAIL_USER and EMAIL_PASS in backend .env');
    }

    const mailOptions = {
        from: process.env.EMAIL_USER,
        to: parentEmail,
        subject: 'Low Attendance Alert',
        text: `Dear Parent,\nYour child ${studentName} (JNTU: ${jntuno}) has low attendance (${percentage}%).\nPlease take necessary action.`,
    };

    try {
        const info = await transporter.sendMail(mailOptions);
        return info;
    } catch (err) {
        console.error('EMAIL ERROR:', err);
        throw new Error(err?.message || 'Email send failed');
    }
}

module.exports = { sendParentEmail };
