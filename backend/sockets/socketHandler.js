const Message = require('../models/Message');
const GroupMessage = require('../models/GroupMessage');
const GroupMember = require('../models/GroupMember');
const User = require('../models/User');
const { v4: uuidv4 } = require('uuid');

module.exports = (io) => {
    // Store active users and their socket IDs
    const activeUsers = new Map();

    io.on('connection', (socket) => {
        console.log('New client connected:', socket.id);

        // --- AUTHENTICATION & USER MANAGEMENT --- //

        // User authentication and registration
        socket.on('authenticate', async (data) => {
            try {
                const { token, userId } = data;
                
                // Verify user exists
                const user = await User.findById(userId);
                if (!user) {
                    socket.emit('auth-error', { message: 'User not found' });
                    return;
                }

                // Store user mapping
                activeUsers.set(userId, {
                    socketId: socket.id,
                    userId: userId,
                    name: user.name,
                    role: user.role,
                    connectedAt: new Date()
                });

                // Join user's personal room for direct messages
                socket.join(userId);

                // Abuse alert rooms for admins and mentors
                if (user.role.toLowerCase() === 'admin') {
                    socket.join('admin_room');
                    console.log(`Admin ${user.name} joined admin_room`);
                } else if (user.role.toLowerCase() === 'mentor') {
                    socket.join(`mentor_${userId}`);
                    console.log(`Mentor ${user.name} joined mentor_${userId}`);
                }
                
                // Join user's groups
                const userGroups = await GroupMember.find({ 
                    userId, 
                    isActive: true 
                }).populate('groupId');
                
                userGroups.forEach(groupMember => {
                    socket.join(groupMember.groupId._id.toString());
                });

                socket.emit('authenticated', { 
                    success: true, 
                    user: { id: user._id, name: user.name, role: user.role }
                });

                // Notify others that user is online
                socket.broadcast.emit('user-online', {
                    userId: userId,
                    name: user.name,
                    role: user.role
                });

                console.log(`User ${user.name} (${userId}) authenticated successfully`);

            } catch (error) {
                console.error('Authentication error:', error);
                socket.emit('auth-error', { message: 'Authentication failed' });
            }
        });

        // Get online users
        socket.on('get-online-users', () => {
            const onlineUsers = Array.from(activeUsers.values()).map(user => ({
                userId: user.userId,
                name: user.name,
                role: user.role,
                connectedAt: user.connectedAt
            }));
            socket.emit('online-users', onlineUsers);
        });

        // --- CHAT SYSTEM (Direct & Group) --- //

        // Direct Message Handler
        socket.on('send-direct-message', async (data) => {
            try {
                const { senderId, receiverId, message, messageType = 'text', fileUrl, fileName } = data;

                // Validate sender is authenticated
                const sender = activeUsers.get(senderId);
                if (!sender || sender.socketId !== socket.id) {
                    socket.emit('error', { message: 'Unauthorized' });
                    return;
                }

                // Create and save message
                const messageDoc = new Message({
                    senderId,
                    receiverId,
                    message,
                    messageType,
                    fileUrl,
                    fileName,
                    fileSize: data.fileSize,
                    isRead: false
                });

                await messageDoc.save();

                // Populate message details
                const populatedMessage = await Message.findById(messageDoc._id)
                    .populate('senderId', 'name profilePicture')
                    .populate('receiverId', 'name profilePicture');

                // Send to receiver if online
                const receiver = activeUsers.get(receiverId);
                if (receiver) {
                    io.to(receiver.socketId).emit('receive-direct-message', populatedMessage);
                }

                // Send confirmation to sender
                socket.emit('message-sent', populatedMessage);

                console.log(`Direct message from ${sender.name} to ${receiverId}: ${message.substring(0, 50)}...`);

            } catch (error) {
                console.error('Error sending direct message:', error);
                socket.emit('error', { message: 'Failed to send message' });
            }
        });

        // Mark messages as read
        socket.on('mark-messages-read', async (data) => {
            try {
                const { userId, senderId } = data;

                // Update unread messages from sender to current user
                await Message.updateMany(
                    { 
                        senderId, 
                        receiverId: userId, 
                        isRead: false 
                    },
                    { 
                        isRead: true, 
                        readAt: new Date() 
                    }
                );

                // Notify sender that messages were read
                const sender = activeUsers.get(senderId);
                if (sender) {
                    io.to(sender.socketId).emit('messages-read', { 
                        readerId: userId, 
                        readAt: new Date() 
                    });
                }

            } catch (error) {
                console.error('Error marking messages as read:', error);
            }
        });

        // Group Message Handler
        socket.on('send-group-message', async (data) => {
            try {
                const { groupId, senderId, message, messageType = 'text', fileUrl, fileName, replyTo } = data;

                // Validate sender is authenticated
                const sender = activeUsers.get(senderId);
                if (!sender || sender.socketId !== socket.id) {
                    socket.emit('error', { message: 'Unauthorized' });
                    return;
                }

                // Check if user is member of the group
                const membership = await GroupMember.findOne({ 
                    groupId, 
                    userId: senderId, 
                    isActive: true 
                });
                if (!membership) {
                    socket.emit('error', { message: 'Not a member of this group' });
                    return;
                }

                // Create and save group message
                const groupMessage = new GroupMessage({
                    groupId,
                    senderId,
                    message,
                    messageType,
                    fileUrl,
                    fileName,
                    fileSize: data.fileSize,
                    replyTo
                });

                await groupMessage.save();

                // Populate message details
                const populatedMessage = await GroupMessage.findById(groupMessage._id)
                    .populate('senderId', 'name profilePicture')
                    .populate('replyTo', 'senderId message');

                // Update last activity for group
                await GroupMember.updateMany(
                    { groupId, isActive: true },
                    { lastReadAt: new Date() }
                );

                // Broadcast to group room
                io.to(groupId).emit('receive-group-message', populatedMessage);

                // Update unread counts for other members
                const groupMembers = await GroupMember.find({ 
                    groupId, 
                    userId: { $ne: senderId }, 
                    isActive: true 
                });

                groupMembers.forEach(member => {
                    const memberSocket = activeUsers.get(member.userId.toString());
                    if (memberSocket) {
                        io.to(memberSocket.socketId).emit('unread-count-update', {
                            groupId,
                            count: member.unreadCount + 1
                        });
                    }
                });

                console.log(`Group message in ${groupId} from ${sender.name}: ${message.substring(0, 50)}...`);

            } catch (error) {
                console.error('Error sending group message:', error);
                socket.emit('error', { message: 'Failed to send group message' });
            }
        });

        // Join group room
        socket.on('join-group', async (data) => {
            try {
                const { groupId, userId } = data;

                // Verify membership
                const membership = await GroupMember.findOne({ 
                    groupId, 
                    userId, 
                    isActive: true 
                });
                if (!membership) {
                    socket.emit('error', { message: 'Not a member of this group' });
                    return;
                }

                socket.join(groupId);
                
                // Update last read time
                membership.lastReadAt = new Date();
                membership.unreadCount = 0;
                await membership.save();

                socket.emit('joined-group', { groupId });

                // Notify group members that user is online in group
                socket.to(groupId).emit('group-member-online', {
                    groupId,
                    userId,
                    name: activeUsers.get(userId)?.name
                });

                console.log(`User ${userId} joined group ${groupId}`);

            } catch (error) {
                console.error('Error joining group:', error);
                socket.emit('error', { message: 'Failed to join group' });
            }
        });

        // Leave group room
        socket.on('leave-group', (data) => {
            const { groupId } = data;
            socket.leave(groupId);
            socket.to(groupId).emit('group-member-offline', {
                groupId,
                userId: Array.from(activeUsers.keys()).find(key => activeUsers.get(key).socketId === socket.id)
            });
        });

        // --- VIDEO CALL (WebRTC Signaling) --- //

        // Generate unique room ID for video call
        socket.on('create-video-room', (data) => {
            const { userId, isGroup = false } = data;
            const roomId = uuidv4();
            
            socket.join(roomId);
            
            // Store room info
            socket.videoRoomId = roomId;
            socket.isGroupCall = isGroup;
            
            socket.emit('video-room-created', { roomId, isCreator: true });
            
            console.log(`Video room created: ${roomId} by user ${userId}`);
        });

        // Join existing video room
        socket.on('join-video-room', (data) => {
            const { roomId, userId } = data;
            
            socket.join(roomId);
            socket.videoRoomId = roomId;
            
            // Notify existing participants
            socket.to(roomId).emit('user-joined-video-room', {
                userId,
                socketId: socket.id
            });
            
            // Send current participants to new user
            const participants = Array.from(io.sockets.adapter.rooms.get(roomId) || [])
                .filter(id => id !== socket.id);
            
            socket.emit('video-room-participants', { participants });
            
            console.log(`User ${userId} joined video room ${roomId}`);
        });

        // WebRTC Signaling events
        socket.on('video-offer', (data) => {
            const { targetUserId, offer } = data;
            const targetSocket = Array.from(activeUsers.values())
                .find(user => user.userId === targetUserId)?.socketId;
            
            if (targetSocket) {
                io.to(targetSocket).emit('video-offer', {
                    offer,
                    callerId: activeUsers.get(Array.from(activeUsers.keys())
                        .find(key => activeUsers.get(key).socketId === socket.id))?.userId
                });
            }
        });

        socket.on('video-answer', (data) => {
            const { targetUserId, answer } = data;
            const targetSocket = Array.from(activeUsers.values())
                .find(user => user.userId === targetUserId)?.socketId;
            
            if (targetSocket) {
                io.to(targetSocket).emit('video-answer', {
                    answer,
                    responderId: activeUsers.get(Array.from(activeUsers.keys())
                        .find(key => activeUsers.get(key).socketId === socket.id))?.userId
                });
            }
        });

        socket.on('ice-candidate', (data) => {
            const { targetUserId, candidate } = data;
            const targetSocket = Array.from(activeUsers.values())
                .find(user => user.userId === targetUserId)?.socketId;
            
            if (targetSocket) {
                io.to(targetSocket).emit('ice-candidate', {
                    candidate,
                    senderId: activeUsers.get(Array.from(activeUsers.keys())
                        .find(key => activeUsers.get(key).socketId === socket.id))?.userId
                });
            }
        });

        // Leave video room
        socket.on('leave-video-room', () => {
            if (socket.videoRoomId) {
                socket.to(socket.videoRoomId).emit('user-left-video-room', {
                    userId: activeUsers.get(Array.from(activeUsers.keys())
                        .find(key => activeUsers.get(key).socketId === socket.id))?.userId
                });
                
                socket.leave(socket.videoRoomId);
                delete socket.videoRoomId;
            }
        });

        // Screen sharing events
        socket.on('start-screen-share', (data) => {
            const { roomId } = data;
            socket.to(roomId).emit('screen-share-started', {
                userId: activeUsers.get(Array.from(activeUsers.keys())
                    .find(key => activeUsers.get(key).socketId === socket.id))?.userId
            });
        });

        socket.on('stop-screen-share', (data) => {
            const { roomId } = data;
            socket.to(roomId).emit('screen-share-stopped', {
                userId: activeUsers.get(Array.from(activeUsers.keys())
                    .find(key => activeUsers.get(key).socketId === socket.id))?.userId
            });
        });

        // --- DISCONNECTION --- //

        socket.on('disconnect', () => {
            try {
                // Find user by socket ID
                const userEntry = Array.from(activeUsers.entries())
                    .find(([key, value]) => value.socketId === socket.id);
                
                if (userEntry) {
                    const [userId, userData] = userEntry;
                    
                    // Remove from active users
                    activeUsers.delete(userId);
                    
                    // Notify others that user is offline
                    socket.broadcast.emit('user-offline', {
                        userId: userId,
                        name: userData.name,
                        role: userData.role
                    });
                    
                    // Leave video room if in one
                    if (socket.videoRoomId) {
                        socket.to(socket.videoRoomId).emit('user-left-video-room', {
                            userId: userId
                        });
                    }
                    
                    console.log(`User ${userData.name} (${userId}) disconnected`);
                }
                
                console.log('Client disconnected:', socket.id);
                
            } catch (error) {
                console.error('Error handling disconnect:', error);
            }
        });

        // Error handling
        socket.on('error', (error) => {
            console.error('Socket error:', error);
        });
    });

    // Helper function to get online users count
    const getOnlineUsersCount = () => activeUsers.size;

    // Helper function to check if user is online
    const isUserOnline = (userId) => activeUsers.has(userId);

    // Export helper functions for use in routes
    io.getActiveUsers = () => Array.from(activeUsers.values());
    io.isUserOnline = isUserOnline;
    io.getOnlineUsersCount = getOnlineUsersCount;

    console.log('Socket.io handler initialized');
};
