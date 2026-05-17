const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Mentor = require('../models/Mentor');
const Student = require('../models/Student');
const Chat = require('../models/Chat');

// Socket.IO authentication middleware
const authenticateSocket = async (socket, next) => {
    try {
        const token = socket.handshake.auth.token;
        
        if (!token) {
            return next(new Error('Authentication token required'));
        }

        const verified = jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret');
        const user = await User.findById(verified.id).select('-passwordHash');
        
        if (!user || !user.isActive) {
            return next(new Error('User not found or inactive'));
        }

        socket.user = user;
        
        // Get role-specific profile
        if (user.role.toLowerCase() === 'mentor') {
            const mentor = await Mentor.findOne({ userId: user._id });
            socket.mentorProfile = mentor;
        } else if (user.role.toLowerCase() === 'student') {
            const student = await Student.findOne({ userId: user._id });
            socket.studentProfile = student;
        }

        next();
    } catch (err) {
        console.error('Socket authentication error:', err);
        next(new Error('Authentication failed'));
    }
};

// Chat room authorization
const authorizeChatRoom = async (socket, chatId, next) => {
    try {
        const chat = await Chat.findById(chatId).populate('mentorId participants');
        
        if (!chat) {
            return next(new Error('Chat not found'));
        }

        const userRole = socket.user.role.toLowerCase();
        const userId = socket.user._id; // This is the User ID from JWT token

        console.log('Socket authorization check:', {
            chatId,
            userRole,
            userId,
            chatMentorId: chat.mentorId,
            chatMentorIdType: typeof chat.mentorId,
            participants: chat.participants.map(p => p._id)
        });

        // Check if user is the mentor (compare User ID with mentor's User ID)
        if (userRole === 'mentor') {
            // Get the mentor profile to compare User IDs
            const Mentor = require('../models/Mentor');
            const mentor = await Mentor.findOne({ userId: userId });
            
            if (!mentor) {
                console.log('Socket access denied - mentor profile not found');
                return next(new Error('Access denied: Mentor profile not found'));
            }
            
            // Handle both populated and non-populated mentorId
            const chatMentorId = typeof chat.mentorId === 'object' ? chat.mentorId._id : chat.mentorId;
            if (chatMentorId.toString() !== mentor._id.toString()) {
                console.log('Socket access denied - mentor mismatch:', {
                    chatMentorId,
                    mentorId: mentor._id,
                    mentorUserId: userId
                });
                return next(new Error('Access denied: Not your chat'));
            }
            
            console.log('Socket access granted - mentor authorized');
        } 
        // Check if user is a student participant (compare User ID with student's User ID)
        else if (userRole === 'student') {
            // Get the student profile to compare User IDs
            const Student = require('../models/Student');
            const student = await Student.findOne({ userId: userId });
            
            if (!student) {
                console.log('Socket access denied - student profile not found');
                return next(new Error('Access denied: Student profile not found'));
            }
            
            // Check if student is in participants (compare Student IDs)
            const isParticipant = chat.participants.some(p => p._id.toString() === student._id.toString());
            if (!isParticipant) {
                console.log('Socket access denied - student not in participants:', {
                    studentId: student._id,
                    participants: chat.participants.map(p => p._id.toString())
                });
                return next(new Error('Access denied: Not a participant'));
            }
            
            console.log('Socket access granted - student authorized');
        } else {
            console.log('Socket access denied - invalid role:', userRole);
            return next(new Error('Access denied: Invalid role'));
        }

        socket.currentChat = chat;
        next();
    } catch (err) {
        console.error('Chat room authorization error:', err);
        next(new Error('Authorization failed'));
    }
};

// Initialize Socket.IO
const initializeSocket = (io) => {
    // Store io instance globally for route access
    global.io = io;
    
    io.use(authenticateSocket);

    io.on('connection', (socket) => {
        console.log(`User connected: ${socket.user.name} (${socket.user.role})`);

        // Join user to their personal room for notifications
        socket.join(`user:${socket.user._id}`);

        // Join abuse alert role rooms for dashboard notifications
        const role = socket.user.role.toLowerCase();
        if (role === 'admin') {
            socket.join('admin_room');
            console.log(`[socket] ${socket.user.name} joined admin_room`);
        } else if (role === 'mentor' && socket.mentorProfile?._id) {
            socket.join(`mentor_${socket.mentorProfile._id}`);
            console.log(`[socket] ${socket.user.name} joined mentor_${socket.mentorProfile._id}`);
        }

        // Handle joining chat rooms
        socket.on('joinChat', async (data) => {
            try {
                const { chatId } = data;
                
                await authorizeChatRoom(socket, chatId, (err) => {
                    if (err) {
                        socket.emit('error', { message: err.message });
                        return;
                    }
                });

                socket.join(chatId);
                socket.currentChatId = chatId;

                // Notify others in the chat
                socket.to(chatId).emit('userJoined', {
                    userId: socket.user._id,
                    userName: socket.user.name,
                    userRole: socket.user.role
                });

                socket.emit('joinedChat', { chatId });
                console.log(`${socket.user.name} joined chat ${chatId}`);

            } catch (err) {
                console.error('Join chat error:', err);
                socket.emit('error', { message: 'Failed to join chat' });
            }
        });

        // Handle leaving chat rooms
        socket.on('leaveChat', (data) => {
            const { chatId } = data;
            socket.leave(chatId);
            socket.to(chatId).emit('userLeft', {
                userId: socket.user._id,
                userName: socket.user.name,
                userRole: socket.user.role
            });
            socket.emit('leftChat', { chatId });
            console.log(`${socket.user.name} left chat ${chatId}`);
        });

        // Handle sending messages
        socket.on('sendMessage', async (data) => {
            try {
                const { chatId, content } = data;

                if (!content || content.trim().length === 0) {
                    socket.emit('error', { message: 'Message content is required' });
                    return;
                }

                // Robust authorization: ensure the connected user is allowed in this chat
                let authorized = true;
                await authorizeChatRoom(socket, chatId, (err) => {
                    if (err) {
                        authorized = false;
                        socket.emit('error', {
                            message: err.message || 'Not authorized to send messages in this chat'
                        });
                    }
                });

                if (!authorized) {
                    return;
                }

                // authorizeChatRoom sets socket.currentChat and we also keep a simple id flag
                socket.currentChatId = chatId;

                const ChatMessage = require('../models/ChatMessage');
                
                const message = new ChatMessage({
                    chatId,
                    senderId: socket.user._id,
                    senderRole: socket.user.role.toLowerCase(),
                    content: content.trim()
                });

                await message.save();
                await message.populate('senderId', 'name profilePicture');

                // Update unread counts
                if (socket.user.role.toLowerCase() === 'mentor') {
                    // Increment unread count for all student participants
                    const studentUnreadUpdates = socket.currentChat.participants.map(student => ({
                        updateOne: {
                            filter: { 
                                _id: chatId,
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

                    const incrementUpdates = socket.currentChat.participants.map(student => ({
                        updateOne: {
                            filter: { 
                                _id: chatId,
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

                    // Send unread notifications to students
                    socket.currentChat.participants.forEach(student => {
                        io.to(`user:${student.userId}`).emit('unreadMessage', {
                            chatId,
                            unreadCount: 1,
                            senderName: socket.user.name
                        });
                    });
                } else {
                    // Student sending to mentor
                    await Chat.findByIdAndUpdate(chatId, {
                        $inc: { 'unreadCounts.mentor': 1 }
                    });

                    // Send unread notification to mentor
                    io.to(`user:${socket.currentChat.mentorId.userId}`).emit('unreadMessage', {
                        chatId,
                        unreadCount: 1,
                        senderName: socket.user.name
                    });
                }

                // Broadcast message to all in chat room
                io.to(chatId).emit('receiveMessage', {
                    chatId,
                    message
                });

                console.log(`Message sent in chat ${chatId} by ${socket.user.name}`);

            } catch (err) {
                console.error('Send message error:', err);
                socket.emit('error', { message: 'Failed to send message' });
            }
        });

        // Handle marking messages as read
        socket.on('markAsRead', async (data) => {
            try {
                const { chatId, messageIds } = data;
                const ChatMessage = require('../models/ChatMessage');

                // Mark messages as read
                await ChatMessage.updateMany(
                    { 
                        _id: { $in: messageIds },
                        chatId,
                        'readBy.userId': { $ne: socket.user._id }
                    },
                    { 
                        $push: { 
                            readBy: { 
                                userId: socket.user._id, 
                                readAt: new Date() 
                            } 
                        } 
                    }
                );

                // Update unread count in chat
                if (socket.user.role.toLowerCase() === 'mentor') {
                    await Chat.findByIdAndUpdate(chatId, {
                        'unreadCounts.mentor': 0
                    });
                } else {
                    await Chat.updateOne(
                        { 
                            _id: chatId,
                            'unreadCounts.students.studentId': socket.studentProfile._id
                        },
                        { 
                            'unreadCounts.students.$.count': 0 
                        }
                    );
                }

                socket.emit('messagesMarkedAsRead', { chatId, messageIds });
                console.log(`Messages marked as read by ${socket.user.name} in chat ${chatId}`);

            } catch (err) {
                console.error('Mark as read error:', err);
                socket.emit('error', { message: 'Failed to mark messages as read' });
            }
        });

        // Handle typing indicators
        socket.on('typing', (data) => {
            const { chatId, isTyping } = data;
            socket.to(chatId).emit('userTyping', {
                userId: socket.user._id,
                userName: socket.user.name,
                isTyping
            });
        });

        // --- WebRTC Signaling Events ---
        socket.on('joinCall', (data) => {
            const { chatId, isVideo } = data;
            console.log(`${socket.user.name} joined call in ${chatId}`);
            socket.to(chatId).emit('userJoinedCall', {
                userId: socket.user._id,
                userName: socket.user.name,
                socketId: socket.id,
                isVideo
            });
        });

        socket.on('leaveCall', (data) => {
            const { chatId } = data;
            console.log(`${socket.user.name} left call in ${chatId}`);
            socket.to(chatId).emit('userLeftCall', {
                userId: socket.user._id,
                socketId: socket.id
            });
        });

        socket.on('webrtcOffer', (data) => {
            const { targetSocketId, offer } = data;
            io.to(targetSocketId).emit('webrtcOffer', {
                offer,
                fromSocketId: socket.id,
                userId: socket.user._id,
                userName: socket.user.name
            });
        });

        socket.on('webrtcAnswer', (data) => {
            const { targetSocketId, answer } = data;
            io.to(targetSocketId).emit('webrtcAnswer', {
                answer,
                fromSocketId: socket.id
            });
        });

        socket.on('webrtcIceCandidate', (data) => {
            const { targetSocketId, candidate } = data;
            io.to(targetSocketId).emit('webrtcIceCandidate', {
                candidate,
                fromSocketId: socket.id
            });
        });

        // Handle disconnect
        socket.on('disconnect', () => {
            console.log(`User disconnected: ${socket.user.name} (${socket.user.role})`);
            
            // Broadcast userLeftCall to all rooms this socket is in (except its personal room)
            const rooms = Array.from(socket.rooms);
            rooms.forEach(room => {
                if (room !== socket.id && room !== `user:${socket.user._id}`) {
                    socket.to(room).emit('userLeftCall', {
                        userId: socket.user._id,
                        socketId: socket.id
                    });
                }
            });

            if (socket.currentChatId) {
                socket.to(socket.currentChatId).emit('userLeft', {
                    userId: socket.user._id,
                    userName: socket.user.name,
                    userRole: socket.user.role
                });
            }
        });

        // Handle errors
        socket.on('error', (err) => {
            console.error(`Socket error for ${socket.user.name}:`, err);
        });
    });

    return io;
};

module.exports = { initializeSocket, authenticateSocket, authorizeChatRoom };
