
const express = require('express');
const router = express.Router();

const { getSchedule } = require('../controllers/scheduleController');
const { verifyToken } = require('../middleware/authMiddleware');

router.get('/', verifyToken, getSchedule);

module.exports = router;
