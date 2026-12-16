const { Router } = require('express');
const { verifyToken, verifyAdmin, verifyTeacher } = require('../middleware/authMiddleware');
const { getReliefDay, getReliefRange, getCandidates, assignRelief } = require('../controllers/reliefController');
const { receiveEvidence, respondToRelief, getReliefEvidence } = require('../controllers/reliefResponseController');

const router = Router();
router.post('/relief/assign', verifyToken, verifyAdmin, assignRelief);
router.get('/relief/pending', verifyToken, verifyAdmin, getReliefDay);
router.get('/relief/:id/candidates', verifyToken, verifyAdmin, getCandidates);
router.post('/relief/:id/response', verifyToken, verifyTeacher, receiveEvidence, respondToRelief);
router.get('/relief-responses/:id/evidence', verifyToken, verifyAdmin, getReliefEvidence);
router.get('/reliefs', verifyToken, verifyAdmin, getReliefRange);

module.exports = router;
