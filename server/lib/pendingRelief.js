const { ATTENDANCE_PERIODS, dayRange } = require('./schedule');

async function syncPendingRelief(db, date, day, records, attendanceByTeacher) {
  const range = dayRange(date);
  const statusByTeacher = new Map(records.map(({ user_id, status }) => [user_id, status]));
  const entries = await db.timetable.findMany({
    where: { user_id: { in: [...statusByTeacher.keys()] }, day_of_week: day },
  });
  const affected = entries.filter((entry) => ATTENDANCE_PERIODS.get(statusByTeacher.get(entry.user_id)).includes(entry.period));
  const affectedIds = affected.map((entry) => entry.entry_id);
  await db.relief.deleteMany({
    where: {
      date: range,
      status: 'PENDING',
      attendance_id: { in: records.flatMap(({ user_id }) => attendanceByTeacher.get(user_id)) },
      ...(affectedIds.length && { entry_id: { notIn: affectedIds } }),
    },
  });
  if (affectedIds.length) {
    const existing = await db.relief.findMany({
      where: { date: range, entry_id: { in: affectedIds } },
      select: { entry_id: true },
    });
    const coveredEntries = new Set(existing.map((relief) => relief.entry_id));
    const additions = affected.filter((entry) => !coveredEntries.has(entry.entry_id)).map((entry) => ({
      date,
      entry_id: entry.entry_id,
      period: entry.period,
      attendance_id: attendanceByTeacher.get(entry.user_id).at(-1),
      status: 'PENDING',
      score: 0,
    }));
    if (additions.length) await db.relief.createMany({ data: additions });
  }
  return db.relief.findMany({ where: { date: range, status: 'PENDING' }, orderBy: { period: 'asc' } });
}

module.exports = { syncPendingRelief };
