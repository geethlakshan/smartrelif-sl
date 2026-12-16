const multer = require('multer');
const { prisma, serializable } = require('../lib/db');
const { positiveId, RequestError, requireInput } = require('../lib/request');

const MAX_EVIDENCE_SIZE = 5 * 1024 * 1024;
const MAX_REASON_LENGTH = 500;
const extensionByType = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_EVIDENCE_SIZE, files: 1, fields: 2, fieldSize: 4 * MAX_REASON_LENGTH, parts: 4 },
}).single('evidence');

function receiveEvidence(req, res, next) {
  upload(req, res, (error) => {
    if (!error) return next();
    if (error.code === 'LIMIT_FILE_SIZE') return next(new RequestError(413, 'Evidence must be 5 MB or smaller.'));
    if (error.code === 'LIMIT_FIELD_VALUE' && error.field === 'reason') {
      return next(new RequestError(400, 'Use 500 characters or fewer for the rejection reason.'));
    }
    return next(new RequestError(400, 'Upload one evidence file.'));
  });
}

function evidenceType(bytes) {
  if (bytes.subarray(0, 5).toString('ascii') === '%PDF-') return 'application/pdf';
  if (bytes.subarray(0, 3).toString('hex') === 'ffd8ff') return 'image/jpeg';
  if (bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') return 'image/png';
  if (bytes.subarray(0, 4).toString('ascii') === 'RIFF' && bytes.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  return null;
}

async function respondToRelief(req, res) {
  const relief_id = positiveId(req.params.id, 'relief ID');
  const teacher_id = positiveId(req.user.userId, 'teacher ID');
  const decision = req.body?.decision;
  requireInput(decision === 'ACCEPTED' || decision === 'REJECTED', 'Choose Accept or Reject.');

  const rawReason = req.body?.reason;
  requireInput(rawReason == null || typeof rawReason === 'string', 'Enter one rejection reason.');
  const reason = rawReason?.replace(/\r\n?/g, '\n').trim() || null;
  requireInput(!reason || (reason.length <= MAX_REASON_LENGTH && !reason.includes('\0')),
    'Enter a rejection reason of up to 500 characters.');
  const evidence = req.file?.buffer;
  const evidence_type = evidence ? evidenceType(evidence) : null;
  if (decision === 'REJECTED') {
    requireInput(evidence?.length, 'Attach evidence before rejecting this relief duty.');
    requireInput(evidence_type, 'Evidence must be a PDF, JPEG, PNG or WebP file.');
  } else {
    requireInput(!evidence, 'Evidence is used for a rejection.');
    requireInput(!reason, 'A reason is used for a rejection.');
  }

  const response = await serializable(async (db) => {
    const assignment = await db.relief.findFirst({
      where: { relief_id, user_id: teacher_id, status: 'ASSIGNED' },
      select: { relief_id: true },
    });
    if (!assignment) throw new RequestError(404, 'This relief duty is no longer assigned to you.');

    const prior = await db.reliefResponse.findUnique({
      where: { relief_id_teacher_id: { relief_id, teacher_id } },
      select: { response_id: true },
    });
    if (prior) throw new RequestError(409, 'You have already responded to this relief duty.');

    if (decision === 'REJECTED') {
      const released = await db.relief.updateMany({
        where: { relief_id, user_id: teacher_id, status: 'ASSIGNED' },
        data: { status: 'PENDING', user_id: null, score: 0 },
      });
      if (!released.count) throw new RequestError(409, 'This relief duty changed. Refresh your notifications.');
    }

    return db.reliefResponse.create({
      data: { relief_id, teacher_id, decision, evidence, evidence_type, rejection_reason: reason },
      select: { response_id: true, relief_id: true, decision: true, responded_at: true },
    });
  });

  res.status(201).json({ success: true, response });
}

async function getReliefEvidence(req, res) {
  const response_id = positiveId(req.params.id, 'response ID');
  const item = await prisma.reliefResponse.findUnique({
    where: { response_id },
    select: { evidence: true, evidence_type: true },
  });
  const ext = extensionByType[item?.evidence_type];
  if (!item?.evidence || !ext) throw new RequestError(404, 'Evidence was not found.');

  res.set({ 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
  res.attachment(`relief-evidence-${response_id}.${ext}`);
  res.type(item.evidence_type).send(Buffer.from(item.evidence));
}

module.exports = { receiveEvidence, respondToRelief, getReliefEvidence };
