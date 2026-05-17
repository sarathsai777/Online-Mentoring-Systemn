/**
 * Unlock a user account by email (resets loginAttempts and lockUntil)
 * Usage: node scripts/unlockUser.js <email>
 * Example: node scripts/unlockUser.js das@gmail.com
 */
const mongoose = require('mongoose');
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const User = require('../models/User');

async function unlock(email) {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/mentor_connect');
    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user) {
        console.error('User not found:', email);
        process.exit(1);
    }
    user.loginAttempts = 0;
    user.lockUntil = undefined;
    await user.save();
    console.log('Unlocked:', user.email);
    process.exit(0);
}

const email = process.argv[2];
if (!email) {
    console.error('Usage: node scripts/unlockUser.js <email>');
    process.exit(1);
}
unlock(email).catch((err) => {
    console.error(err);
    process.exit(1);
});
