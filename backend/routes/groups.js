const express = require('express');
const router = express.Router();
const Group = require('../models/Group');
const GroupMember = require('../models/GroupMember');
const GroupMessage = require('../models/GroupMessage');
const { auth, authorizeRole } = require('../middleware/authMiddleware');

// @route   POST /groups
// @desc    Create a new group
// @access  Admin, Mentor
router.post('/', auth, authorizeRole('admin', 'mentor'), async (req, res) => {
    try {
        const { name, members } = req.body; // members array of userIds

        const newGroup = new Group({ name, createdBy: req.user.id });
        await newGroup.save();

        // Add creator to group
        await GroupMember.create({ groupId: newGroup._id, userId: req.user.id });

        // Add other members if provided
        if (members && Array.isArray(members)) {
            const uniqueMembers = [...new Set(members)].filter(id => id !== req.user.id);
            const memberDocs = uniqueMembers.map(id => ({ groupId: newGroup._id, userId: id }));
            if (memberDocs.length > 0) {
                await GroupMember.insertMany(memberDocs);
            }
        }

        res.status(201).json(newGroup);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// @route   GET /groups/me
// @desc    Get groups the current user belongs to
// @access  Private
router.get('/me', auth, async (req, res) => {
    try {
        const memberships = await GroupMember.find({ userId: req.user._id }).populate('groupId');
        const groups = memberships.map(m => m.groupId).filter(g => g != null);
        res.json(groups);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// @route   GET /groups/user/:userId
// @desc    Get groups a user belongs to
// @access  Private
router.get('/user/:userId', auth, async (req, res) => {
    try {
        const memberships = await GroupMember.find({ userId: req.params.userId }).populate('groupId');
        const groups = memberships.map(m => m.groupId).filter(g => g != null);
        res.json(groups);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// @route   POST /groups/:groupId/message
// @desc    Send a message to a group
// @access  Private
router.post('/:groupId/message', auth, async (req, res) => {
    try {
        // Check if user is in group
        const isMember = await GroupMember.findOne({ groupId: req.params.groupId, userId: req.user.id });
        if (!isMember && req.user.role !== 'admin') {
            return res.status(403).json({ message: 'You are not a member of this group' });
        }

        const newMessage = new GroupMessage({
            groupId: req.params.groupId,
            senderId: req.user.id,
            message: req.body.message
        });

        await newMessage.save();
        res.status(201).json(newMessage);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// @route   GET /groups/:groupId/messages
// @desc    Get messages for a group
// @access  Private
router.get('/:groupId/messages', auth, async (req, res) => {
    try {
        // Check membership
        const isMember = await GroupMember.findOne({ groupId: req.params.groupId, userId: req.user.id });
        if (!isMember && req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Access denied' });
        }

        const messages = await GroupMessage.find({ groupId: req.params.groupId })
            .populate('senderId', 'name role')
            .sort({ timestamp: 1 });

        res.json(messages);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
