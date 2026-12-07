/**
 * Master data (teachers, subjects, classes, timetable) for SRSL-37.
 *
 * Screens call these functions and never know whether the data came from the
 * real API or from the sample data. When the backend CRUD endpoints (SRSL-36)
 * are ready, set VITE_USE_MOCKS=false and nothing in the UI has to change.
 *
 * Endpoints the frontend expects (agreed contract for the backend team):
 *   GET  /api/teachers            -> { success, teachers: User[] }   (include subjects, attendances)
 *   POST /api/teachers            -> { success, teacher }
 *   PUT  /api/teachers/:id        -> { success, teacher }
 *   GET  /api/subjects            -> { success, subjects: Subject[] }
 *   POST /api/subjects, PUT /api/subjects/:id
 *   GET  /api/classes             -> { success, classes: Class[] }
 *   POST /api/classes,  PUT /api/classes/:id
 *   GET  /api/timetable           -> { success, entries: Timetable[] }
 *   GET  /api/reliefs?from=&to=   -> { success, reliefs: Relief[] }
 */
import { api, USE_MOCKS } from './api';
import { db, delay, clone } from './mockStore';
import { toISODate } from '../utils/dates';

export { resetMockDatabase } from './mockStore';

function withTeacherRelations(teacher) {
  const { attendances } = db();
  return {
    ...teacher,
    attendances: attendances.filter((a) => a.user_id === teacher.user_id),
  };
}

// ---------- Teachers ----------

export async function getTeachers() {
  if (!USE_MOCKS) return (await api.get('/api/teachers')).teachers;
  await delay();
  return clone(db().teachers.map(withTeacherRelations));
}

function teacherFromForm(values) {
  const { subjects } = db();
  return {
    full_name: values.full_name.trim(),
    email: values.email.trim().toLowerCase(),
    grades_taught: [...values.grades_taught].map(String).sort((a, b) => a - b),
    subjects: subjects.filter((s) => values.subject_ids.includes(s.subject_id)),
  };
}

/** values: { full_name, email, password, grades_taught: string[], subject_ids: number[] } */
export async function createTeacher(values) {
  if (!USE_MOCKS) return (await api.post('/api/teachers', values)).teacher;
  await delay();
  const teachers = db().teachers;
  const teacher = {
    user_id: Math.max(1, ...teachers.map((t) => t.user_id)) + 1,
    role: { role_name: 'TEACHER' },
    created_at: new Date().toISOString(),
    ...teacherFromForm(values),
  };
  teachers.push(teacher);
  return clone(withTeacherRelations(teacher));
}

export async function updateTeacher(userId, values) {
  if (!USE_MOCKS) return (await api.put(`/api/teachers/${userId}`, values)).teacher;
  await delay();
  const teacher = db().teachers.find((t) => t.user_id === userId);
  if (!teacher) throw new Error('Teacher not found.');
  Object.assign(teacher, teacherFromForm(values));
  return clone(withTeacherRelations(teacher));
}

// ---------- Subjects ----------

export async function getSubjects() {
  if (!USE_MOCKS) return (await api.get('/api/subjects')).subjects;
  await delay();
  return clone(db().subjects);
}

export async function saveSubject(values, subjectId) {
  const body = { subject_name: values.subject_name.trim(), subject_group: values.subject_group.trim() };
  if (!USE_MOCKS) {
    const res = subjectId
      ? await api.put(`/api/subjects/${subjectId}`, body)
      : await api.post('/api/subjects', body);
    return res.subject;
  }
  await delay();
  const { subjects } = db();
  if (subjectId) {
    const subject = subjects.find((s) => s.subject_id === subjectId);
    Object.assign(subject, body);
    // keep the copies embedded in teachers in sync, as a relational DB would
    db().teachers.forEach((t) => t.subjects.forEach((s) => s.subject_id === subjectId && Object.assign(s, body)));
    return clone(subject);
  }
  const subject = { subject_id: Math.max(0, ...subjects.map((s) => s.subject_id)) + 1, ...body };
  subjects.push(subject);
  return clone(subject);
}

// ---------- Classes ----------

export async function getClasses() {
  if (!USE_MOCKS) return (await api.get('/api/classes')).classes;
  await delay();
  return clone(db().classes);
}

export async function saveClass(values, classId) {
  const body = { grade: Number(values.grade), section: values.section.trim().toUpperCase() };
  if (!USE_MOCKS) {
    const res = classId ? await api.put(`/api/classes/${classId}`, body) : await api.post('/api/classes', body);
    return res.class;
  }
  await delay();
  const { classes } = db();
  if (classId) {
    const cls = classes.find((c) => c.class_id === classId);
    Object.assign(cls, body);
    return clone(cls);
  }
  const cls = { class_id: Math.max(0, ...classes.map((c) => c.class_id)) + 1, ...body };
  classes.push(cls);
  return clone(cls);
}

// ---------- Timetable & reliefs ----------

export async function getTimetable() {
  if (!USE_MOCKS) return (await api.get('/api/timetable')).entries;
  await delay();
  return clone(db().timetable);
}

export async function uploadTimetable(file) {
  if (USE_MOCKS) throw new Error('Connect the app to the backend to import a timetable.');
  const body = new FormData();
  body.append('file', file);
  return api.post('/api/timetable/import', body);
}

/** Relief duties between two dates (inclusive start, exclusive end). */
export async function getReliefs(from, to) {
  if (!USE_MOCKS) {
    const qs = new URLSearchParams({ from: toISODate(from), to: toISODate(to) });
    return (await api.get(`/api/reliefs?${qs}`)).reliefs;
  }
  await delay();
  return clone(db().reliefs.filter((r) => new Date(r.date) >= from && new Date(r.date) < to));
}

/**
 * Everything the School Data Management and Master Timetable screens need,
 * fetched in parallel. Promise.all runs the requests at the same time, so the
 * page waits for the slowest one instead of the sum of all of them.
 */
export async function getMasterData(weekStart, weekEnd) {
  const [teachers, subjects, classes, timetable, reliefs] = await Promise.all([
    getTeachers(), getSubjects(), getClasses(), getTimetable(), getReliefs(weekStart, weekEnd),
  ]);
  return { teachers, subjects, classes, timetable, reliefs };
}
