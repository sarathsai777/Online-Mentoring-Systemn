const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const User = require('../models/User');
const Student = require('../models/Student');
const Mentor = require('../models/Mentor');
const { auth, authorizeRole } = require('../middleware/authMiddleware');

// @route   POST /auth/register
router.post('/register', async (req, res) => {
    try {
        const { name, email, password, role, ...additionalData } = req.body;

        // Validate required fields
        if (!name || !email || !password || !role) {
            return res.status(400).json({ message: 'All required fields must be provided' });
        }

        // Validate role
        if (!['admin', 'mentor', 'student'].includes(role)) {
            return res.status(400).json({ message: 'Invalid role specified' });
        }

        // Check if user exists
        const existingUser = await User.findOne({ email });
        if (existingUser) return res.status(400).json({ message: 'User already exists' });

        // Hash password
        const salt = await bcrypt.genSalt(12);
        const passwordHash = await bcrypt.hash(password, salt);

        // Create Base User
        const newUser = new User({ 
            name, 
            email, 
            passwordHash, 
            role,
            isEmailVerified: role === 'admin' // Auto-verify admin emails
        });
        const savedUser = await newUser.save();

        // Create Role-Specific Profile
        if (role === 'student') {
            const { jntuNo, branch, semester, section } = additionalData;
            
            if (!jntuNo || !branch || !semester || !section) {
                await User.findByIdAndDelete(savedUser._id);
                return res.status(400).json({ message: 'Student-specific fields are required' });
            }

            const newStudent = new Student({ 
                userId: savedUser._id, 
                jntuNo: jntuNo.toUpperCase(), 
                branch, 
                semester: parseInt(semester), 
                section: section.toUpperCase() 
            });
            await newStudent.save();
        } else if (role === 'mentor') {
            const { department, designation, experience } = additionalData;
            
            if (!department) {
                await User.findByIdAndDelete(savedUser._id);
                return res.status(400).json({ message: 'Department is required for mentors' });
            }

            const newMentor = new Mentor({ 
                userId: savedUser._id, 
                department,
                designation: designation || 'Assistant Professor',
                experience: experience || 0
            });
            await newMentor.save();
        }

        res.status(201).json({ 
            message: 'User registered successfully', 
            userId: savedUser._id, 
            role: savedUser.role,
            email: savedUser.email
        });
    } catch (err) {
        console.error('Registration error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   POST /auth/login
router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ message: 'Email and password are required' });
        }

        // Find User
        const user = await User.findOne({ email });
        if (!user) return res.status(400).json({ message: 'Invalid credentials' });

        // Auto-unlock: if lock has expired, clear it before checking
        if (user.lockUntil && user.lockUntil <= new Date()) {
            user.lockUntil = undefined;
            user.loginAttempts = 0;
            await user.save();
        }

        // Check if account is still locked (lockUntil in future)
        if (user.isLocked) {
            const retryAfter = Math.ceil((user.lockUntil - Date.now()) / 1000);
            return res.status(423).json({
                message: 'Account is temporarily locked due to multiple failed attempts',
                retryAfterSeconds: retryAfter
            });
        }

        // Check if user is active
        if (!user.isActive) {
            return res.status(403).json({ message: 'Account is deactivated' });
        }

        // Compare Password
        const isMatch = await bcrypt.compare(password, user.passwordHash);
        if (!isMatch) {
            // Increment login attempts
            user.loginAttempts += 1;
            if (user.loginAttempts >= 5) {
                user.lockUntil = Date.now() + 2 * 60 * 60 * 1000; // Lock for 2 hours
            }
            await user.save();
            return res.status(400).json({ message: 'Invalid credentials' });
        }

        // Reset login attempts on successful login
        user.loginAttempts = 0;
        user.lockUntil = undefined;
        user.lastLogin = new Date();
        await user.save();

        // Sign JWT
        const token = jwt.sign(
            { id: user._id, role: user.role },
            process.env.JWT_SECRET || 'fallback_secret',
            { expiresIn: '24h' }
        );

        res.json({
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                profilePicture: user.profilePicture,
                lastLogin: user.lastLogin
            }
        });

    } catch (err) {
        console.error('Login error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   GET /auth/me
router.get('/me', auth, async (req, res) => {
    try {
        const user = await User.findById(req.user._id).select('-passwordHash');
        if (!user) return res.status(404).json({ message: 'User not found' });

        let profileData = null;
        if (user.role === 'student') {
            profileData = await Student.findOne({ userId: user._id }).populate('mentorId', 'department');
        } else if (user.role === 'mentor') {
            profileData = await Mentor.findOne({ userId: user._id });
        }

        res.json({ user, profile: profileData });
    } catch (err) {
        console.error('Get user error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   PUT /auth/profile
router.put('/profile', auth, async (req, res) => {
    try {
        const { name, phone, address, dateOfBirth, gender, emergencyContact, preferences } = req.body;
        
        const user = await User.findById(req.user._id);
        if (!user) return res.status(404).json({ message: 'User not found' });

        // Update user fields
        if (name) user.name = name;
        if (phone) user.phone = phone;
        if (address) user.address = address;
        if (dateOfBirth) user.dateOfBirth = dateOfBirth;
        if (gender) user.gender = gender;
        if (emergencyContact) user.emergencyContact = emergencyContact;
        if (preferences) user.preferences = { ...user.preferences, ...preferences };

        await user.save();

        res.json({ 
            message: 'Profile updated successfully',
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                phone: user.phone,
                address: user.address,
                dateOfBirth: user.dateOfBirth,
                gender: user.gender,
                emergencyContact: user.emergencyContact,
                preferences: user.preferences
            }
        });
    } catch (err) {
        console.error('Profile update error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   POST /auth/change-password
router.post('/change-password', auth, async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;

        if (!currentPassword || !newPassword) {
            return res.status(400).json({ message: 'Current and new passwords are required' });
        }

        const user = await User.findById(req.user._id);
        if (!user) return res.status(404).json({ message: 'User not found' });

        // Verify current password
        const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
        if (!isMatch) {
            return res.status(400).json({ message: 'Current password is incorrect' });
        }

        // Hash new password
        const salt = await bcrypt.genSalt(12);
        user.passwordHash = await bcrypt.hash(newPassword, salt);
        await user.save();

        res.json({ message: 'Password changed successfully' });
    } catch (err) {
        console.error('Change password error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   POST /auth/forgot-password
router.post('/forgot-password', async (req, res) => {
    try {
        const { email } = req.body;

        if (!email) {
            return res.status(400).json({ message: 'Email is required' });
        }

        const user = await User.findOne({ email });
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        // Generate reset token
        const resetToken = crypto.randomBytes(32).toString('hex');
        user.passwordResetToken = resetToken;
        user.passwordResetExpires = Date.now() + 3600000; // 1 hour
        await user.save();

        // In production, send email with reset token
        console.log(`Password reset token for ${email}: ${resetToken}`);

        res.json({ 
            message: 'Password reset token generated',
            // In production, don't return the token
            resetToken: process.env.NODE_ENV !== 'production' ? resetToken : undefined
        });
    } catch (err) {
        console.error('Forgot password error:', err);
        res.status(500).json({ error: err.message });
    }
});

// @route   POST /auth/reset-password
router.post('/reset-password', async (req, res) => {
    try {
        const { token, newPassword } = req.body;

        if (!token || !newPassword) {
            return res.status(400).json({ message: 'Token and new password are required' });
        }

        const user = await User.findOne({
            passwordResetToken: token,
            passwordResetExpires: { $gt: Date.now() }
        });

        if (!user) {
            return res.status(400).json({ message: 'Invalid or expired reset token' });
        }

        // Hash new password
        const salt = await bcrypt.genSalt(12);
        user.passwordHash = await bcrypt.hash(newPassword, salt);
        user.passwordResetToken = undefined;
        user.passwordResetExpires = undefined;
        user.loginAttempts = 0;
        user.lockUntil = undefined;
        await user.save();

        res.json({ message: 'Password reset successfully' });
    } catch (err) {
        console.error('Reset password error:', err);
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
