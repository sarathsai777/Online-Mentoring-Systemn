const express = require('express');
const router = express.Router();

// @route   GET /video/status
// @desc    Check video service status
// @access  Public
router.get('/status', (req, res) => {
  res.json({ status: 'ok', msg: 'Video service is running' });
});

// @route   POST /video/room
// @desc    Create or join a video room
// @access  Private (Mock)
router.post('/room', (req, res) => {
  const { roomId } = req.body;
  res.json({ success: true, roomId: roomId || `room-${Date.now()}` });
});

module.exports = router;
