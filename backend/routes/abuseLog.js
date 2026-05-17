/**
 * abuseLog.js — Admin-only REST API for viewing abuse log history.
 *
 * GET  /api/abuse-logs          — paginated list (most recent first)
 * GET  /api/abuse-logs/stats    — summary counts
 */

const express = require('express');
const router = express.Router();
const AbuseLog = require('../models/AbuseLog');
const { auth, authorizeRole } = require('../middleware/authMiddleware');

// @route   GET /api/abuse-logs
// @desc    Get paginated abuse log (admin only)
// @access  Admin
router.get('/', auth, authorizeRole('admin', 'Admin'), async (req, res) => {
    try {
        const page = Math.max(1, parseInt(req.query.page) || 1);
        const limit = Math.min(100, parseInt(req.query.limit) || 20);
        const skip = (page - 1) * limit;

        const [logs, total] = await Promise.all([
            AbuseLog.find({})
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            AbuseLog.countDocuments({}),
        ]);

        res.json({
            logs,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        });
    } catch (err) {
        console.error('Get abuse logs error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// @route   GET /api/abuse-logs/stats
// @desc    Summary stats: total flagged, today, unique students
// @access  Admin
router.get('/stats', auth, authorizeRole('admin', 'Admin'), async (req, res) => {
    try {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const [total, todayCount, uniqueStudents] = await Promise.all([
            AbuseLog.countDocuments({}),
            AbuseLog.countDocuments({ createdAt: { $gte: today } }),
            AbuseLog.distinct('senderId'),
        ]);

        res.json({
            totalFlagged: total,
            flaggedToday: todayCount,
            uniqueStudents: uniqueStudents.length,
        });
    } catch (err) {
        console.error('Abuse log stats error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;
