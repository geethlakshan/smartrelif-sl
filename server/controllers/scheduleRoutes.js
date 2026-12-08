
const express = require('express');
const router = express.Router();

const { getSchedule } = require('../controllers/scheduleController');
const { verifyToken } = require('../middleware/authMiddleware');

// Authenticated teacher schedule API
router.get('/', verifyToken, getSchedule);

module.exports = router;
