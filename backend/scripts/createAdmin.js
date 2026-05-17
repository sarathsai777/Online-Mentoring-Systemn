const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const User = require('../models/User');
require('dotenv').config();

const createInitialAdmin = async () => {
    try {
        // Connect to MongoDB
        await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/mentor_connect');
        console.log('Connected to MongoDB');

        // Check if admin already exists
        const existingAdmin = await User.findOne({ email: 'admin@example.com' });
        if (existingAdmin) {
            console.log('Admin account already exists');
            return;
        }

        // Create admin account
        const hashedPassword = await bcrypt.hash('Admin@123', 10);
        
        const admin = new User({
            name: 'System Administrator',
            email: 'admin@example.com',
            passwordHash: hashedPassword,
            role: 'admin',
            isActive: true,
            isEmailVerified: true
        });

        await admin.save();
        console.log('Initial admin account created successfully');
        console.log('Email: admin@example.com');
        console.log('Password: Admin@123');

    } catch (error) {
        console.error('Error creating admin account:', error);
    } finally {
        await mongoose.disconnect();
    }
};

createInitialAdmin();
