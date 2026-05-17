const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const Resource = require('../models/Resource');
const User = require('../models/User');
const Student = require('../models/Student');
const Mentor = require('../models/Mentor');
const Group = require('../models/Group');
const { auth, authorizeRole } = require('../middleware/authMiddleware');

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadDir = path.join(__dirname, '../uploads/resources');
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const fileFilter = (req, file, cb) => {
    // Allowed file types
    const allowedTypes = /jpeg|jpg|png|gif|pdf|doc|docx|ppt|pptx|xls|xlsx|txt|zip|rar|mp4|mp3/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (mimetype && extname) {
        return cb(null, true);
    } else {
        cb(new Error('Invalid file type. Only images, documents, videos, and archives are allowed.'));
    }
};

const upload = multer({
    storage: storage,
    limits: {
        fileSize: 50 * 1024 * 1024 // 50MB limit
    },
    fileFilter: fileFilter
});

// @route   POST /resources
// @desc    Upload a new resource
// @access  Private (Admin, Mentor)
router.post('/', auth, upload.single('file'), async (req, res) => {
    try {
        // Check permissions
        if (req.user.role === 'student') {
            return res.status(403).json({ message: 'Students cannot upload resources' });
        }

        const { title, description, category, subject, semester, department, visibility, groupId, tags } = req.body;

        if (!title || !req.file) {
            return res.status(400).json({ message: 'Title and file are required' });
        }

        // Validate visibility
        const validVisibilities = ['public', 'private', 'group', 'department'];
        if (visibility && !validVisibilities.includes(visibility)) {
            return res.status(400).json({ message: 'Invalid visibility option' });
        }

        // Validate category
        const validCategories = ['notes', 'assignments', 'papers', 'videos', 'other'];
        if (category && !validCategories.includes(category)) {
            return res.status(400).json({ message: 'Invalid category' });
        }

        // Check group access if group visibility
        if (visibility === 'group' && !groupId) {
            return res.status(400).json({ message: 'Group ID is required for group visibility' });
        }

        if (visibility === 'group') {
            const group = await Group.findById(groupId);
            if (!group) {
                return res.status(404).json({ message: 'Group not found' });
            }

            // Check if user is member of the group
            // This would require checking GroupMember collection
        }

        const newResource = new Resource({
            uploadedBy: req.user._id,
            title: title.trim(),
            fileUrl: `/uploads/resources/${req.file.filename}`,
            fileName: req.file.originalname,
            fileSize: req.file.size,
            fileType: req.file.mimetype,
            description: description?.trim(),
            category: category || 'other',
            subject: subject?.trim(),
            semester: semester ? parseInt(semester) : undefined,
            department: department || (req.user.role === 'mentor' ? 
                (await Mentor.findOne({ userId: req.user._id }))?.department : undefined),
            visibility: visibility || 'public',
            groupId: groupId || undefined,
            tags: tags ? (Array.isArray(tags) ? tags : tags.split(',').map(t => t.trim())) : [],
            isApproved: req.user.role === 'admin' || req.user.role === 'mentor' // Auto-approve admin and mentor uploads
        });

        await newResource.save();

        // Populate and return
        const populatedResource = await Resource.findById(newResource._id)
            .populate('uploadedBy', 'name email role')
            .populate('approvedBy', 'name email');

        res.status(201).json(populatedResource);

    } catch (err) {
        console.error('Resource upload error:', err);
        
        // Clean up uploaded file if there was an error
        if (req.file) {
            const filePath = path.join(__dirname, '../uploads/resources', req.file.filename);
            if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
            }
        }

        res.status(500).json({ error: err.message });
    }
});

// @route   GET /resources
// @desc    Get available resources based on visibility and filters
// @access  Private
router.get('/', auth, async (req, res) => {
    try {
        const { 
            category, 
            subject, 
            semester, 
            department, 
            visibility, 
            search, 
            page = 1, 
            limit = 20,
            sortBy = 'createdAt',
            sortOrder = 'desc'
        } = req.query;

        let query = { isApproved: true };

        // Build visibility filter based on user role
        if (req.user.role === 'admin') {
            // Admins can see all approved resources
        } else if (req.user.role === 'mentor') {
            // Mentors can see public, department, and their own private resources
            const mentor = await Mentor.findOne({ userId: req.user._id });
            query.$or = [
                { visibility: 'public' },
                { visibility: 'department', department: mentor?.department },
                { visibility: 'private', uploadedBy: req.user._id }
            ];
        } else {
            // Students can see public resources and department resources
            const student = await Student.findOne({ userId: req.user._id });
            query.$or = [
                { visibility: 'public' },
                { visibility: 'department', department: student?.branch }
            ];
        }

        // Apply filters
        if (category) query.category = category;
        if (subject) query.subject = { $regex: subject, $options: 'i' };
        if (semester) query.semester = parseInt(semester);
        if (department) query.department = department;
        if (visibility) query.visibility = visibility;

        // Search functionality
        if (search) {
            query.$and = query.$and || [];
            query.$and.push({
                $or: [
                    { title: { $regex: search, $options: 'i' } },
                    { description: { $regex: search, $options: 'i' } },
                    { tags: { $in: [new RegExp(search, 'i')] } }
                ]
            });
        }

        // Sort options
        const sortOptions = {};
        sortOptions[sortBy] = sortOrder === 'desc' ? -1 : 1;

        const skip = (page - 1) * limit;

        const resources = await Resource.find(query)
            .populate('uploadedBy', 'name email role profilePicture')
            .sort(sortOptions)
            .skip(skip)
            .limit(parseInt(limit));

        const total = await Resource.countDocuments(query);

        res.json({
            resources,
            pagination: {
                current: parseInt(page),
                pages: Math.ceil(total / limit),
                total,
                limit: parseInt(limit)
            }
        });

    } catch (err) {
        console.error('Get resources error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   GET /resources/pending
// @desc    Get pending resources (admin only)
// @access  Admin
router.get('/pending', auth, authorizeRole('admin'), async (req, res) => {
    try {
        const { page = 1, limit = 20 } = req.query;
        const skip = (page - 1) * limit;

        const resources = await Resource.find({ isApproved: false })
            .populate('uploadedBy', 'name email role profilePicture')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(parseInt(limit));

        const total = await Resource.countDocuments({ isApproved: false });

        res.json({
            resources,
            pagination: {
                current: parseInt(page),
                pages: Math.ceil(total / limit),
                total,
                limit: parseInt(limit)
            }
        });

    } catch (err) {
        console.error('Get pending resources error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   GET /resources/stats
// @desc    Get resource statistics
// @access  Private
router.get('/stats', auth, async (req, res) => {
    try {
        let matchQuery = {};
        if (req.user.role !== 'admin') {
            matchQuery.isApproved = true;
        }

        const stats = await Resource.aggregate([
            { $match: matchQuery },
            {
                $group: {
                    _id: null,
                    total: { $sum: 1 },
                    totalDownloads: { $sum: '$downloadCount' },
                    totalSize: { $sum: '$fileSize' }
                }
            }
        ]);

        const categoryStats = await Resource.aggregate([
            { $match: matchQuery },
            { $group: { _id: '$category', count: { $sum: 1 }, totalDownloads: { $sum: '$downloadCount' } } },
            { $sort: { count: -1 } }
        ]);

        res.json({
            overview: stats[0] || { total: 0, totalDownloads: 0, totalSize: 0 },
            categoryStats
        });

    } catch (err) {
        console.error('Get resource stats error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   GET /resources/user/:userId
// @desc    Get resources uploaded by a specific user
// @access  Private
router.get('/user/:userId', auth, async (req, res) => {
    try {
        const userId = req.params.userId;
        const { page = 1, limit = 20 } = req.query;

        // Check permissions
        if (req.user.role === 'student' && req.user._id.toString() !== userId) {
            return res.status(403).json({ message: 'Access denied' });
        }

        let query = { uploadedBy: userId };

        // Non-admin users can only see approved resources
        if (req.user.role !== 'admin') {
            query.isApproved = true;
        }

        const skip = (page - 1) * limit;

        const resources = await Resource.find(query)
            .populate('uploadedBy', 'name email role')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(parseInt(limit));

        const total = await Resource.countDocuments(query);

        res.json({
            resources,
            pagination: {
                current: parseInt(page),
                pages: Math.ceil(total / limit),
                total,
                limit: parseInt(limit)
            }
        });

    } catch (err) {
        console.error('Get user resources error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   GET /resources/:id/download
// @desc    Protected file download (streams file; requires auth)
// @access  Private (mentor/student/admin with visibility access)
router.get('/:id/download', auth, async (req, res) => {
    try {
        const resource = await Resource.findById(req.params.id)
            .populate('uploadedBy', 'name email role');

        if (!resource) {
            return res.status(404).json({ message: 'Resource not found' });
        }

        if (!resource.isApproved && req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Resource not approved' });
        }

        if (resource.visibility === 'private' && resource.uploadedBy._id.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Access denied' });
        }

        if (resource.visibility === 'department') {
            let userDepartment;
            if (req.user.role === 'mentor') {
                const mentor = await Mentor.findOne({ userId: req.user._id });
                userDepartment = mentor?.department;
            } else if (req.user.role === 'student') {
                const student = await Student.findOne({ userId: req.user._id });
                userDepartment = student?.branch;
            }
            if (userDepartment !== resource.department) {
                return res.status(403).json({ message: 'Access denied' });
            }
        }

        const filePath = path.join(__dirname, '..', resource.fileUrl);
        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ message: 'File not found on server' });
        }

        await Resource.findByIdAndUpdate(req.params.id, { $inc: { downloadCount: 1 } });

        res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(resource.fileName)}"`);
        res.setHeader('Content-Type', resource.fileType || 'application/octet-stream');
        res.sendFile(path.resolve(filePath));
    } catch (err) {
        console.error('Download resource error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   GET /resources/:id
// @desc    Get a specific resource by ID (metadata only)
// @access  Private
router.get('/:id', auth, async (req, res) => {
    try {
        const resource = await Resource.findById(req.params.id)
            .populate('uploadedBy', 'name email role profilePicture')
            .populate('approvedBy', 'name email');

        if (!resource) {
            return res.status(404).json({ message: 'Resource not found' });
        }

        if (!resource.isApproved && req.user.role !== 'admin') {
            return res.status(403).json({ message: 'Resource not approved' });
        }

        if (resource.visibility === 'private' && resource.uploadedBy._id.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Access denied' });
        }

        if (resource.visibility === 'department') {
            let userDepartment;
            if (req.user.role === 'mentor') {
                const mentor = await Mentor.findOne({ userId: req.user._id });
                userDepartment = mentor?.department;
            } else if (req.user.role === 'student') {
                const student = await Student.findOne({ userId: req.user._id });
                userDepartment = student?.branch;
            }

            if (userDepartment !== resource.department) {
                return res.status(403).json({ message: 'Access denied' });
            }
        }

        res.json(resource);

    } catch (err) {
        console.error('Get resource error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   PUT /resources/:id
// @desc    Update a resource
// @access  Private (owner or admin)
router.put('/:id', auth, async (req, res) => {
    try {
        const resource = await Resource.findById(req.params.id);

        if (!resource) {
            return res.status(404).json({ message: 'Resource not found' });
        }

        // Check permissions
        if (req.user.role !== 'admin' && resource.uploadedBy.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Access denied' });
        }

        const { title, description, category, subject, semester, department, visibility, tags } = req.body;

        // Update fields
        if (title) resource.title = title.trim();
        if (description !== undefined) resource.description = description.trim();
        if (category) resource.category = category;
        if (subject) resource.subject = subject.trim();
        if (semester) resource.semester = parseInt(semester);
        if (department) resource.department = department;
        if (visibility) resource.visibility = visibility;
        if (tags) resource.tags = Array.isArray(tags) ? tags : tags.split(',').map(t => t.trim());

        await resource.save();

        const updatedResource = await Resource.findById(resource._id)
            .populate('uploadedBy', 'name email role')
            .populate('approvedBy', 'name email');

        res.json(updatedResource);

    } catch (err) {
        console.error('Update resource error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   DELETE /resources/:id
// @desc    Delete a resource
// @access  Private (owner or admin)
router.delete('/:id', auth, async (req, res) => {
    try {
        const resource = await Resource.findById(req.params.id);

        if (!resource) {
            return res.status(404).json({ message: 'Resource not found' });
        }

        // Check permissions
        if (req.user.role !== 'admin' && resource.uploadedBy.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Access denied' });
        }

        // Delete file from filesystem
        const filePath = path.join(__dirname, '..', resource.fileUrl);
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }

        await Resource.findByIdAndDelete(req.params.id);

        res.json({ message: 'Resource deleted successfully' });

    } catch (err) {
        console.error('Delete resource error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   POST /resources/:id/approve
// @desc    Approve a resource (admin only)
// @access  Admin
router.post('/:id/approve', auth, authorizeRole('admin'), async (req, res) => {
    try {
        const resource = await Resource.findById(req.params.id);

        if (!resource) {
            return res.status(404).json({ message: 'Resource not found' });
        }

        resource.isApproved = true;
        resource.approvedBy = req.user._id;
        await resource.save();

        const updatedResource = await Resource.findById(resource._id)
            .populate('uploadedBy', 'name email role')
            .populate('approvedBy', 'name email');

        res.json(updatedResource);

    } catch (err) {
        console.error('Approve resource error:', err);
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
