const { Router } = require('express');
const { verifyToken, verifyTeacher } = require('../middleware/authMiddleware');
const { prisma } = require('../lib/db');
const {
  WEEKDAYS, WEEKLY_RELIEF_CAP, ATTENDANCE_PERIODS, lastSchoolDay, dayRange, weekRange,
} = require('../lib/schedule');

const router = Router();
const lessonFields = {
  entry_id: true,
  subject: { select: { subject_name: true } },
  class_room: { select: { grade: true, section: true } },
};

router.get('/today', verifyToken, verifyTeacher, async (req, res) => {
  const user_id = req.user.userId;
  const date = lastSchoolDay();
  const day = dayRange(date);
  const assigned = { user_id, status: 'ASSIGNED' };
  const [lessons, attendance, reliefs, weeklyReliefs] = await prisma.$transaction([
    prisma.timetable.findMany({
      where: { user_id, day_of_week: WEEKDAYS[date.getUTCDay()] },
      select: { ...lessonFields, period: true },
      orderBy: [{ period: 'asc' }, { entry_id: 'asc' }],
    }),
    prisma.attendance.findFirst({
      where: { user_id, date: day },
      select: { status: true },
      orderBy: [{ date: 'desc' }, { attendance_id: 'desc' }],
    }),
    prisma.relief.findMany({
      where: { ...assigned, date: day },
      select: {
        relief_id: true, period: true, timetable: { select: lessonFields },
        responses: { where: { teacher_id: user_id, decision: 'ACCEPTED' }, select: { decision: true } },
      },
      orderBy: [{ period: 'asc' }, { relief_id: 'asc' }],
    }),
    prisma.relief.count({ where: { ...assigned, date: weekRange(date) } }),
  ], { isolationLevel: 'RepeatableRead' });

  const attendanceStatus = attendance?.status ?? null;
  res.json({ success: true, schedule: {
    date: date.toISOString().slice(0, 10),
    attendanceStatus,
    unavailablePeriods: ATTENDANCE_PERIODS.get(attendanceStatus) ?? [],
    lessons,
    reliefs: reliefs.map(({ responses, ...relief }) => ({
      ...relief, responseStatus: responses[0]?.decision ?? 'AWAITING_RESPONSE',
    })),
    weeklyReliefs,
    weeklyCap: WEEKLY_RELIEF_CAP,
  } });
});

module.exports = router;
