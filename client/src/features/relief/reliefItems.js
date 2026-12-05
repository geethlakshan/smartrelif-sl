import { PERIODS } from '../../constants/schedule';
import { isSameDay } from '../../utils/dates';

/**
 * Turns raw relief rows into what the widget shows: class, subject, absent
 * teacher and reason, period time, and a priority. Pure function so it can be
 * tested and shared by the Dashboard and the Relief Assignments page.
 */
export function buildReliefItems(data, now = new Date()) {
  if (!data) return [];
  const byId = (rows, key) => Object.fromEntries(rows.map((r) => [r[key], r]));
  const entries = byId(data.timetable, 'entry_id');
  const classes = byId(data.classes, 'class_id');
  const subjects = byId(data.subjects, 'subject_id');
  const teachers = byId(data.teachers, 'user_id');
  const attendanceByTeacher = Object.fromEntries(data.attendances.map((a) => [a.user_id, a.status]));

  return data.dayReliefs
    .map((relief) => {
      const entry = entries[relief.entry_id];
      const period = PERIODS.find((p) => p.number === relief.period);
      const [h, m] = period.start.split(':').map(Number);
      const start = new Date(relief.date);
      start.setHours(h, m, 0, 0);
      const minutesUntil = Math.round((start - now) / 60000);
      let priority = 'routine';
      // Deadlines only matter on the actual day; past/future days are just scheduled.
      if (relief.status === 'PENDING' && isSameDay(relief.date, now)) {
        if (minutesUntil < 0) priority = 'overdue';
        else if (minutesUntil <= 40) priority = 'urgent';
        else if (minutesUntil <= 120) priority = 'high';
      }
      return {
        relief,
        entry,
        period,
        minutesUntil,
        priority,
        cls: classes[entry?.class_id],
        subject: subjects[entry?.subject_id],
        absentTeacher: teachers[entry?.user_id],
        reason: attendanceByTeacher[entry?.user_id],
        substitute: relief.user_id ? teachers[relief.user_id] : null,
      };
    })
    .sort((a, b) => a.relief.period - b.relief.period || (a.cls?.grade ?? 0) - (b.cls?.grade ?? 0));
}

export const REASON_LABEL = {
  ABSENT: 'Full-day leave',
  MORNING_HALF: 'Morning half-day',
  AFTERNOON_HALF: 'Afternoon half-day',
};
