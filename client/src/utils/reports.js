/**
 * Reports & AI Insights maths (SRSL-72).
 *
 * Every number on the Reports screen is worked out here from the raw tables
 * (attendances, reliefs, timetable...). Keeping it in plain functions, away
 * from React, means it can be unit tested and the backend can copy the same
 * rules for its /api/reports endpoint.
 */
import { ATTENDANCE_STATUS, RELIEF_WEEKLY_CAP, SCHOOL_DAYS } from '../constants/schedule';
import { dayName, startOfWeek, toISODate } from './dates';
import { classLabel } from './timetable';

const inRange = (iso, from, to) => {
  const d = new Date(iso);
  return d >= from && d <= to;
};

/** A full-day absence counts 1 day, a half-day counts 0.5. */
export function absenceWeight(status) {
  if (status === ATTENDANCE_STATUS.ABSENT) return 1;
  if (status === ATTENDANCE_STATUS.MORNING_HALF || status === ATTENDANCE_STATUS.AFTERNOON_HALF) return 0.5;
  return 0;
}

/**
 * Gini index of a list of counts: 0 = perfectly even, 1 = one person does
 * everything. Used for the "Equity & Fairness" score (FR-06 workload equity).
 */
export function gini(values) {
  const n = values.length;
  const total = values.reduce((a, b) => a + b, 0);
  if (!n || !total) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  // Standard formula on sorted values: sum((2i - n - 1) * x_i) / (n * total)
  const weighted = sorted.reduce((sum, x, i) => sum + (2 * (i + 1) - n - 1) * x, 0);
  return weighted / (n * total);
}

/** Relief-duty bands for the Faculty Workload Distribution card, by each teacher's busiest week. */
export const WORKLOAD_BANDS = [
  { id: 'light', label: '0 – 1 relief duties / week', min: 0, max: 1, note: 'Spare capacity: first in line for new reliefs.' },
  { id: 'balanced', label: '2 – 3 relief duties / week', min: 2, max: 3, note: 'Target balance zone.' },
  { id: 'ceiling', label: `${RELIEF_WEEKLY_CAP} duties (at weekly ceiling)`, min: RELIEF_WEEKLY_CAP, max: RELIEF_WEEKLY_CAP, note: 'Locked from automatic allocation until next week.' },
  { id: 'over', label: `> ${RELIEF_WEEKLY_CAP} duties (overburdened)`, min: RELIEF_WEEKLY_CAP + 1, max: Infinity, note: 'Should always be zero: the cap blocks this.' },
];

/**
 * Builds the whole report for the dates from..to (inclusive).
 * `data` = { teachers, subjects, classes, timetable, attendances, reliefs }.
 */
export function buildReport(data, from, to) {
  const { teachers, subjects, classes, timetable, attendances, reliefs } = data;
  const end = new Date(to);
  end.setHours(23, 59, 59, 999);

  const absences = attendances.filter((a) => absenceWeight(a.status) > 0 && inRange(a.date, from, end));
  const periodReliefs = reliefs.filter((r) => inRange(r.date, from, end));
  const assigned = periodReliefs.filter((r) => r.status === 'ASSIGNED' && r.user_id != null);
  const pending = periodReliefs.length - assigned.length;

  // ---- KPIs ----
  const absenceDays = absences.reduce((sum, a) => sum + absenceWeight(a.status), 0);
  const fullDays = absences.filter((a) => a.status === ATTENDANCE_STATUS.ABSENT).length;
  const weeks = new Set(
    [...absences, ...periodReliefs].map((x) => toISODate(startOfWeek(new Date(x.date)))),
  ).size || 1;

  const perTeacher = Object.fromEntries(teachers.map((t) => [t.user_id, 0]));
  const perTeacherWeek = {}; // "user|week" -> count
  for (const r of assigned) {
    if (r.user_id in perTeacher) perTeacher[r.user_id] += 1;
    const key = `${r.user_id}|${toISODate(startOfWeek(new Date(r.date)))}`;
    perTeacherWeek[key] = (perTeacherWeek[key] ?? 0) + 1;
  }
  const peakWeek = Object.fromEntries(teachers.map((t) => [t.user_id, 0]));
  for (const [key, n] of Object.entries(perTeacherWeek)) {
    const id = Number(key.split('|')[0]);
    if (id in peakWeek) peakWeek[id] = Math.max(peakWeek[id], n);
  }
  const giniIndex = gini(Object.values(perTeacher));
  const overCap = Object.values(peakWeek).filter((n) => n > RELIEF_WEEKLY_CAP).length;

  const kpis = {
    absenceDays,
    fullDays,
    halfDays: absences.length - fullDays,
    reliefsAssigned: assigned.length,
    coverage: periodReliefs.length ? assigned.length / periodReliefs.length : 1,
    pending,
    avgReliefLoad: teachers.length ? assigned.length / teachers.length / weeks : 0,
    weeks,
    giniIndex,
    equityScore: 1 - giniIndex,
    overCap,
    teacherCount: teachers.length,
  };

  // ---- Absences by weekday ----
  const byDay = Object.fromEntries(SCHOOL_DAYS.map((d) => [d, 0]));
  for (const a of absences) {
    const d = dayName(new Date(a.date));
    if (d in byDay) byDay[d] += absenceWeight(a.status);
  }
  const weekday = SCHOOL_DAYS.map((day) => ({ day, short: day.slice(0, 3), days: byDay[day] }));
  const peakDay = weekday.reduce((best, d) => (d.days > best.days ? d : best), weekday[0]);

  // ---- Workload bands ----
  const bands = WORKLOAD_BANDS.map((band) => {
    const count = Object.values(peakWeek).filter((n) => n >= band.min && n <= band.max).length;
    return { ...band, count, share: teachers.length ? count / teachers.length : 0 };
  });

  // ---- Most affected classes ----
  const entryById = Object.fromEntries(timetable.map((e) => [e.entry_id, e]));
  const classById = Object.fromEntries(classes.map((c) => [c.class_id, c]));
  const subjectById = Object.fromEntries(subjects.map((s) => [s.subject_id, s]));
  const perClass = {};
  for (const r of periodReliefs) {
    const entry = entryById[r.entry_id];
    if (!entry) continue;
    const c = (perClass[entry.class_id] ??= { class_id: entry.class_id, total: 0, covered: 0, subjects: {} });
    c.total += 1;
    if (r.status === 'ASSIGNED') c.covered += 1;
    c.subjects[entry.subject_id] = (c.subjects[entry.subject_id] ?? 0) + 1;
  }
  const ranked = Object.values(perClass).sort((a, b) => b.total - a.total || a.class_id - b.class_id);
  const maxTotal = ranked[0]?.total ?? 0;
  const affectedClasses = ranked.slice(0, 4).map((c) => {
    const [topSubjectId] = Object.entries(c.subjects).sort((a, b) => b[1] - a[1])[0];
    const ratio = c.total / maxTotal;
    const coverage = c.covered / c.total;
    let impact = 'Low';
    if (ratio >= 0.9 && coverage < 0.9) impact = 'High';
    else if (ratio >= 0.75) impact = 'Moderate';
    else if (ratio >= 0.5) impact = 'Managed';
    return {
      class_id: c.class_id,
      label: classLabel(classById[c.class_id]),
      grade: classById[c.class_id]?.grade,
      subject: subjectById[topSubjectId]?.subject_name ?? 'Mixed',
      reliefPeriods: c.total,
      coverage,
      impact,
    };
  });

  // ---- Inputs for the insight cards ----
  const peakDaySubjects = {};
  for (const r of periodReliefs) {
    const entry = entryById[r.entry_id];
    if (entry && entry.day_of_week === peakDay.day) {
      peakDaySubjects[entry.subject_id] = (peakDaySubjects[entry.subject_id] ?? 0) + 1;
    }
  }
  const peakSubjectEntry = Object.entries(peakDaySubjects).sort((a, b) => b[1] - a[1])[0];
  const perGrade = {};
  for (const r of periodReliefs) {
    const grade = classById[entryById[r.entry_id]?.class_id]?.grade;
    if (grade) perGrade[grade] = (perGrade[grade] ?? 0) + 1;
  }
  const topGradeEntry = Object.entries(perGrade).sort((a, b) => b[1] - a[1])[0];

  return {
    from: toISODate(new Date(from)),
    to: toISODate(new Date(to)),
    kpis,
    weekday,
    peakDay: peakDay.days > 0 ? peakDay.day : null,
    peakDayShare: absenceDays ? peakDay.days / absenceDays : 0,
    peakDaySubject: peakSubjectEntry ? subjectById[peakSubjectEntry[0]]?.subject_name : null,
    topGrade: topGradeEntry ? { grade: Number(topGradeEntry[0]), share: topGradeEntry[1] / (periodReliefs.length || 1) } : null,
    bands,
    idleTeachers: Object.values(perTeacher).filter((n) => n === 0).length,
    busyTeachers: Object.values(peakWeek).filter((n) => n >= 3).length,
    affectedClasses,
  };
}

const pct = (x) => `${Math.round(x * 100)}%`;

/**
 * Turns a report into decision-support cards written in Markdown.
 *
 * This is the stand-in for the Gemini endpoint (backend): it follows the same
 * rules a person would ("where is the peak, which grade needs the most cover,
 * is the work shared fairly") so the screen can be built and tested before the
 * AI service exists. The real response uses the same { id, title, tag, markdown } shape.
 */
export function heuristicInsights(report) {
  const cards = [];
  if (report.peakDay) {
    const subject = report.peakDaySubject ? `**${report.peakDaySubject}**` : 'lessons';
    cards.push({
      id: 'peak-day',
      title: `${report.peakDay} absence peak`,
      tag: 'Priority high',
      markdown: `${report.peakDay} carries **${pct(report.peakDayShare)} of all teacher absence days** in this period, and ${subject} needed the most cover that day.\n\nConsider avoiding single-teacher exam-syllabus lessons on ${report.peakDay}s, or keeping a standby teacher free during the first periods.`,
    });
  }
  if (report.topGrade) {
    cards.push({
      id: 'grade-reserve',
      title: `Grade ${report.topGrade.grade} relief reserve`,
      tag: 'Structural',
      markdown: `Grade ${report.topGrade.grade} received the highest share of relief periods (**${pct(report.topGrade.share)}**).\n\nA small standby pool of teachers qualified for Grade ${report.topGrade.grade} would keep these classes on syllabus.`,
    });
  }
  const { kpis } = report;
  cards.push({
    id: 'equity',
    title: 'Workload equity check',
    tag: kpis.overCap ? 'Action needed' : 'Actionable',
    markdown: [
      `Equity score is **${pct(kpis.equityScore)}** (Gini ${kpis.giniIndex.toFixed(2)}).`,
      `- **${report.idleTeachers}** teachers took no relief duty in this period.`,
      `- **${report.busyTeachers}** teachers reached 3 or more duties in a single week.`,
      `- **${kpis.overCap}** went over the weekly ceiling of ${RELIEF_WEEKLY_CAP}.`,
      '',
      report.idleTeachers
        ? 'Put the teachers with no duties first in the standby queue next week.'
        : 'Relief work is spread across the whole staff.',
    ].join('\n'),
  });
  return cards;
}
