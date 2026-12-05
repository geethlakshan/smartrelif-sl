/**
 * Sample data in exactly the shape the Prisma models return (server/prisma/schema.prisma),
 * so switching VITE_USE_MOCKS to false needs no UI changes.
 *
 * The teacher names and subjects match server/prisma/seed.js, so the demo looks the
 * same as a freshly seeded database. A small seeded random generator keeps the data
 * identical on every reload, which makes screenshots and testing repeatable.
 */
import { SCHOOL_DAYS, PERIODS, TEACHING_LOAD_CAP, ATTENDANCE_STATUS, RELIEF_WEEKLY_CAP } from '../constants/schedule';
import { addDays, startOfWeek, lastSchoolDay, dayName, isSchoolDay } from '../utils/dates';

const SUBJECTS = [
  ['Mathematics', 'Core'], ['Science', 'Core'], ['English', 'Languages'], ['Sinhala', 'Languages'],
  ['Tamil', 'Languages'], ['Buddhism', 'Religion'], ['History', 'Humanities'], ['Geography', 'Humanities'],
  ['Civic Education', 'Humanities'], ['ICT', 'Technology'], ['Commerce', 'Commerce'],
  ['Health & PE', 'Aesthetics & Health'], ['Art', 'Aesthetics & Health'], ['Eastern Music', 'Aesthetics & Health'],
  ['Dancing', 'Aesthetics & Health'], ['Drama & Theatre', 'Aesthetics & Health'], ['Agriculture', 'Practical'],
  ['Home Economics', 'Practical'], ['Combined Maths', 'A/L Science'], ['Physics', 'A/L Science'],
  ['Chemistry', 'A/L Science'], ['Biology', 'A/L Science'], ['Accounting', 'A/L Commerce'], ['Economics', 'A/L Commerce'],
];

const TEACHER_NAMES = [
  'Ms. N. Silva', 'Mr. W. K. Perera', 'Mrs. K. L. Fernando', 'Mr. R. M. Jayawardena',
  'Ms. D. S. Gunasekara', 'Mr. A. B. Wijesinghe', 'Mrs. P. T. Senanayake', 'Mr. H. G. Ranasinghe',
  'Ms. S. M. Rathnayake', 'Mr. C. D. Wickramasinghe', 'Mrs. M. N. Rajapaksa', 'Mr. K. P. Dissanayake',
  'Ms. T. R. Karunaratne', 'Mr. N. V. Herath', 'Mrs. L. K. Ekanayake', 'Mr. G. S. Samarasinghe',
  'Ms. R. P. Mendis', 'Mr. B. M. De Alwis', 'Mrs. J. A. Cooray', 'Mr. S. K. Peiris',
  'Ms. H. M. Abeysekera', 'Mr. D. R. Liyanage', 'Mrs. W. P. Amarasinghe', 'Mr. P. K. Gunawardena',
  'Ms. U. S. Pathirana', 'Mr. M. T. Weerasinghe', 'Mrs. A. N. Jayasuriya', 'Mr. V. R. Bandara',
  'Ms. E. K. Fonseka', 'Mr. T. M. Gamage', 'Mrs. N. S. Rodrigo', 'Mr. L. P. Nanayakkara',
  'Ms. C. H. Madhushani', 'Mr. K. A. Pushpakumara', 'Mrs. S. R. Premaratne', 'Mr. R. S. Alwis',
  'Ms. P. M. Wijeratne', 'Mr. J. K. Seneviratne', 'Mrs. D. M. Kulatunga', 'Mr. H. P. Jayasinghe',
  'Ms. G. N. Kumari', 'Mr. W. M. Nishantha', 'Mrs. R. A. Chandrika', 'Mr. S. P. Lakmal',
  'Ms. K. D. Dilhani',
];

// Weekly periods per subject for a Grade 6-11 class (sums to 40).
const CLASS_PLAN = [
  ['Mathematics', 6], ['Science', 5], ['English', 5], ['Sinhala', 5], ['History', 3],
  ['Buddhism', 3], ['Geography', 2], ['Civic Education', 2], ['ICT', 2], ['Tamil', 2],
  ['Health & PE', 2], ['Art', 2], ['Commerce', 1],
];

/** Mulberry32: tiny deterministic PRNG so the sample data never changes between reloads. */
function seededRandom(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createMockDatabase(referenceDate = new Date()) {
  const rand = seededRandom(2026);
  const shuffle = (arr) => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  const subjects = SUBJECTS.map(([subject_name, subject_group], i) => ({
    subject_id: i + 1, subject_name, subject_group,
  }));
  const subjectByName = Object.fromEntries(subjects.map((s) => [s.subject_name, s]));

  const classes = [];
  for (let grade = 6; grade <= 11; grade++) {
    for (const section of ['A', 'B', 'C']) {
      classes.push({ class_id: classes.length + 1, grade, section });
    }
  }

  // Give each O/L plan subject enough specialist teachers, then a second subject.
  const planSubjects = CLASS_PLAN.map(([name]) => subjectByName[name]);
  const teachers = TEACHER_NAMES.map((full_name, i) => {
    const primary = planSubjects[i % planSubjects.length];
    const secondary = planSubjects[(i + 4) % planSubjects.length];
    return {
      user_id: i + 2, // user 1 is the admin account in the seed
      full_name,
      email: i === 0 ? 'n.silva@colombonat.lk' : `teacher${i + 1}@hemamalimahavidyalaya.sch.lk`,
      grades_taught: i % 2 === 0 ? ['6', '7', '8'] : ['9', '10', '11'],
      role: { role_name: 'TEACHER' },
      subjects: [primary, secondary],
      created_at: '2026-01-05T08:00:00.000Z',
    };
  });

  // Build the master timetable slot by slot, never double-booking a teacher.
  const timetable = [];
  const busy = new Set(); // "teacherId:day:period"
  const load = Object.fromEntries(teachers.map((t) => [t.user_id, 0]));
  for (const cls of classes) {
    const lessons = shuffle(CLASS_PLAN.flatMap(([name, n]) => Array(n).fill(name)));
    const classTeacher = {}; // keep the same teacher for a subject within a class
    let idx = 0;
    for (const day of SCHOOL_DAYS) {
      for (const { number: period } of PERIODS) {
        const subject = subjectByName[lessons[idx++]];
        const free = (t) => !busy.has(`${t.user_id}:${day}:${period}`) && load[t.user_id] < TEACHING_LOAD_CAP;
        let teacher = classTeacher[subject.subject_id];
        if (!teacher || !free(teacher)) {
          const qualified = teachers.filter((t) => t.subjects.some((s) => s.subject_id === subject.subject_id) && free(t));
          const gradeMatch = qualified.filter((t) => t.grades_taught.includes(String(cls.grade)));
          const pool = gradeMatch.length ? gradeMatch : qualified;
          teacher = pool.sort((a, b) => load[a.user_id] - load[b.user_id])[0];
          if (teacher && !classTeacher[subject.subject_id]) classTeacher[subject.subject_id] = teacher;
        }
        if (!teacher) continue; // no one free: slot stays empty (shows as "Free")
        busy.add(`${teacher.user_id}:${day}:${period}`);
        load[teacher.user_id] += 1;
        timetable.push({
          entry_id: timetable.length + 1,
          day_of_week: day,
          period,
          user_id: teacher.user_id,
          subject_id: subject.subject_id,
          class_id: cls.class_id,
        });
      }
    }
  }

  // Attendance + relief history for the last four weeks plus the current week
  // so far (the Reports screen, SRSL-72, needs a month of data).
  // The latest school day uses fixed absences (like the designs); earlier days
  // pick absent teachers at random, more on Mondays and fewer on Fridays so the
  // weekday chart has a realistic shape. Every lesson an absent teacher misses
  // is covered by a free colleague who is under the weekly relief cap.
  const schoolDay = lastSchoolDay(referenceDate);
  const weekStart = startOfWeek(schoolDay);
  const FIXED_LEAVE = {
    3: ATTENDANCE_STATUS.ABSENT,
    5: ATTENDANCE_STATUS.MORNING_HALF,
    10: ATTENDANCE_STATUS.ABSENT,
    17: ATTENDANCE_STATUS.AFTERNOON_HALF,
  };
  const missedPeriods = {
    [ATTENDANCE_STATUS.ABSENT]: [1, 2, 3, 4, 5, 6, 7, 8],
    [ATTENDANCE_STATUS.MORNING_HALF]: [1, 2, 3, 4],
    [ATTENDANCE_STATUS.AFTERNOON_HALF]: [5, 6, 7, 8],
  };
  const attendances = [];
  const reliefs = [];
  const ABSENCES_BY_DAY = { Monday: 5, Tuesday: 3, Wednesday: 3, Thursday: 2, Friday: 2 };
  const historyStart = addDays(weekStart, -28);
  let weeklyCount = {};
  const reliefBusy = new Set(); // "user:date:period" for relief cover already given

  for (let date = new Date(historyStart); date <= schoolDay; date = addDays(date, 1)) {
    if (!isSchoolDay(date)) continue;
    const day = dayName(date);
    if (day === 'Monday') weeklyCount = Object.fromEntries(teachers.map((t) => [t.user_id, 0]));
    const isLatest = date.getTime() === schoolDay.getTime();
    let leave = FIXED_LEAVE;
    if (!isLatest) {
      leave = {};
      const count = ABSENCES_BY_DAY[day] + (rand() < 0.5 ? 0 : 1);
      shuffle(teachers).slice(0, count).forEach((t) => { leave[t.user_id] = ATTENDANCE_STATUS.ABSENT; });
    }
    for (const t of teachers) {
      const status = leave[t.user_id] ?? ATTENDANCE_STATUS.PRESENT;
      // Earlier days only keep the leave records; the latest day has the full roll call.
      if (!isLatest && status === ATTENDANCE_STATUS.PRESENT) continue;
      const attendance = { attendance_id: attendances.length + 1, date: date.toISOString(), status, user_id: t.user_id };
      attendances.push(attendance);
      if (status === ATTENDANCE_STATUS.PRESENT) continue;

      const missed = timetable.filter(
        (e) => e.user_id === t.user_id && e.day_of_week === day && missedPeriods[status].includes(e.period),
      );
      missed.forEach((entry, i) => {
        // On the latest day, leave every other lesson PENDING: those are what the
        // Relief Assignment screens (SRSL-59) still have to cover.
        if (isLatest && i % 2 === 1) {
          reliefs.push({
            relief_id: reliefs.length + 1, date: date.toISOString(), period: entry.period, score: 0,
            status: 'PENDING', attendance_id: attendance.attendance_id, entry_id: entry.entry_id, user_id: null,
          });
          return;
        }
        const candidates = teachers.filter(
          (c) => !leave[c.user_id] && weeklyCount[c.user_id] < RELIEF_WEEKLY_CAP && !busy.has(`${c.user_id}:${day}:${entry.period}`) &&
            !reliefBusy.has(`${c.user_id}:${date.toISOString()}:${entry.period}`),
        );
        if (!candidates.length) return;
        const cover = candidates[Math.floor(rand() * candidates.length)];
        reliefBusy.add(`${cover.user_id}:${date.toISOString()}:${entry.period}`);
        weeklyCount[cover.user_id] += 1;
        reliefs.push({
          relief_id: reliefs.length + 1,
          date: date.toISOString(),
          period: entry.period,
          score: Math.round((0.6 + rand() * 0.35) * 100) / 100,
          status: 'ASSIGNED',
          attendance_id: attendance.attendance_id,
          entry_id: entry.entry_id,
          user_id: cover.user_id,
        });
      });
    }
  }

  return { subjects, classes, teachers, timetable, attendances, reliefs };
}
