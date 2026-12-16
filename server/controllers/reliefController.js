const { prisma, serializable } = require('../lib/db');
const { RequestError, positiveId, requireInput } = require('../lib/request');
const { calendarDate, dayRange } = require('../lib/schedule');
const { pendingRelief, rankedCandidates } = require('../lib/reliefScoring');
const { attendanceForDay } = require('./attendanceController');

async function getReliefDay(req, res) {
  const date = calendarDate(req.query.date);
  const [reliefs, attendances] = await Promise.all([
    prisma.relief.findMany({
      where: { date: dayRange(date) },
      include: {
        timetable: true, attendance: true,
        responses: {
          orderBy: { responded_at: 'desc' },
          select: {
            response_id: true, teacher_id: true, decision: true, responded_at: true, evidence_type: true,
            rejection_reason: true,
            teacher: { select: { full_name: true } },
          },
        },
      },
      orderBy: [{ period: 'asc' }, { relief_id: 'asc' }],
    }),
    attendanceForDay(prisma, date),
  ]);
  res.json({ success: true, reliefs, attendances });
}

function rangeBoundary(value) {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return dayRange(calendarDate(value)).gte;
  }
  requireInput(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/i.test(value),
    'Use date or ISO timestamp boundaries for from and to.');
  calendarDate(value.slice(0, 10));
  const date = new Date(value);
  requireInput(!Number.isNaN(date.getTime()), 'Use valid date boundaries for from and to.');
  return date;
}

async function getReliefRange(req, res) {
  const gte = rangeBoundary(req.query.from);
  const lt = rangeBoundary(req.query.to);
  requireInput(gte < lt, 'The end of the range must follow the start.');
  const reliefs = await prisma.relief.findMany({
    where: { date: { gte, lt } },
    orderBy: [{ date: 'asc' }, { period: 'asc' }, { relief_id: 'asc' }],
  });
  res.json({ success: true, reliefs });
}

async function getCandidates(req, res) {
  const relief = await pendingRelief(prisma, positiveId(req.params.id, 'relief ID'));
  const candidates = await rankedCandidates(prisma, relief);
  res.json({ success: true, candidates });
}

async function assignRelief(req, res) {
  const relief_id = positiveId(req.body?.relief_id, 'relief ID');
  const user_id = positiveId(req.body?.user_id, 'teacher ID');
  const relief = await serializable(async (db) => {
    const pending = await pendingRelief(db, relief_id);
    const candidates = await rankedCandidates(db, pending);
    const selected = candidates.find((candidate) => candidate.teacher.user_id === user_id);
    if (!selected) throw new RequestError(409, 'This teacher is no longer available for the period. Refresh the candidates.');
    const updated = await db.relief.updateMany({
      where: { relief_id, status: 'PENDING' },
      data: { user_id, status: 'ASSIGNED', score: selected.total / 100 },
    });
    if (!updated.count) throw new RequestError(409, 'This period was already assigned. Refresh the relief queue.');
    return db.relief.findUnique({ where: { relief_id } });
  });
  res.json({ success: true, relief });
}

module.exports = { getReliefDay, getReliefRange, getCandidates, assignRelief };
