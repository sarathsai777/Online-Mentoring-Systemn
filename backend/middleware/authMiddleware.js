const jwt = require('jsonwebtoken');
const User = require('../models/User');

const auth = async (req, res, next) => {
    try {
        const token = req.header('Authorization')?.replace('Bearer ', '');

        if (!token) {
            return res.status(401).json({ message: 'No authentication token, access denied' });
        }

        const verified = jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret');
        
        // Get full user details
        const user = await User.findById(verified.id).select('-passwordHash');
        if (!user || !user.isActive) {
            return res.status(401).json({ message: 'User not found or inactive' });
        }

        // Log authentication details for debugging
        console.log('Auth successful:', {
            userId: user._id,
            userRole: user.role,
            userEmail: user.email,
            tokenPayload: verified
        });

        req.user = user;
        next();
    } catch (err) {
        console.error('Auth middleware error:', err);
        if (err.name === 'JsonWebTokenError') {
            return res.status(401).json({ message: 'Invalid token format' });
        }
        if (err.name === 'TokenExpiredError') {
            return res.status(401).json({ message: 'Token expired, please login again' });
        }
        res.status(401).json({ message: 'Token verification failed, authorization denied' });
    }
};

const authorizeRole = (...allowedRoles) => {
    return (req, res, next) => {
        console.log('Role authorization check:', {
            userRole: req.user?.role,
            allowedRoles,
            userId: req.user?._id
        });
        
        if (!req.user) {
            console.log('Role authorization failed: No user in request');
            return res.status(403).json({ 
                message: 'Access Denied: No user authenticated.',
                required: allowedRoles,
                current: null
            });
        }
        
        // Convert both to lowercase for case-insensitive comparison
        const userRole = req.user.role.toLowerCase();
        const normalizedAllowedRoles = allowedRoles.map(role => role.toLowerCase());
        
        console.log('Normalized role comparison:', {
            userRole,
            normalizedAllowedRoles,
            isAllowed: normalizedAllowedRoles.includes(userRole)
        });
        
        if (!normalizedAllowedRoles.includes(userRole)) {
            console.log('Role authorization failed:', {
                userRole: req.user.role,
                allowedRoles,
                reason: 'Role not in allowed list'
            });
            return res.status(403).json({ 
                message: 'Access Denied: You do not have the required role.',
                required: allowedRoles,
                current: req.user.role,
                hint: `Expected one of: ${allowedRoles.join(', ')}, got: ${req.user.role}`
            });
        }
        
        console.log('Role authorization successful');
        next();
    };
};

const authorizeOwnership = (resourceField = 'userId') => {
    return (req, res, next) => {
        // Admin can access everything
        if (req.user.role === 'admin') {
            return next();
        }

        // Check if user owns the resource
        const resourceUserId = req.params[resourceField] || req.body[resourceField];
        if (resourceUserId && resourceUserId.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Access Denied: You can only access your own resources' });
        }

        next();
    };
};

const optionalAuth = async (req, res, next) => {
    try {
        const token = req.header('Authorization')?.replace('Bearer ', '');

        if (token) {
            const verified = jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret');
            const user = await User.findById(verified.id).select('-passwordHash');
            if (user && user.isActive) {
                req.user = user;
            }
        }
        next();
    } catch (err) {
        // Continue without authentication for optional routes
        next();
    }
};

module.exports = { auth, authorizeRole, authorizeOwnership, optionalAuth };
