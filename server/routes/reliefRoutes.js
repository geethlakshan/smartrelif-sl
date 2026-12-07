const { Router } = require('express');
const { verifyToken, verifyAdmin } = require('../middleware/authMiddleware');
const { getReliefDay, getReliefRange, getCandidates, assignRelief } = require('../controllers/reliefController');

const router = Router();
router.post('/relief/assign', verifyToken, verifyAdmin, assignRelief);
router.get('/relief/pending', verifyToken, verifyAdmin, getReliefDay);
router.get('/relief/:id/candidates', verifyToken, verifyAdmin, getCandidates);
router.get('/reliefs', verifyToken, verifyAdmin, getReliefRange);

module.exports = router;
