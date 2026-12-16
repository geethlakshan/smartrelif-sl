const { Prisma } = require('@prisma/client');
const { RequestError } = require('./request');
const { ATTENDANCE_PERIODS, WEEKDAYS, WEEKLY_RELIEF_CAP, schoolDate, dayRange, weekRange } = require('./schedule');

function availableStaff(db, { relief_id, timetable: entry }, date, day, week) {
  const weekday = WEEKDAYS[date.getUTCDay()];
  const presentStatuses = [...ATTENDANCE_PERIODS.entries()]
    .filter(([, periods]) => !periods.includes(entry.period))
    .map(([status]) => status);

  // Apply eligibility in PostgreSQL before loading the teachers' subject details.
  // An unmarked teacher is treated as present. Later marks win if legacy rows overlap.
  return db.$queryRaw`
    WITH latest_attendance AS (
      SELECT DISTINCT ON (user_id) user_id, status
      FROM "Attendance"
      WHERE date >= ${day.gte} AND date < ${day.lt}
      ORDER BY user_id, date DESC, attendance_id DESC
    ),
    weekly_assignments AS (
      SELECT user_id, COUNT(*)::integer AS total,
             BOOL_OR(period = ${entry.period} AND date >= ${day.gte} AND date < ${day.lt}) AS booked
      FROM "Relief"
      WHERE status = 'ASSIGNED' AND user_id IS NOT NULL
        AND date >= ${week.gte} AND date < ${week.lt}
      GROUP BY user_id
    )
    SELECT teacher.user_id, COALESCE(relief.total, 0) AS "weeklyReliefs"
    FROM "User" AS teacher
    JOIN "Role" AS role ON role.role_id = teacher.role_id
    LEFT JOIN latest_attendance AS attendance ON attendance.user_id = teacher.user_id
    LEFT JOIN weekly_assignments AS relief ON relief.user_id = teacher.user_id
    WHERE role.role_name = 'TEACHER'
      AND teacher.user_id <> ${entry.user_id}
      AND COALESCE(attendance.status, 'PRESENT') IN (${Prisma.join(presentStatuses)})
      AND COALESCE(relief.total, 0) < ${WEEKLY_RELIEF_CAP}
      AND NOT COALESCE(relief.booked, FALSE)
      AND NOT EXISTS (
        SELECT 1
        FROM relief_internal."ReliefResponse" AS response
        WHERE response.relief_id = ${relief_id} AND response.teacher_id = teacher.user_id
          AND response.decision = 'REJECTED'
      )
      AND NOT EXISTS (
        SELECT 1
        FROM "Timetable" AS lesson
        WHERE lesson.user_id = teacher.user_id
          AND lesson.day_of_week = ${weekday}
          AND lesson.period = ${entry.period}
      )
  `;
}

async function rankedCandidates(db, relief) {
  const entry = relief.timetable;
  const date = schoolDate(relief.date);
  const day = dayRange(date);
  const week = weekRange(date);
  const available = await availableStaff(db, relief, date, day, week);
  if (!available.length) return [];

  const load = new Map(available.map(({ user_id, weeklyReliefs }) => [user_id, weeklyReliefs]));
  const ids = [...load.keys()];
  const [teachers, duties] = await Promise.all([
    db.user.findMany({
      where: { user_id: { in: ids } },
      select: { user_id: true, full_name: true, grades_taught: true, subjects: true },
    }),
    db.specialDuty.findMany({
      where: { date: day, period: entry.period, user_id: { in: ids } },
      select: { user_id: true },
    }),
  ]);
  const specialDuties = new Set(duties.map((row) => row.user_id));
  const eligible = teachers.map((teacher) => {
    const weeklyReliefs = load.get(teacher.user_id);
    const breakdown = {
      availability: 30,
      subject: teacher.subjects.some((s) => s.subject_id === entry.subject_id) ? 30 : 0,
      grade: teacher.grades_taught.includes(String(entry.class_room.grade)) ? 15 : 0,
      workload: Math.round(15 * (1 - weeklyReliefs / WEEKLY_RELIEF_CAP)),
      specialDuty: specialDuties.has(teacher.user_id) ? 0 : 10,
    };
    const total = Object.values(breakdown).reduce((sum, value) => sum + value, 0);
    return { teacher, total, breakdown, weeklyReliefs };
  });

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
