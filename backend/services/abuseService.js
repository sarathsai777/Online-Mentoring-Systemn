/**
 * abuseService.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Handles toxic message detection and real-time abuse alert notifications.
 *
 * Flow:
 *  1. detectAbuse(text)         → calls Flask /detect (timeout: 3s) → keyword fallback
 *  2. handleToxicMessage(...)   → updates DB, emits abuseAlert via Socket.IO, saves AbuseLog
 */

const axios = require('axios');
const fs = require('fs');
const path = require('path');

const FriendMessage = require('../models/FriendMessage');
const AbuseLog = require('../models/AbuseLog');
const Student = require('../models/Student');
const Mentor = require('../models/Mentor');
const User = require('../models/User');
const Allocation = require('../models/Allocation');
const Notification = require('../models/Notification');

// ─── Config ──────────────────────────────────────────────────────────────────
const ABUSE_ML_URL = process.env.ABUSE_ML_URL || 'http://localhost:5001/detect';
const ABUSE_TIMEOUT_MS = parseInt(process.env.ABUSE_TIMEOUT_MS || '3000', 10);
const ABUSE_SCORE_THRESHOLD = 0.4;

// ─── Keyword fallback ─────────────────────────────────────────────────────────
let BAD_WORDS = [];
try {
    const filePath = path.join(__dirname, '..', '..', 'ml-service', 'bad_words.txt');
    BAD_WORDS = fs
        .readFileSync(filePath, 'utf-8')
        .split('\n')
        .map((w) => w.trim().toLowerCase())
        .filter((w) => w.length > 0 && !w.startsWith('#'));
    console.log(`[abuseService] Loaded ${BAD_WORDS.length} bad words from bad_words.txt`);
} catch (err) {
    console.warn('[abuseService] Could not load bad_words.txt — keyword fallback disabled:', err.message);
}
const REQUIRED_FALLBACK_WORDS = ['stupid', 'idiot', 'dumb', 'fool', 'useless'];
for (const word of REQUIRED_FALLBACK_WORDS) {
    if (!BAD_WORDS.includes(word)) {
        BAD_WORDS.push(word);
    }
}

/**
 * keywordDetect(text)
 * Returns { isToxic, badWord } using whole-word regex matching.
 */
function keywordDetect(text) {
    const normalized = text.toLowerCase();
    for (const word of BAD_WORDS) {
        const pattern = new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
        if (pattern.test(normalized)) {
            return { isToxic: true, badWord: word, score: 1.0, method: 'keyword' };
        }
    }
    return { isToxic: false, badWord: null, score: 0.0, method: 'keyword' };
}

// ─── Core detection function ──────────────────────────────────────────────────
/**
 * detectAbuse(text) → { isToxic, badWord, score, method }
 *
 * Tries Flask ML service first. Falls back to keyword scan on timeout / error.
 */
async function detectAbuse(text) {
    if (!text || typeof text !== 'string') {
        return { isToxic: false, badWord: null, score: 0.0, method: 'keyword' };
    }

    try {
        const response = await axios.post(
            ABUSE_ML_URL,
            { text },
            { timeout: ABUSE_TIMEOUT_MS, headers: { 'Content-Type': 'application/json' } }
        );

        const { toxic, confidence, bad_word, method } = response.data;
        const score = typeof confidence === 'number' ? confidence : 0.0;
        const keywordResult = keywordDetect(text);
        const scoreTriggered = score > ABUSE_SCORE_THRESHOLD;
        const keywordTriggered = keywordResult.isToxic;
        const isToxic = scoreTriggered || keywordTriggered;
        const resolvedBadWord = bad_word || keywordResult.badWord || null;

        console.log(`[abuseService] ML result: toxic=${toxic} confidence=${confidence} bad_word=${bad_word} method=${method}`);
        console.log(`[abuseService] Final detection: score=${score} threshold=${ABUSE_SCORE_THRESHOLD} scoreTriggered=${scoreTriggered} keywordTriggered=${keywordTriggered} toxic=${isToxic} badWord=${resolvedBadWord}`);

        return {
            isToxic,
            badWord: resolvedBadWord,
            score,
            method: method || (keywordTriggered ? 'keyword' : 'model'),
        };
    } catch (err) {
        const reason = err.code === 'ECONNREFUSED'
            ? 'ML service not running'
            : err.code === 'ECONNABORTED'
            ? 'ML service timeout'
            : err.message;

        console.warn(`[abuseService] ML service unavailable (${reason}). Using keyword fallback.`);
        const fallback = keywordDetect(text);
        console.log(`[abuseService] Fallback detection result: toxic=${fallback.isToxic} badWord=${fallback.badWord}`);
        return fallback;
    }
}

// ─── Toxic message handler ────────────────────────────────────────────────────
/**
 * handleToxicMessage(io, messageDoc, senderUser, detectionResult)
 *
 * Called when a message is detected as toxic. Responsible for:
 *  1. Updating the FriendMessage document (flagged=true, badWord, abuseScore)
 *  2. Looking up sender's student profile for JNTU No, semester, mentorId
 *  3. Emitting real-time `abuseAlert` socket event to admin(s) and assigned mentor
 *  4. Saving AbuseLog for audit trail
 */
async function handleToxicMessage(io, messageDoc, senderUser, detectionResult) {
    const { badWord, score, method } = detectionResult;

    try {
        // 1. Flag the message in DB
        await FriendMessage.findByIdAndUpdate(messageDoc._id, {
            flagged: true,
            badWord: badWord || null,
            abuseScore: score,
        });

        // 2. Fetch user + student profile for payload enrichment
        const senderUserDoc = await User.findById(senderUser._id).select('name').lean();
        const studentProfile = await Student.findOne({ userId: senderUser._id });
        const studentName = senderUserDoc?.name || senderUser.name || 'Unknown Student';
        const jntuno = studentProfile?.jntuNo || 'N/A';
        const semester = studentProfile?.semester || 0;
        let mentorId = studentProfile?.mentorId || null;

        // Fallback mentor lookup via Allocation collection if mentorId is not embedded in Student
        if (!mentorId && studentProfile?._id) {
            const allocation = await Allocation.findOne({ studentId: studentProfile._id })
                .sort({ createdAt: -1 })
                .lean();
            mentorId = allocation?.mentorId || null;
        }

        // 3. Build socket payload and Notification docs
        const now = new Date();
        const alertPayload = {
            studentName,
            jntuno,
            sem: semester,
            message: messageDoc.message,
            badWord: badWord || null,
            createdAt: now.toISOString(),
        };

        console.log(`[abuseService] Triggering handleAbuse for message: "${messageDoc.message}"`);

        // 4. Create and notify admin (ALWAYS notify admin)
        const adminNotification = new Notification({
            userId: senderUser._id,
            studentName,
            jntuno,
            semester,
            message: messageDoc.message,
            badWord: badWord || null,
            role: 'admin',
            createdAt: now
        });
        await adminNotification.save();
        console.log(`[abuseService] Notification saved for admin: ${adminNotification._id}`);

        let notifiedAdmin = false;
        if (io) {
            io.to("admin_room").emit("abuse_alert", alertPayload);
            notifiedAdmin = true;
            console.log(`[abuseService] abuse_alert emitted to admin_room`);
        } else {
            console.warn('[abuseService] No IO instance found for admin_room notification');
        }

        // 5. Create and notify assigned mentor (if any)
        let notifiedMentor = false;
        if (mentorId) {
            const mentorNotification = new Notification({
                userId: senderUser._id,
                studentName,
                jntuno,
                semester,
                message: messageDoc.message,
                badWord: badWord || null,
                role: 'mentor',
                mentorId: mentorId,
                createdAt: now
            });
            await mentorNotification.save();
            console.log(`[abuseService] Notification saved for mentor ${mentorId}: ${mentorNotification._id}`);

            if (io) {
                io.to(`mentor_${mentorId}`).emit("abuse_alert", alertPayload);
                notifiedMentor = true;
                console.log(`[abuseService] abuse_alert emitted to mentor_${mentorId}`);
            }
        } else {
            console.log('[abuseService] Student has no assigned mentor — only admin_room notified');
        }

        // 6. Save AbuseLog
        const log = new AbuseLog({
            messageId: messageDoc._id,
            senderId: senderUser._id,
            studentName,
            jntuno,
            semester,
            message: messageDoc.message,
            badWord: badWord || null,
            score,
            detectionMethod: method,
            notifiedAdmin,
            notifiedMentor,
            mentorId: mentorId || null,
        });
        await log.save();
        console.log(`[abuseService] AbuseLog saved: ${log._id}`);

    } catch (err) {
        console.error('[abuseService] handleToxicMessage error:', err);
        // Non-fatal — message is already saved, just logging failed
    }
}

// Alias for clearer route-level intent.
const handleAbuse = handleToxicMessage;

module.exports = { detectAbuse, handleToxicMessage, handleAbuse, keywordDetect };
