const express = require('express');
const router = express.Router();
const Message = require('../models/Message');
const User = require('../models/User');
const { auth } = require('../middleware/authMiddleware');

// @route   POST /messages
// @desc    Send a direct message (Note: real-time typically handled via sockets, but REST fallback is good)
// @access  Private
router.post('/', auth, async (req, res) => {
    try {
        const { receiverId, message } = req.body;

        // Validate receiver exists
        const receiver = await User.findById(receiverId);
        if (!receiver) return res.status(404).json({ message: 'Receiver not found' });

        const newMessage = new Message({
            senderId: req.user.id,
            receiverId,
            message
        });

        await newMessage.save();
        res.status(201).json(newMessage);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// @route   GET /messages/:user1/:user2
// @desc    Get DM history between two users
// @access  Private
router.get('/:user1/:user2', auth, async (req, res) => {
    try {
        const { user1, user2 } = req.params;

        // Ensure caller is one of the users
        if (req.user.id !== user1 && req.user.id !== user2) {
            if (req.user.role !== 'admin') {
                return res.status(403).json({ message: 'Unauthorized' });
            }
        }

        const messages = await Message.find({
            $or: [
                { senderId: user1, receiverId: user2 },
                { senderId: user2, receiverId: user1 }
            ]
        }).sort({ timestamp: 1 });

        res.json(messages);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// @route   GET /messages/history/me
// @desc    Get message history for the logged-in user (as sender or receiver)
// @access  Private
router.get('/history/me', auth, async (req, res) => {
    try {
        const messages = await Message.find({
            $or: [
                { senderId: req.user._id },
                { receiverId: req.user._id }
            ]
        })
        .populate('senderId', 'name email profilePicture role')
        .populate('receiverId', 'name email profilePicture role')
        .sort({ createdAt: -1 });

        res.json(messages);
    } catch (err) {
        console.error('Get my messages error:', err);
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
