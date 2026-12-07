const { prisma, serializable } = require('../lib/db');
const { syncPendingRelief } = require('../lib/pendingRelief');
const { positiveId, requireInput } = require('../lib/request');
const { SCHOOL_DAYS, WEEKDAYS, ATTENDANCE_PERIODS, calendarDate, dayRange } = require('../lib/schedule');

function attendanceForDay(db, date) {
  return db.attendance.findMany({
    where: { date: dayRange(date) },
    orderBy: [{ date: 'asc' }, { attendance_id: 'asc' }],
  });
}

async function getAttendance(req, res) {
  const date = calendarDate(req.query.date);
  res.json({ success: true, attendances: await attendanceForDay(prisma, date) });
}

async function saveAttendance(req, res) {
  const date = calendarDate(req.body?.date);
  const day = WEEKDAYS[date.getUTCDay()];
  requireInput(SCHOOL_DAYS.includes(day), 'Attendance can only be saved for a school day.');
  const input = req.body?.records;
  requireInput(Array.isArray(input) && input.length > 0, 'Supply one or more attendance records.');
  const records = input.map((record) => {
    const user_id = positiveId(record?.user_id, 'teacher ID');
    requireInput(ATTENDANCE_PERIODS.has(record?.status), 'Choose Present, Absent, Morning Half-Day or Afternoon Half-Day.');
    return { user_id, status: record.status };
  });
  const ids = [...new Set(records.map((record) => record.user_id))];
  requireInput(ids.length === records.length, 'Submit each teacher only once.');
  const result = await serializable(async (db) => {
    const teacherCount = await db.user.count({ where: { user_id: { in: ids }, role: { role_name: 'TEACHER' } } });
    requireInput(teacherCount === ids.length, 'One or more attendance records refer to an unknown teacher.');
    const byTeacher = new Map();
    for (const row of await attendanceForDay(db, date)) {
      const matches = byTeacher.get(row.user_id) ?? [];
      matches.push(row.attendance_id);
      byTeacher.set(row.user_id, matches);
    }
    const newAttendance = [];
    const updates = new Map();
    for (const { user_id, status } of records) {
      const attendanceIds = byTeacher.get(user_id);
      if (!attendanceIds) {
        newAttendance.push({ date, user_id, status });
        continue;
      }
      const idsForStatus = updates.get(status) ?? [];
      idsForStatus.push(...attendanceIds);
      updates.set(status, idsForStatus);
    }
    for (const [status, attendanceIds] of updates) {
      await db.attendance.updateMany({
        where: { attendance_id: { in: attendanceIds }, status: { not: status } },
        data: { status },
      });
    }
    if (newAttendance.length) {
      const created = await db.attendance.createManyAndReturn({
        data: newAttendance,
        select: { attendance_id: true, user_id: true },
      });
      for (const row of created) byTeacher.set(row.user_id, [row.attendance_id]);
    }
    const pendingReliefs = await syncPendingRelief(db, date, day, records, byTeacher);
    return { attendances: await attendanceForDay(db, date), pendingReliefs };
  });
  res.json({ success: true, ...result });
}

module.exports = { getAttendance, saveAttendance, attendanceForDay };
