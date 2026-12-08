const { prisma } = require('./db');
const { SCHOOL_DAYS, WEEKDAYS, WEEKLY_RELIEF_CAP, schoolDate, dayRange, weekRange } = require('./schedule');

const DAY_MS = 86_400_000;
const iso = (day) => day.toISOString().slice(0, 10);
const weekKey = (day) => weekRange(day).gte.getTime();
const absenceWeight = new Map([['ABSENT', 1], ['MORNING_HALF', 0.5], ['AFTERNOON_HALF', 0.5]]);
const workloadBands = [
  { id: 'light', label: '0 – 1 relief duties / week', max: 1, note: 'Spare capacity for new reliefs.' },
  { id: 'balanced', label: '2 – 3 relief duties / week', max: 3, note: 'Target balance zone.' },
  { id: 'ceiling', label: `${WEEKLY_RELIEF_CAP} duties (at weekly ceiling)`, max: WEEKLY_RELIEF_CAP, note: 'At the weekly allocation limit.' },
  { id: 'over', label: `> ${WEEKLY_RELIEF_CAP} duties (overburdened)`, max: Infinity, note: 'Review workloads above the weekly limit.' },
];

async function loadReport(from, to) {
  const date = dayRange(from, (to - from) / DAY_MS + 1);
  const [teachers, attendance, reliefs] = await prisma.$transaction([
    prisma.user.findMany({ where: { role: { role_name: 'TEACHER' } }, select: { user_id: true } }),
    prisma.attendance.findMany({
      where: { date, teacher: { role: { role_name: 'TEACHER' } } },
      select: { user_id: true, date: true, status: true },
      orderBy: [{ date: 'asc' }, { attendance_id: 'asc' }],
    }),
    prisma.relief.findMany({
      where: { date },
      select: {
        date: true, user_id: true, status: true,
        timetable: { select: {
          class_id: true,
          class_room: { select: { grade: true, section: true } },
          subject: { select: { subject_name: true } },
        } },
      },
    }),
  ], { isolationLevel: 'RepeatableRead' });
  return buildReport({ teachers, attendance, reliefs }, from, to);
}

function buildReport({ teachers, attendance, reliefs }, from, to) {
  const latestMarks = new Map();
  const byWeekday = new Map(SCHOOL_DAYS.map((day) => [day, 0]));
  for (const row of attendance) {
    const day = schoolDate(row.date);
    latestMarks.set(`${row.user_id}:${iso(day)}`, { day, status: row.status });
  }

  let fullDays = 0;
  let halfDays = 0;
  for (const { day, status } of latestMarks.values()) {
    const weekday = WEEKDAYS[day.getUTCDay()];
    const days = absenceWeight.get(status) ?? 0;
    if (!days || !byWeekday.has(weekday)) continue;
    if (days === 1) fullDays += 1;
    else halfDays += 1;
    byWeekday.set(weekday, byWeekday.get(weekday) + days);
  }
  const absenceDays = fullDays + halfDays / 2;
  const weekday = [...byWeekday].map(([day, days]) => ({ day, short: day.slice(0, 3), days }));
  const peak = weekday.reduce((best, current) => current.days > best.days ? current : best);

  const loads = new Map(teachers.map(({ user_id }) => [user_id, { total: 0, byWeek: new Map() }]));
  const classes = new Map();
  const grades = new Map();
  let reliefsAssigned = 0;
  for (const relief of reliefs) {
    const assigned = relief.status === 'ASSIGNED' && relief.user_id != null;
    if (assigned) {
      reliefsAssigned += 1;
      const load = loads.get(relief.user_id);
      if (load) {
        const week = weekKey(schoolDate(relief.date));
        load.total += 1;
        load.byWeek.set(week, (load.byWeek.get(week) ?? 0) + 1);
      }
    }

    const { class_id, class_room: { grade, section }, subject: { subject_name } } = relief.timetable;
    if (!classes.has(class_id)) classes.set(class_id, { class_id, grade, section, total: 0, covered: 0, subjects: new Map() });
    const entry = classes.get(class_id);
    entry.total += 1;
    entry.covered += Number(assigned);
    entry.subjects.set(subject_name, (entry.subjects.get(subject_name) ?? 0) + 1);
    grades.set(grade, (grades.get(grade) ?? 0) + 1);
  }

  const teacherCount = teachers.length;
  const totals = [...loads.values()].map(({ total }) => total).sort((a, b) => a - b);
  const teachingStaffDuties = totals.reduce((sum, count) => sum + count, 0);
  const giniIndex = teachingStaffDuties
    ? totals.reduce((sum, count, index) => sum + (2 * index + 1 - teacherCount) * count, 0) / (teacherCount * teachingStaffDuties)
    : 0;
  const weeks = (weekKey(to) - weekKey(from)) / (7 * DAY_MS) + 1;
  const peakLoads = [...loads.values()].map(({ byWeek }) => Math.max(0, ...byWeek.values()));
  let previousMax = -1;
  const bands = workloadBands.map(({ max, ...band }) => {
    const count = peakLoads.filter((load) => load > previousMax && load <= max).length;
    previousMax = max;
    return { ...band, count, share: teacherCount ? count / teacherCount : 0 };
  });
  const ranked = [...classes.values()].sort((a, b) => b.total - a.total || a.class_id - b.class_id);
  const affectedClasses = ranked.slice(0, 4).map(({ class_id, grade, section, total, covered, subjects }) => {
    const coverage = covered / total;
    const relativeLoad = total / ranked[0].total;
    const subject = [...subjects].sort(([a, n], [b, m]) => m - n || a.localeCompare(b))[0][0];
    let impact = 'Low';
    if (relativeLoad >= 0.9 && coverage < 0.9) impact = 'High';
    else if (relativeLoad >= 0.75) impact = 'Moderate';
    else if (relativeLoad >= 0.5) impact = 'Managed';
    return { class_id, grade, label: `${grade}-${section}`, subject, reliefPeriods: total, coverage, impact };
  });
  const topGrade = [...grades].sort(([a, n], [b, m]) => m - n || a - b)[0];

  return {
    from: iso(from), to: iso(to),
    kpis: {
      absenceDays, fullDays, halfDays, reliefsAssigned, teacherCount, weeks, giniIndex,
      pending: reliefs.length - reliefsAssigned,
      coverage: reliefs.length ? reliefsAssigned / reliefs.length : 1,
      avgReliefLoad: teacherCount ? teachingStaffDuties / teacherCount / weeks : 0,
      equityScore: 1 - giniIndex,
      overCap: bands.find(({ id }) => id === 'over').count,
    },
    weekday,
    peakDay: peak.days ? peak.day : null,
    peakDayShare: absenceDays ? peak.days / absenceDays : 0,
    topGrade: topGrade ? { grade: topGrade[0], share: topGrade[1] / reliefs.length } : null,
    bands,
    idleTeachers: totals.filter((total) => total === 0).length,
    busyTeachers: peakLoads.filter((load) => load >= 3).length,
    affectedClasses,
  };
}

module.exports = { loadReport, buildReport };
