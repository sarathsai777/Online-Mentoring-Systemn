const express = require('express');
const router = express.Router();
const Notification = require('../models/Notification');
const Mentor = require('../models/Mentor');
const { auth, authorizeRole } = require('../middleware/authMiddleware');

function parsePageParams(query) {
    const page = Math.max(parseInt(query.page || '1', 10), 1);
    const limit = Math.min(Math.max(parseInt(query.limit || '20', 10), 1), 50);
    const skip = (page - 1) * limit;
    return { page, limit, skip };
}

// @route   GET /api/notifications/admin
// @desc    Get latest abuse notifications for admin
// @access  Admin
router.get('/admin', auth, authorizeRole('Admin', 'admin'), async (req, res) => {
    try {
        const { page, limit, skip } = parsePageParams(req.query);
        const filter = { role: 'admin' };

        const [notifications, unreadCount, total] = await Promise.all([
            Notification.find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            Notification.countDocuments({ ...filter, read: false }),
            Notification.countDocuments(filter),
        ]);
        res.json({ success: true, notifications, unreadCount, page, limit, total });
    } catch (err) {
        console.error('Fetch admin notifications error:', err);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// @route   GET /api/notifications/mentor/me
// @desc    Get latest abuse notifications for current mentor
// @access  Mentor
router.get('/mentor/me', auth, authorizeRole('Mentor', 'mentor'), async (req, res) => {
    try {
        const mentor = await Mentor.findOne({ userId: req.user._id }).select('_id').lean();
        if (!mentor) {
            return res.status(404).json({ success: false, message: 'Mentor profile not found' });
        }

        const { page, limit, skip } = parsePageParams(req.query);
        const filter = { role: 'mentor', mentorId: mentor._id };

        const [notifications, unreadCount, total] = await Promise.all([
            Notification.find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            Notification.countDocuments({ ...filter, read: false }),
            Notification.countDocuments(filter),
        ]);

        res.json({ success: true, notifications, unreadCount, page, limit, total });
    } catch (err) {
        console.error('Fetch mentor notifications (me) error:', err);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// @route   GET /api/notifications/mentor/:mentorId
// @desc    Get latest abuse notifications for a mentor
// @access  Mentor
router.get('/mentor/:mentorId', auth, authorizeRole('Mentor', 'mentor'), async (req, res) => {
    try {
        const mentorSelf = await Mentor.findOne({ userId: req.user._id }).select('_id').lean();
        if (!mentorSelf) {
            return res.status(404).json({ success: false, message: 'Mentor profile not found' });
        }

        const { mentorId } = req.params;
        if (mentorSelf._id.toString() !== mentorId.toString()) {
            return res.status(403).json({ success: false, message: 'Access denied for this mentorId' });
        }

        const { page, limit, skip } = parsePageParams(req.query);
        const filter = { role: 'mentor', mentorId };

        const [notifications, unreadCount, total] = await Promise.all([
            Notification.find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            Notification.countDocuments({ ...filter, read: false }),
            Notification.countDocuments(filter),
        ]);

        res.json({ success: true, notifications, unreadCount, page, limit, total });
    } catch (err) {
        console.error('Fetch mentor notifications error:', err);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// @route   PUT /api/notifications/:id/read
// @desc    Mark a notification as read
// @access  Admin / Mentor
router.put('/:id/read', auth, async (req, res) => {
    try {
        const notif = await Notification.findById(req.params.id);
        if (!notif) return res.status(404).json({ success: false, message: 'Not found' });

        const role = req.user.role?.toLowerCase();
        if (role === 'admin' && notif.role !== 'admin') {
            return res.status(403).json({ success: false, message: 'Not allowed for this notification' });
        }

        if (role === 'mentor') {
            const mentor = await Mentor.findOne({ userId: req.user._id }).select('_id').lean();
            if (!mentor || notif.role !== 'mentor' || !notif.mentorId || notif.mentorId.toString() !== mentor._id.toString()) {
                return res.status(403).json({ success: false, message: 'Not allowed for this notification' });
            }
        }

        notif.read = true;
        await notif.save();

        res.json({ success: true, message: 'Marked as read' });
    } catch (err) {
        console.error('Mark notification read error:', err);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

module.exports = router;
