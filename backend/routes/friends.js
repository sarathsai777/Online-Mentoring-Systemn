const express = require('express');
const router = express.Router();

const User = require('../models/User');
const Student = require('../models/Student');
const FriendRequest = require('../models/FriendRequest');
const { auth, authorizeRole } = require('../middleware/authMiddleware');

// Helper: ensure current user is a student and return their Student profile
async function getCurrentStudent(req, res) {
    if ((req.user.role || '').toLowerCase() !== 'student') {
        res.status(403).json({ message: 'Access denied: Students only endpoint' });
        return null;
    }
    const student = await Student.findOne({ userId: req.user._id });
    if (!student) {
        res.status(404).json({ message: 'Student profile not found' });
        return null;
    }
    return student;
}

// @route   GET /api/friends/status/:studentId
// @desc    Get friend request status with another student (studentId = other user's User._id)
// @access  Student
router.get('/friends/status/:studentId', auth, authorizeRole('Student', 'student'), async (req, res) => {
    try {
        const otherUserId = req.params.studentId;
        const currentUserId = req.user._id;

        if (!otherUserId) {
            return res.status(400).json({ message: 'studentId is required' });
        }

        // Already friends?
        const currentUser = await User.findById(currentUserId);
        if (currentUser?.friends?.some(f => String(f) === String(otherUserId))) {
            return res.json({ status: 'accepted' });
        }

        // Check FriendRequest in either direction
        const request = await FriendRequest.findOne({
            $or: [
                { sender: currentUserId, receiver: otherUserId },
                { sender: otherUserId, receiver: currentUserId },
            ],
        });

        if (!request) {
            return res.json({ status: 'none' });
        }
        if (request.status === 'pending') {
            return res.json({ status: 'pending' });
        }
        if (request.status === 'accepted') {
            return res.json({ status: 'accepted' });
        }
        // rejected or other: treat as none (can send new request)
        return res.json({ status: 'none' });
    } catch (err) {
        console.error('Get friend status error:', err);
        res.status(500).json({ message: 'Server error' });
    }
});

// @route   GET /api/students/search
// @desc    Search other students by name or JNTU number (Admin-created students via Student model)
// @access  Student
router.get('/students/search', auth, authorizeRole('Student', 'student'), async (req, res) => {
    try {
        const { query = '', branch, semester } = req.query;
        const q = String(query || '').trim().toLowerCase();

        // Base filter: active students, exclude logged-in user by User ID
        const filter = {
            isActive: true,
            userId: { $ne: req.user._id },
        };

        // Branch / semester filters; treat "All"/empty as no filter
        if (branch && branch !== 'All' && branch !== 'All Branches') {
            filter.branch = branch;
        }
        if (semester && semester !== 'All' && semester !== 'All Semesters') {
            const semNum = parseInt(semester);
            if (!Number.isNaN(semNum)) {
                filter.semester = semNum;
            }
        }

        const students = await Student.find(filter)
            .populate('userId', 'name email role')
            .limit(100)
            .lean();

        const results = students
            // Only users whose linked User has role=student
            .filter(s => s.userId && s.userId.role === 'student')
            // Apply text/JNTU filter if query provided
            .filter(s => {
                if (!q) return true;
                const name = (s.userId.name || '').toLowerCase();
                const jntu = (s.jntuNo || '').toLowerCase();
                return name.includes(q) || jntu.includes(q);
            })
            .map(s => ({
                userId: s.userId._id,
                studentId: s._id,
                name: s.userId.name,
                email: s.userId.email,
                jntuNo: s.jntuNo,
                branch: s.branch,
                semester: s.semester,
            }));

        res.json({ students: results });
    } catch (err) {
        console.error('Student search error:', err);
        res.status(500).json({ message: 'Server error while searching students' });
    }
});

// @route   POST /api/friends/request
// @desc    Send connection request to another student
// @access  Student
router.post('/friends/request', auth, authorizeRole('Student', 'student'), async (req, res) => {
    try {
        const { receiverId } = req.body;
        const senderId = req.user._id;

        if (!receiverId) {
            return res.status(400).json({ message: 'receiverId is required' });
        }
        if (receiverId === String(senderId)) {
            return res.status(400).json({ message: 'You cannot send a request to yourself' });
        }

        const receiverUser = await User.findById(receiverId);
        if (!receiverUser || receiverUser.role !== 'student') {
            return res.status(404).json({ message: 'Receiver student not found' });
        }

        // Already friends?
        const senderUser = await User.findById(senderId);
        if (senderUser.friends?.some(f => String(f) === String(receiverId))) {
            return res.status(400).json({ message: 'You are already friends' });
        }

        // Check existing request in either direction
        let existing = await FriendRequest.findOne({
            $or: [
                { sender: senderId, receiver: receiverId },
                { sender: receiverId, receiver: senderId },
            ],
        });

        if (existing && existing.status === 'pending') {
            return res.status(400).json({
                success: false,
                message: 'Connection request is already pending',
                status: 'pending',
            });
        }

        if (existing && existing.status === 'accepted') {
            return res.status(400).json({ message: 'You are already friends' });
        }

        if (existing && existing.status === 'rejected') {
            existing.sender = senderId;
            existing.receiver = receiverId;
            existing.status = 'pending';
            await existing.save();
            return res.status(201).json({ message: 'Connection request sent', request: existing });
        }

        const request = new FriendRequest({
            sender: senderId,
            receiver: receiverId,
        });
        await request.save();

        // Emit real-time notification to receiver
        const io = req.app.get('io');
        if (io) {
            io.to(`user:${receiverId}`).emit('friendRequest', {
                requestId: request._id,
                senderId,
                senderName: senderUser?.name || 'A student',
            });
        }

        res.status(201).json({ message: 'Connection request sent', request });
    } catch (err) {
        console.error('Send friend request error:', err);
        // Handle duplicate index error gracefully
        if (err.code === 11000) {
            return res.status(400).json({
                success: false,
                message: 'Connection request is already pending',
                status: 'pending',
            });
        }
        res.status(500).json({ message: 'Server error while sending request' });
    }
});

// @route   GET /api/friends/requests
// @desc    Get pending friend requests for logged-in student
// @access  Student
router.get('/friends/requests', auth, authorizeRole('Student', 'student'), async (req, res) => {
    try {
        const requests = await FriendRequest.find({
            receiver: req.user._id,
            status: 'pending',
        })
            .populate('sender', 'name email')
            .sort({ createdAt: -1 })
            .lean();

        const senderIds = requests.map(r => r.sender?._id).filter(Boolean);
        const students = await Student.find({ userId: { $in: senderIds } })
            .select('userId jntuNo branch semester')
            .lean();

        const studentMap = new Map(students.map(s => [String(s.userId), s]));

        const result = requests.map(r => {
            const s = studentMap.get(String(r.sender?._id)) || {};
            return {
                id: r._id,
                createdAt: r.createdAt,
                sender: {
                    id: r.sender?._id,
                    name: r.sender?.name,
                    email: r.sender?.email,
                    jntuNo: s.jntuNo || 'N/A',
                    branch: s.branch || 'N/A',
                    semester: s.semester || null,
                },
            };
        });

        res.json({ requests: result });
    } catch (err) {
        console.error('Get friend requests error:', err);
        res.status(500).json({ message: 'Server error while fetching requests' });
    }
});

// @route   POST /api/friends/accept
// @desc    Accept a friend request
// @access  Student
router.post('/friends/accept', auth, authorizeRole('Student', 'student'), async (req, res) => {
    try {
        const { requestId } = req.body;
        if (!requestId) {
            return res.status(400).json({ message: 'requestId is required' });
        }

        const request = await FriendRequest.findById(requestId);
        if (!request || request.status !== 'pending') {
            return res.status(404).json({ message: 'Friend request not found' });
        }

        if (String(request.receiver) !== String(req.user._id)) {
            return res.status(403).json({ message: 'You are not authorized to accept this request' });
        }

        const senderId = request.sender;
        const receiverId = request.receiver;

        await User.findByIdAndUpdate(senderId, {
            $addToSet: { friends: receiverId },
        });
        await User.findByIdAndUpdate(receiverId, {
            $addToSet: { friends: senderId },
        });

        await FriendRequest.findByIdAndDelete(requestId);

        res.json({ message: 'Friend request accepted' });
    } catch (err) {
        console.error('Accept friend request error:', err);
        res.status(500).json({ message: 'Server error while accepting request' });
    }
});

// @route   POST /api/friends/reject
// @desc    Reject a friend request
// @access  Student
router.post('/friends/reject', auth, authorizeRole('Student', 'student'), async (req, res) => {
    try {
        const { requestId } = req.body;
        if (!requestId) {
            return res.status(400).json({ message: 'requestId is required' });
        }

        const request = await FriendRequest.findById(requestId);
        if (!request || request.status !== 'pending') {
            return res.status(404).json({ message: 'Friend request not found' });
        }

        if (String(request.receiver) !== String(req.user._id)) {
            return res.status(403).json({ message: 'You are not authorized to reject this request' });
        }

        request.status = 'rejected';
        await request.save();

        res.json({ message: 'Friend request rejected' });
    } catch (err) {
        console.error('Reject friend request error:', err);
        res.status(500).json({ message: 'Server error while rejecting request' });
    }
});

// @route   GET /api/friends
// @desc    Get current user's friends list
// @access  Student
router.get('/friends', auth, authorizeRole('Student', 'student'), async (req, res) => {
    try {
        const user = await User.findById(req.user._id)
            .populate('friends', 'name email role')
            .lean();

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        const studentFriends = user.friends.filter(f => f.role === 'student');
        const friendUserIds = studentFriends.map(f => f._id);

        const students = await Student.find({ userId: { $in: friendUserIds } })
            .select('userId jntuNo branch semester')
            .lean();

        const studentMap = new Map(students.map(s => [String(s.userId), s]));

        const friends = studentFriends.map(u => {
            const s = studentMap.get(String(u._id)) || {};
            return {
                id: u._id,
                name: u.name,
                email: u.email,
                jntuNo: s.jntuNo || 'N/A',
                branch: s.branch || 'N/A',
                semester: s.semester || null,
            };
        });

        res.json({ friends });
    } catch (err) {
        console.error('Get friends error:', err);
        res.status(500).json({ message: 'Server error while fetching friends' });
    }
});

module.exports = router;

