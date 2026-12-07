const { RequestError } = require('./request');
const { ATTENDANCE_PERIODS, WEEKDAYS, schoolDate, dayRange, weekRange } = require('./schedule');

const WEEKLY_LIMIT = 4;

async function rankedCandidates(db, relief) {
  const entry = relief.timetable;
  const date = schoolDate(relief.date);
  const day = dayRange(date);
  const week = weekRange(date);
  const [teachers, lessons, attendances, assignments, duties] = await Promise.all([
    db.user.findMany({
      where: { role: { role_name: 'TEACHER' }, user_id: { not: entry.user_id } },
      select: { user_id: true, full_name: true, grades_taught: true, subjects: true },
    }),
    db.timetable.findMany({
      where: { day_of_week: WEEKDAYS[date.getUTCDay()], period: entry.period },
      select: { user_id: true },
    }),
    db.attendance.findMany({
      where: { date: day },
      orderBy: [{ date: 'asc' }, { attendance_id: 'asc' }],
      select: { user_id: true, status: true },
    }),
    db.relief.findMany({
      where: { date: week, status: 'ASSIGNED', user_id: { not: null } },
      select: { user_id: true, date: true, period: true },
    }),
    db.specialDuty.findMany({
      where: { date: day, period: entry.period },
      select: { user_id: true },
    }),
  ]);
  const statuses = new Map(attendances.map((row) => [row.user_id, row.status]));
  const busy = new Set(lessons.map((row) => row.user_id));
  const specialDuties = new Set(duties.map((row) => row.user_id));
  const load = new Map();
  for (const assignment of assignments) {
    load.set(assignment.user_id, (load.get(assignment.user_id) ?? 0) + 1);
    if (assignment.period === entry.period && assignment.date >= day.gte && assignment.date < day.lt) {
      busy.add(assignment.user_id);
    }
  }
  const eligible = [];
  for (const teacher of teachers) {
    const id = teacher.user_id;
    const weeklyReliefs = load.get(id) ?? 0;
    const missed = ATTENDANCE_PERIODS.get(statuses.get(id) ?? 'PRESENT');
    if (!missed || missed.includes(entry.period) || busy.has(id) || weeklyReliefs >= WEEKLY_LIMIT) continue;
    const breakdown = {
      availability: 30,
      subject: teacher.subjects.some((s) => s.subject_id === entry.subject_id) ? 30 : 0,
      grade: teacher.grades_taught.includes(String(entry.class_room.grade)) ? 15 : 0,
      workload: Math.round(15 * (1 - weeklyReliefs / WEEKLY_LIMIT)),
      specialDuty: specialDuties.has(id) ? 0 : 10,
    };
    const total = Object.values(breakdown).reduce((sum, value) => sum + value, 0);
    eligible.push({ teacher, total, breakdown, weeklyReliefs });
  }
  return eligible.sort((a, b) =>
    b.total - a.total || a.weeklyReliefs - b.weeklyReliefs
    || a.teacher.full_name.localeCompare(b.teacher.full_name) || a.teacher.user_id - b.teacher.user_id);
}

async function pendingRelief(db, id) {
  const relief = await db.relief.findUnique({
    where: { relief_id: id },
    include: { timetable: { include: { class_room: true } } },
  });
  if (!relief) throw new RequestError(404, 'This relief request no longer exists.');
  if (relief.status !== 'PENDING') throw new RequestError(409, 'This period was already assigned. Refresh the relief queue.');
  return relief;
}

module.exports = { pendingRelief, rankedCandidates };
