const { Router } = require('express');
const { verifyToken, verifyAdmin } = require('../middleware/authMiddleware');
const { getAttendance, saveAttendance } = require('../controllers/attendanceController');

const router = Router();
router.route('/').all(verifyToken, verifyAdmin).get(getAttendance).post(saveAttendance);

module.exports = router;
