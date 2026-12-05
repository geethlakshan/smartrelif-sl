import { describe, expect, it } from 'vitest';
import { rankCandidates, scoreCandidate, totalScore } from './reliefScoring';

const cls = { class_id: 1, grade: 10 };
const entry = { entry_id: 1, user_id: 99, subject_id: 5, class_id: 1, day_of_week: 'Monday', period: 3 };
const date = new Date(2026, 7, 17);
const base = { entry, cls, date, day: 'Monday', timetable: [], attendanceStatus: 'PRESENT', weeklyReliefs: 0, busyReliefPeriods: new Set(), specialDuties: [] };
const maths10 = { user_id: 1, full_name: 'Ms. N. Silva', subjects: [{ subject_id: 5 }], grades_taught: ['10'] };

describe('scoreCandidate (FR-06)', () => {
  it('gives a free, specialist, unloaded teacher the full 100 points', () => {
    // Workload equity is round(15 * (1 - used / 4)): 0 used -> 15, 1 used -> 11.
    expect(scoreCandidate({ ...base, teacher: maths10 }).total).toBe(100);
    expect(scoreCandidate({ ...base, teacher: maths10, weeklyReliefs: 1 }).breakdown.workload).toBe(11);
  });

  it('drops subject and grade points for a non-specialist', () => {
    const r = scoreCandidate({ ...base, teacher: { ...maths10, subjects: [{ subject_id: 2 }], grades_taught: ['6'] } });
    expect(r.breakdown).toMatchObject({ availability: 30, subject: 0, grade: 0, workload: 15, specialDuty: 10 });
    expect(r.total).toBe(55);
  });

  it('excludes teachers who cannot cover the period', () => {
    expect(scoreCandidate({ ...base, teacher: maths10, attendanceStatus: 'ABSENT' })).toBeNull();
    expect(scoreCandidate({ ...base, teacher: maths10, attendanceStatus: 'MORNING_HALF' })).toBeNull(); // P3 is morning
    expect(scoreCandidate({ ...base, teacher: maths10, weeklyReliefs: 4 })).toBeNull();
    expect(scoreCandidate({ ...base, teacher: maths10, timetable: [{ user_id: 1, day_of_week: 'Monday', period: 3 }] })).toBeNull();
    expect(scoreCandidate({ ...base, teacher: { ...maths10, user_id: 99 } })).toBeNull(); // the absent teacher
  });

  it('takes 10 points off for a special duty', () => {
    const r = scoreCandidate({ ...base, teacher: maths10, specialDuties: [{ user_id: 1, period: 3, date: date.toISOString() }] });
    expect(r.breakdown.specialDuty).toBe(0);
  });
});

describe('rankCandidates', () => {
  it('sorts by score, then by lighter weekly load', () => {
    const teachers = [
      { user_id: 2, full_name: 'B', subjects: [{ subject_id: 5 }], grades_taught: ['10'] },
      { user_id: 3, full_name: 'C', subjects: [{ subject_id: 1 }], grades_taught: ['10'] },
      maths10,
    ];
    const reliefs = [{ user_id: 2, date: date.toISOString(), period: 1 }];
    const ranked = rankCandidates({ teachers, entry, cls, date, day: 'Monday', timetable: [], attendances: [], reliefs, weekStart: date });
    expect(ranked.map((c) => c.teacher.user_id)).toEqual([1, 2, 3]);
    expect(totalScore(ranked[0].breakdown)).toBe(ranked[0].total);
  });
});
