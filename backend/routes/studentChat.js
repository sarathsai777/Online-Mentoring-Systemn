const express = require('express');
const router = express.Router();
const Chat = require('../models/Chat');
const ChatMessage = require('../models/ChatMessage');
const Student = require('../models/Student');
const User = require('../models/User');
const { auth, authorizeRole } = require('../middleware/authMiddleware');

// Middleware to verify student access to chat
const verifyStudentChatAccess = async (req, res, next) => {
    try {
        const { chatId } = req.params;
        const userId = req.user._id;

        const chat = await Chat.findById(chatId).populate('mentorId participants');
        
        if (!chat) {
            return res.status(404).json({ message: 'Chat not found' });
        }

        // Check if user is a student participant
        const student = await Student.findOne({ userId });
        if (!student || !chat.participants.some(p => p._id.toString() === student._id.toString())) {
            return res.status(403).json({ message: 'Access denied: Not a participant' });
        }

        req.chat = chat;
        req.student = student;
        next();
    } catch (err) {
        console.error('Student chat access verification error:', err);
        res.status(500).json({ message: 'Server error' });
    }
};

// @route   GET /api/student/chats
// @desc    Get all chats for student
// @access  Student
router.get('/chats', auth, authorizeRole('Student', 'student'), async (req, res) => {
    try {
        const student = await Student.findOne({ userId: req.user._id });
        if (!student) {
            return res.status(404).json({ message: 'Student profile not found' });
        }

        const chats = await Chat.find({ 
            participants: student._id,
            isActive: true 
        })
        .populate('mentorId')
        .populate({
            path: 'mentorId',
            populate: {
                path: 'userId',
                select: 'name email profilePicture'
            }
        })
        .sort({ 'lastMessage.createdAt': -1 });

        // Format response
        const formattedChats = chats.map(chat => {
            const chatData = {
                _id: chat._id,
                type: chat.type,
                name: chat.name,
                lastMessage: chat.lastMessage,
                unreadCount: chat.unreadCounts?.students?.find(s => s.studentId.toString() === student._id.toString())?.count || 0,
                createdAt: chat.createdAt
            };

            if (chat.type === 'group') {
                chatData.participantCount = chat.participants.length;
                chatData.mentor = {
                    _id: chat.mentorId._id,
                    name: chat.mentorId.userId?.name,
                    email: chat.mentorId.userId?.email,
                    profilePicture: chat.mentorId.userId?.profilePicture
                };
            } else {
                // Individual chat - use mentor's name
                chatData.mentor = {
                    _id: chat.mentorId._id,
                    name: chat.mentorId.userId?.name,
                    email: chat.mentorId.userId?.email,
                    profilePicture: chat.mentorId.userId?.profilePicture
                };
            }

            return chatData;
        });

        res.json(formattedChats);
    } catch (err) {
        console.error('Get student chats error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// @route   GET /api/student/chat/:chatId/messages
// @desc    Get messages of a chat
// @access  Student (verified)
router.get('/chat/:chatId/messages', auth, verifyStudentChatAccess, async (req, res) => {
    try {
        const { page = 1, limit = 50 } = req.query;
        const skip = (page - 1) * limit;

        const messages = await ChatMessage.find({ 
            chatId: req.chat._id,
            isDeleted: false 
        })
        .populate('senderId', 'name profilePicture')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit));

        // Mark messages as read by current student
        const unreadMessages = messages.filter(msg => 
            !msg.readBy.some(read => read.userId.toString() === req.user._id.toString())
        );

        if (unreadMessages.length > 0) {
            await ChatMessage.updateMany(
                { 
                    _id: { $in: unreadMessages.map(msg => msg._id) },
                    'readBy.userId': { $ne: req.user._id }
                },
                { 
                    $push: { 
                        readBy: { 
                            userId: req.user._id, 
                            readAt: new Date() 
                        } 
                    } 
                }
            );

            // Update unread count in chat
            await Chat.updateOne(
                { 
                    _id: req.chat._id,
                    'unreadCounts.students.studentId': req.student._id
                },
                { 
                    'unreadCounts.students.$.count': 0
                }
            );
        }

        res.json({
            messages: messages.reverse(), // Reverse to show oldest first
            pagination: {
                current: parseInt(page),
                limit: parseInt(limit),
                hasMore: messages.length === parseInt(limit)
            }
        });
    } catch (err) {
        console.error('Get messages error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// @route   POST /api/student/chat/:chatId/message
// @desc    Send message
// @access  Student (verified)
router.post('/chat/:chatId/message', auth, verifyStudentChatAccess, async (req, res) => {
    try {
        const { content } = req.body;

        if (!content || content.trim().length === 0) {
            return res.status(400).json({ message: 'Message content is required' });
        }

        const message = new ChatMessage({
            chatId: req.chat._id,
            senderId: req.user._id,
            senderRole: 'student',
            content: content.trim()
        });

        await message.save();
        await message.populate('senderId', 'name profilePicture');

        // Update unread counts
        // Increment unread count for mentor
        await Chat.findByIdAndUpdate(req.chat._id, {
            $inc: { 'unreadCounts.mentor': 1 }
        });

        // Emit socket event
        const io = req.app.get('io');
        if (io) {
            io.to(req.chat._id.toString()).emit('receiveMessage', {
                chatId: req.chat._id,
                message: message
            });
        }

        res.status(201).json(message);
    } catch (err) {
        console.error('Send message error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// @route   PUT /api/student/chat/:chatId/message/:messageId/deleteForMe
// @desc    Delete message for current user
// @access  Student (verified)
router.put('/chat/:chatId/message/:messageId/deleteForMe', auth, verifyStudentChatAccess, async (req, res) => {
    try {
        const message = await ChatMessage.findOne({ _id: req.params.messageId, chatId: req.chat._id });
        if (!message) {
            return res.status(404).json({ message: 'Message not found' });
        }

        if (!message.deletedBy.includes(req.user._id)) {
            message.deletedBy.push(req.user._id);
            await message.save();
        }

        res.json({ message: 'Message deleted for you', messageId: message._id });
    } catch (err) {
        console.error('Delete message for me error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// @route   DELETE /api/student/chat/:chatId/message/:messageId/deleteForEveryone
// @desc    Delete message for everyone
// @access  Student (verified)
router.delete('/chat/:chatId/message/:messageId/deleteForEveryone', auth, verifyStudentChatAccess, async (req, res) => {
    try {
        const message = await ChatMessage.findOne({ _id: req.params.messageId, chatId: req.chat._id });
        if (!message) {
            return res.status(404).json({ message: 'Message not found' });
        }

        // Only sender can delete for everyone
        if (message.senderId.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Not authorized to delete this message for everyone' });
        }

        message.isDeleted = true;
        message.content = 'This message was deleted';
        await message.save();

        // Emit socket event
        const io = req.app.get('io');
        if (io) {
            io.to(req.chat._id.toString()).emit('messageDeletedForEveryone', {
                chatId: req.chat._id,
                messageId: message._id
            });
        }

        res.json({ message: 'Message deleted for everyone', messageId: message._id });
    } catch (err) {
        console.error('Delete message for everyone error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// @route   POST /api/student/chat/create-individual/:mentorId
// @desc    Create individual chat with mentor (if not exists)
// @access  Student
router.post('/chat/create-individual/:mentorId', auth, authorizeRole('Student', 'student'), async (req, res) => {
    try {
        const { mentorId } = req.params;
        const student = await Student.findOne({ userId: req.user._id });
        
        if (!student) {
            return res.status(404).json({ message: 'Student profile not found' });
        }

        // Verify mentor exists
        const Mentor = require('../models/Mentor');
        const mentor = await Mentor.findById(mentorId).populate('userId');
        if (!mentor) {
            return res.status(404).json({ message: 'Mentor not found' });
        }

        // Check if individual chat already exists
        const existingChat = await Chat.findOne({
            mentorId: mentorId,
            type: 'individual',
            participants: { $size: 1, $all: [student._id] },
            isActive: true
        });

        if (existingChat) {
            return res.status(400).json({ message: 'Individual chat already exists' });
        }

        // Create individual chat
        const individualChat = new Chat({
            type: 'individual',
            name: mentor.userId?.name || 'Mentor',
            mentorId: mentorId,
            participants: [student._id],
            unreadCounts: {
                mentor: 0,
                students: [{ studentId: student._id, count: 0 }]
            }
        });

        await individualChat.save();

        res.status(201).json({
            _id: individualChat._id,
            type: 'individual',
            name: mentor.userId?.name || 'Mentor',
            mentor: {
                _id: mentor._id,
                name: mentor.userId?.name,
                email: mentor.userId?.email,
                profilePicture: mentor.userId?.profilePicture
            },
            createdAt: individualChat.createdAt
        });
    } catch (err) {
        console.error('Create individual chat error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;
