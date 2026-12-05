import { RELIEF_WEEKLY_CAP, ATTENDANCE_STATUS } from '../constants/schedule';
import { missedPeriods } from './attendance';

/**
 * FR-06/07 five-factor suitability weights (percent of the total score).
 * The real ranking runs on the server (SRSL-56/58). This copy exists so the
 * screens work with sample data, and so the UI can check that the five factor
 * scores the server sends add up to the total it shows.
 */
export const SCORE_FACTORS = [
  { key: 'availability', label: 'Free Period', max: 30 },
  { key: 'subject', label: 'Subject Match', max: 30 },
  { key: 'grade', label: 'Grade Exp.', max: 15 },
  { key: 'workload', label: 'Relief Quota', max: 15 },
  { key: 'specialDuty', label: 'No Special Duty', max: 10 },
];

export function totalScore(breakdown) {
  return SCORE_FACTORS.reduce((sum, f) => sum + (breakdown[f.key] ?? 0), 0);
}

/**
 * Scores one candidate for one lesson. Returns null when the teacher can't
 * cover it at all (not at school, already teaching, or at the weekly cap),
 * because availability is a hard rule, not just points.
 */
export function scoreCandidate({ teacher, entry, cls, date, day, timetable, attendanceStatus, weeklyReliefs, busyReliefPeriods, specialDuties }) {
  if (teacher.user_id === entry.user_id) return null;
  if (!attendanceStatus || missedPeriods(attendanceStatus).includes(entry.period)) return null;
  const teaching = timetable.some((e) => e.user_id === teacher.user_id && e.day_of_week === day && e.period === entry.period);
  if (teaching || busyReliefPeriods.has(entry.period)) return null;
  if (weeklyReliefs >= RELIEF_WEEKLY_CAP) return null;

  const hasDuty = specialDuties.some(
    (d) => d.user_id === teacher.user_id && d.period === entry.period && new Date(d.date).toDateString() === new Date(date).toDateString(),
  );
  const breakdown = {
    availability: 30,
    subject: teacher.subjects.some((s) => s.subject_id === entry.subject_id) ? 30 : 0,
    grade: teacher.grades_taught.map(String).includes(String(cls?.grade)) ? 15 : 0,
    // Fewer reliefs this week = more points, so duties are spread fairly.
    workload: Math.round(15 * (1 - weeklyReliefs / RELIEF_WEEKLY_CAP)),
    specialDuty: hasDuty ? 0 : 10,
  };
  return { breakdown, total: totalScore(breakdown) };
}

/** Ranks every teacher for a lesson: highest score first, then the lighter weekly load. */
export function rankCandidates({ teachers, entry, cls, date, day, timetable, attendances, reliefs, weekStart, specialDuties = [] }) {
  const statusById = Object.fromEntries(attendances.map((a) => [a.user_id, a.status]));
  return teachers
    .map((teacher) => {
      const mine = reliefs.filter((r) => r.user_id === teacher.user_id);
      const weeklyReliefs = mine.filter((r) => new Date(r.date) >= weekStart).length;
      const busyReliefPeriods = new Set(
        mine.filter((r) => new Date(r.date).toDateString() === new Date(date).toDateString()).map((r) => r.period),
      );
      const result = scoreCandidate({
        teacher, entry, cls, date, day, timetable,
        attendanceStatus: statusById[teacher.user_id] ?? ATTENDANCE_STATUS.PRESENT,
        weeklyReliefs, busyReliefPeriods, specialDuties,
      });
      return result && { teacher, weeklyReliefs, ...result };
    })
    .filter(Boolean)
    .sort((a, b) => b.total - a.total || a.weeklyReliefs - b.weeklyReliefs || a.teacher.full_name.localeCompare(b.teacher.full_name));
}

/** Why this candidate ranks where they do, in one sentence for the card. */
export function rationale(c, subjectName, grade) {
  const parts = [];
  parts.push(c.breakdown.subject ? `${subjectName} specialist` : `Not a ${subjectName} teacher`);
  parts.push(c.breakdown.grade ? `teaches Grade ${grade}` : `no Grade ${grade} classes`);
  parts.push(`${c.weeklyReliefs} of ${RELIEF_WEEKLY_CAP} relief periods used this week`);
  return `${parts.join(', ')}.`;
}
