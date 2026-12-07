/**
 * Relief assignment (SRSL-59 frontend; backend SRSL-56/58/62/63).
 *
 * Expected endpoints:
 *   GET  /api/relief/pending?date=YYYY-MM-DD    -> { success, reliefs: Relief[] } (with timetable, attendance)
 *   GET  /api/relief/:id/candidates             -> { success, candidates: [{ teacher, total, breakdown, weeklyReliefs }] }
 *   POST /api/relief/assign  { relief_id, user_id } -> { success, relief }
 */
import { api, USE_MOCKS } from './api';
import { db, delay, clone } from './mockStore';
import { getMasterData } from './masterDataService';
import { addDays, dayName, isSameDay, startOfWeek, toISODate } from '../utils/dates';
import { rankCandidates } from '../utils/reliefScoring';

/** All reliefs (pending and assigned) for one day, plus what the screens need to describe them. */
export async function getReliefDay(date) {
  if (!USE_MOCKS) {
    const iso = toISODate(date);
    const [day, master] = await Promise.all([
      api.get(`/api/relief/pending?date=${iso}`),
      getMasterData(startOfWeek(date), addDays(startOfWeek(date), 7)),
    ]);
    return { ...master, dayReliefs: day.reliefs, attendances: day.attendances ?? [] };
  }
  await delay();
  const s = db();
  return clone({
    teachers: s.teachers,
    subjects: s.subjects,
    classes: s.classes,
    timetable: s.timetable,
    attendances: s.attendances.filter((a) => isSameDay(a.date, date)),
    reliefs: s.reliefs.filter((r) => new Date(r.date) >= startOfWeek(date) && new Date(r.date) < addDays(startOfWeek(date), 7)),
    dayReliefs: s.reliefs.filter((r) => isSameDay(r.date, date)),
  });
}

export async function getCandidates(reliefId) {
  if (!USE_MOCKS) return (await api.get(`/api/relief/${reliefId}/candidates`)).candidates;
  await delay(300);
  const s = db();
  const relief = s.reliefs.find((r) => r.relief_id === reliefId);
  if (!relief) throw new Error('This relief request no longer exists.');
  const entry = s.timetable.find((e) => e.entry_id === relief.entry_id);
  const date = new Date(relief.date);
  const weekStart = startOfWeek(date);
  return clone(rankCandidates({
    teachers: s.teachers,
    entry,
    cls: s.classes.find((c) => c.class_id === entry.class_id),
    date,
    day: dayName(date),
    timetable: s.timetable,
    attendances: s.attendances.filter((a) => isSameDay(a.date, date)),
    reliefs: s.reliefs.filter((r) => r.user_id && new Date(r.date) >= weekStart && new Date(r.date) < addDays(weekStart, 7)),
    weekStart,
  }));
}

export async function assignRelief(reliefId, userId, score) {
  if (!USE_MOCKS) return (await api.post('/api/relief/assign', { relief_id: reliefId, user_id: userId })).relief;
  await delay(400);
  const relief = db().reliefs.find((r) => r.relief_id === reliefId);
  if (!relief) throw new Error('This relief request no longer exists.');
  if (relief.status === 'ASSIGNED') throw new Error('This period was already assigned by someone else. Refresh to see the latest queue.');
  Object.assign(relief, { status: 'ASSIGNED', user_id: userId, score: score / 100 });
  return clone(relief);
}
