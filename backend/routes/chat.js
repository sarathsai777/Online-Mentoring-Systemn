const express = require('express');
const router = express.Router();
const Chat = require('../models/Chat');
const ChatMessage = require('../models/ChatMessage');
const Mentor = require('../models/Mentor');
const Student = require('../models/Student');
const User = require('../models/User');
const { auth, authorizeRole } = require('../middleware/authMiddleware');
const mongoose = require('mongoose');

// Middleware to verify mentor access to chat
const verifyChatAccess = async (req, res, next) => {
    try {
        const { chatId } = req.params;
        const userId = req.user._id;
        const userRole = req.user.role;

        const chat = await Chat.findById(chatId).populate('mentorId participants');
        
        if (!chat) {
            return res.status(404).json({ message: 'Chat not found' });
        }

        // Check if user is the mentor
        if (userRole.toLowerCase() === 'mentor') {
            const mentor = await Mentor.findOne({ userId: userId });
            
            if (!mentor) {
                return res.status(403).json({ 
                    message: 'Access denied: Mentor profile not found'
                });
            }
            
            // Handle both populated and non-populated mentorId
            const chatMentorId = typeof chat.mentorId === 'object' ? chat.mentorId._id : chat.mentorId;
            if (chatMentorId.toString() !== mentor._id.toString()) {
                return res.status(403).json({ 
                    message: 'Access denied: Not your chat'
                });
            }
        } 
        // Check if user is a student participant
        else if (userRole.toLowerCase() === 'student') {
            const student = await Student.findOne({ userId });
            if (!student || !chat.participants.some(p => p._id.toString() === student._id.toString())) {
                return res.status(403).json({ message: 'Access denied: Not a participant' });
            }
        } else {
            return res.status(403).json({ message: 'Access denied: Invalid role' });
        }

        req.chat = chat;
        next();
    } catch (err) {
        console.error('Chat access verification error:', err);
        res.status(500).json({ message: 'Server error' });
    }
};

// @route   GET /api/mentor/chats
// @desc    Get all chats for mentor (group + individual)
// @access  Mentor
router.get('/chats', auth, authorizeRole('Mentor', 'mentor'), async (req, res) => {
    try {
        const mentor = await Mentor.findOne({ userId: req.user._id });
        if (!mentor) {
            return res.status(404).json({ message: 'Mentor profile not found' });
        }

        const chats = await Chat.find({ 
            mentorId: mentor._id,
            isActive: true 
        })
        .populate('participants', 'userId')
        .populate({
            path: 'participants',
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
                lastMessage: chat.lastMessage,
                unreadCount: chat.unreadCounts?.mentor || 0,
                createdAt: chat.createdAt
            };

            if (chat.type === 'group') {
                chatData.name = 'All Students';
                chatData.participantCount = chat.participants.length;
            } else {
                // Individual chat - use student's name
                const student = chat.participants[0];
                if (student && student.userId) {
                    chatData.name = student.userId.name;
                    chatData.student = {
                        _id: student._id,
                        name: student.userId.name,
                        email: student.userId.email,
                        profilePicture: student.userId.profilePicture
                    };
                }
            }

            return chatData;
        });

        res.json(formattedChats);
    } catch (err) {
        console.error('Get chats error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// @route   GET /api/mentor/chat/:chatId/messages
// @desc    Get messages of a chat
// @access  Mentor (verified)
router.get('/chat/:chatId/messages', auth, verifyChatAccess, async (req, res) => {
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

        // Mark messages as read by current user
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
            if (req.user.role.toLowerCase() === 'mentor') {
                await Chat.findByIdAndUpdate(req.chat._id, {
                    'unreadCounts.mentor': 0
                });
            }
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

// @route   POST /api/mentor/chat/:chatId/message
// @desc    Send message
// @access  Mentor (verified)
router.post('/chat/:chatId/message', auth, verifyChatAccess, async (req, res) => {
    try {
        const { content } = req.body;

        if (!content || content.trim().length === 0) {
            return res.status(400).json({ message: 'Message content is required' });
        }

        const message = new ChatMessage({
            chatId: req.chat._id,
            senderId: req.user._id,
            senderRole: req.user.role.toLowerCase(),
            content: content.trim()
        });

        await message.save();
        await message.populate('senderId', 'name profilePicture');

        // Update unread counts
        if (req.user.role.toLowerCase() === 'mentor') {
            // Increment unread count for all student participants
            const studentUnreadUpdates = req.chat.participants.map(student => ({
                updateOne: {
                    filter: { 
                        _id: req.chat._id,
                        'unreadCounts.students.studentId': { $ne: student._id }
                    },
                    update: { 
                        $push: { 
                            'unreadCounts.students': { 
                                studentId: student._id, 
                                count: 1 
                            } 
                        } 
                    }
                }
            }));

            const incrementUpdates = req.chat.participants.map(student => ({
                updateOne: {
                    filter: { 
                        _id: req.chat._id,
                        'unreadCounts.students.studentId': student._id
                    },
                    update: { 
                        $inc: { 
                            'unreadCounts.students.$.count': 1 
                        } 
                    }
                }
            }));

            await Chat.bulkWrite([...studentUnreadUpdates, ...incrementUpdates]);
        } else {
            // Student sending to mentor
            await Chat.findByIdAndUpdate(req.chat._id, {
                $inc: { 'unreadCounts.mentor': 1 }
            });
        }

        // Emit socket event
        req.app.get('io').to(req.chat._id.toString()).emit('receiveMessage', {
            chatId: req.chat._id,
            message: message
        });

        res.status(201).json(message);
    } catch (err) {
        console.error('Send message error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// @route   PUT /api/mentor/chat/:chatId/message/:messageId/deleteForMe
// @desc    Delete message for current user
// @access  Mentor (verified)
router.put('/chat/:chatId/message/:messageId/deleteForMe', auth, verifyChatAccess, async (req, res) => {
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

// @route   DELETE /api/mentor/chat/:chatId/message/:messageId/deleteForEveryone
// @desc    Delete message for everyone
// @access  Mentor (verified)
router.delete('/chat/:chatId/message/:messageId/deleteForEveryone', auth, verifyChatAccess, async (req, res) => {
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
        req.app.get('io').to(req.chat._id.toString()).emit('messageDeletedForEveryone', {
            chatId: req.chat._id,
            messageId: message._id
        });

        res.json({ message: 'Message deleted for everyone', messageId: message._id });
    } catch (err) {
        console.error('Delete message for everyone error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// @route   POST /api/mentor/chat/create-group
// @desc    Auto-create group chat for assigned students
// @access  Mentor
router.post('/chat/create-group', auth, authorizeRole('Mentor', 'mentor'), async (req, res) => {
    try {
        const mentor = await Mentor.findOne({ userId: req.user._id });
        if (!mentor) {
            return res.status(404).json({ message: 'Mentor profile not found' });
        }

        // Check if group chat already exists
        const existingGroupChat = await Chat.findOne({
            mentorId: mentor._id,
            type: 'group',
            isActive: true
        });

        if (existingGroupChat) {
            return res.status(400).json({ message: 'Group chat already exists' });
        }

        // Get all assigned students
        const students = await Student.find({ 
            mentorId: mentor._id, 
            isActive: true 
        });

        if (students.length === 0) {
            return res.status(400).json({ message: 'No students assigned to create group chat' });
        }

        // Create group chat
        const groupChat = new Chat({
            type: 'group',
            name: 'All Students',
            mentorId: mentor._id,
            participants: students.map(s => s._id),
            unreadCounts: {
                mentor: 0,
                students: students.map(s => ({ studentId: s._id, count: 0 }))
            }
        });

        await groupChat.save();

        // Add welcome message
        const welcomeMessage = new ChatMessage({
            chatId: groupChat._id,
            senderId: req.user._id,
            senderRole: 'mentor',
            content: 'Welcome to the group chat! Feel free to ask questions and share updates.'
        });

        await welcomeMessage.save();

        res.status(201).json({
            _id: groupChat._id,
            type: 'group',
            name: 'All Students',
            participantCount: students.length,
            createdAt: groupChat.createdAt
        });
    } catch (err) {
        console.error('Create group chat error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// @route   POST /api/mentor/chat/create-individual/:studentId
// @desc    Create individual chat if not exists
// @access  Mentor
router.post('/chat/create-individual/:studentId', auth, authorizeRole('Mentor', 'mentor'), async (req, res) => {
    try {
        const { studentId } = req.params;
        const mentor = await Mentor.findOne({ userId: req.user._id });
        
        if (!mentor) {
            return res.status(404).json({ message: 'Mentor profile not found' });
        }

        // Verify student is assigned to this mentor
        const student = await Student.findOne({ 
            _id: studentId, 
            mentorId: mentor._id, 
            isActive: true 
        }).populate('userId', 'name email profilePicture');

        if (!student) {
            return res.status(404).json({ message: 'Student not found or not assigned to you' });
        }

        // Check if individual chat already exists
        const existingChat = await Chat.findOne({
            mentorId: mentor._id,
            type: 'individual',
            participants: { $size: 1, $all: [studentId] },
            isActive: true
        });

        if (existingChat) {
            return res.status(400).json({ message: 'Individual chat already exists' });
        }

        // Create individual chat
        const individualChat = new Chat({
            type: 'individual',
            mentorId: mentor._id,
            participants: [studentId],
            unreadCounts: {
                mentor: 0,
                students: [{ studentId: studentId, count: 0 }]
            }
        });

        await individualChat.save();

        res.status(201).json({
            _id: individualChat._id,
            type: 'individual',
            name: student.userId.name,
            student: {
                _id: student._id,
                name: student.userId.name,
                email: student.userId.email,
                profilePicture: student.userId.profilePicture
            },
            createdAt: individualChat.createdAt
        });
    } catch (err) {
        console.error('Create individual chat error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// @route   GET /api/mentor/chat/:chatId/details
// @desc    Get chat details including participants
// @access  Mentor (verified)
router.get('/chat/:chatId/details', auth, verifyChatAccess, async (req, res) => {
    try {
        const chat = await Chat.findById(req.params.chatId)
            .populate('mentorId', 'userId')
            .populate({
                path: 'mentorId',
                populate: {
                    path: 'userId',
                    select: 'name email profilePicture'
                }
            })
            .populate({
                path: 'participants',
                populate: {
                    path: 'userId',
                    select: 'name email profilePicture phone jntuNo branch semester'
                }
            });

        if (!chat) {
            return res.status(404).json({ message: 'Chat not found' });
        }

        // Format response
        const response = {
            _id: chat._id,
            type: chat.type,
            name: chat.name,
            mentor: {
                _id: chat.mentorId._id,
                name: chat.mentorId.userId?.name,
                email: chat.mentorId.userId?.email,
                profilePicture: chat.mentorId.userId?.profilePicture
            },
            participants: chat.participants.map(student => ({
                _id: student._id,
                name: student.userId?.name,
                email: student.userId?.email,
                profilePicture: student.userId?.profilePicture,
                jntuNo: student.jntuNo,
                branch: student.branch,
                semester: student.semester
            })),
            participantCount: chat.participants.length,
            createdAt: chat.createdAt
        };

        res.json(response);
    } catch (err) {
        console.error('Get chat details error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// @route   PUT /api/mentor/chat/:chatId/rename
// @desc    Rename group chat
// @access  Mentor (verified)
router.put('/chat/:chatId/rename', auth, verifyChatAccess, async (req, res) => {
    try {
        const { name } = req.body;
        const chat = req.chat;

        // Validate chat type
        if (chat.type !== 'group') {
            return res.status(400).json({ message: 'Only group chats can be renamed' });
        }

        // Validate name
        if (!name || typeof name !== 'string') {
            return res.status(400).json({ message: 'Group name is required' });
        }

        const trimmedName = name.trim();
        if (trimmedName.length < 3 || trimmedName.length > 50) {
            return res.status(400).json({ 
                message: 'Group name must be between 3 and 50 characters' 
            });
        }

        // Update chat name
        const updatedChat = await Chat.findByIdAndUpdate(
            req.params.chatId,
            { name: trimmedName },
            { new: true, runValidators: true }
        ).populate('mentorId', 'userId');

        if (!updatedChat) {
            return res.status(404).json({ message: 'Chat not found' });
        }

        // Emit Socket.IO event for real-time update
        const io = req.app.get('io');
        if (io) {
            io.to(req.params.chatId).emit('chatRenamed', {
                chatId: req.params.chatId,
                name: trimmedName,
                updatedBy: {
                    id: req.user._id,
                    name: req.user.name,
                    role: req.user.role
                }
            });
        }

        res.json({
            _id: updatedChat._id,
            type: updatedChat.type,
            name: updatedChat.name,
            updatedAt: updatedChat.updatedAt
        });
    } catch (err) {
        console.error('Rename chat error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;
