const express = require('express');
const router = express.Router();
const User = require('../models/User');
const FriendMessage = require('../models/FriendMessage');
const { auth, authorizeRole } = require('../middleware/authMiddleware');
const { detectAbuse, handleAbuse } = require('../services/abuseService');

// Helper: verify current user and friend are friends
async function verifyFriends(req, res, friendId) {
    const currentUser = await User.findById(req.user._id);
    if (!currentUser?.friends?.some((f) => String(f) === String(friendId))) {
        return res.status(403).json({ message: 'You can only chat with friends' });
    }
    const friendUser = await User.findById(friendId);
    if (!friendUser || friendUser.role !== 'student') {
        return res.status(404).json({ message: 'Friend not found' });
    }
    return null;
}

// @route   POST /api/chat/send
// @desc    Send a message to a friend (with real-time abuse detection)
// @access  Student
// Body: { receiverId, message }
router.post('/send', auth, authorizeRole('Student', 'student'), async (req, res) => {
    try {
        const { receiverId, message } = req.body;
        const senderId = req.user._id;

        if (!receiverId || !message || typeof message !== 'string' || !message.trim()) {
            return res.status(400).json({ message: 'receiverId and message are required' });
        }

        const err = await verifyFriends(req, res, receiverId);
        if (err) return err;

        // ── 1. Run abuse detection BEFORE saving ─────────────────────────────
        let detectionResult = { isToxic: false, badWord: null, score: null, method: 'skip' };
        try {
            detectionResult = await detectAbuse(message.trim());
            console.log('ML RESULT:', detectionResult);
        } catch (detectionErr) {
            // Detection failure must NEVER block message delivery
            console.error('[friendChat] Abuse detection threw unexpectedly:', detectionErr.message);
        }

        // ── 2. Save message (always saved, toxic ones get flagged) ───────────
        const doc = new FriendMessage({
            sender: senderId,
            receiver: receiverId,
            message: message.trim(),
            flagged: detectionResult.isToxic,
            badWord: detectionResult.badWord || null,
            abuseScore: detectionResult.score || null,
        });
        await doc.save();

        // ── 3. If toxic → trigger notifications (async, non-blocking) ────────
        if (detectionResult.isToxic) {
            console.log(`[friendChat] Abuse detected for sender=${senderId} badWord=${detectionResult.badWord || 'N/A'}`);
            const io = req.app.get('io');
            // Fire-and-forget: don't await so response is instant
            handleAbuse(io, doc, req.user, detectionResult).catch((notifyErr) => {
                console.error('[friendChat] handleAbuse error:', notifyErr.message);
            });
        } else {
            console.log(`[friendChat] Message clean for sender=${senderId}`);
        }

        // ── 4. Respond to client ─────────────────────────────────────────────
        res.status(201).json({
            _id: doc._id,
            sender: doc.sender,
            receiver: doc.receiver,
            message: doc.message,
            timestamp: doc.timestamp,
            flagged: doc.flagged,
            badWord: doc.badWord,
        });
    } catch (err) {
        console.error('Send friend message error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// @route   GET /api/chat/messages/:friendId
// @desc    Get messages between current user and friend
// @access  Student
router.get('/messages/:friendId', auth, authorizeRole('Student', 'student'), async (req, res) => {
    try {
        const { friendId } = req.params;
        const currentUserId = req.user._id;

        const err = await verifyFriends(req, res, friendId);
        if (err) return err;

        const messages = await FriendMessage.find({
            $or: [
                { sender: currentUserId, receiver: friendId },
                { sender: friendId, receiver: currentUserId },
            ],
        })
            .sort({ timestamp: 1 })
            .lean();

        const formatted = messages.map((m) => ({
            _id: m._id,
            sender: m.sender,
            receiver: m.receiver,
            message: m.message,
            timestamp: m.timestamp,
            isDeletedForEveryone: m.isDeletedForEveryone,
            flagged: m.flagged,
        }));

        res.json({ messages: formatted });
    } catch (err) {
        console.error('Get friend messages error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// @route   PUT /api/chat/message/:messageId/deleteForMe
// @desc    Delete message for current user
// @access  Student
router.put('/message/:messageId/deleteForMe', auth, authorizeRole('Student', 'student'), async (req, res) => {
    try {
        const message = await FriendMessage.findById(req.params.messageId);
        if (!message) {
            return res.status(404).json({ message: 'Message not found' });
        }

        // Must be sender or receiver
        if (message.sender.toString() !== req.user._id.toString() && message.receiver.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Not authorized' });
        }

        if (!message.deletedBy.includes(req.user._id)) {
            message.deletedBy.push(req.user._id);
            await message.save();
        }

        res.json({ message: 'Message deleted for you', messageId: message._id });
    } catch (err) {
        console.error('Delete friend message for me error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// @route   DELETE /api/chat/message/:messageId/deleteForEveryone
// @desc    Delete message for everyone
// @access  Student
router.delete('/message/:messageId/deleteForEveryone', auth, authorizeRole('Student', 'student'), async (req, res) => {
    try {
        const message = await FriendMessage.findById(req.params.messageId);
        if (!message) {
            return res.status(404).json({ message: 'Message not found' });
        }

        // Only sender can delete for everyone
        if (message.sender.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Not authorized to delete this message for everyone' });
        }

        message.isDeletedForEveryone = true;
        message.message = 'This message was deleted';
        await message.save();

        // Emit socket event to the receiver
        const io = req.app.get('io');
        if (io) {
            io.to(`user:${message.receiver.toString()}`).emit('friendMessageDeleted', {
                messageId: message._id,
                senderId: message.sender.toString()
            });
            // Also emit to the sender's other devices
            io.to(`user:${message.sender.toString()}`).emit('friendMessageDeleted', {
                messageId: message._id,
                senderId: message.sender.toString()
            });
        }

        res.json({ message: 'Message deleted for everyone', messageId: message._id });
    } catch (err) {
        console.error('Delete friend message for everyone error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;
