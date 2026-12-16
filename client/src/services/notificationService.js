import { api, USE_MOCKS } from './api';
import { delay, clone } from './mockStore';

const READ_STORAGE_KEY = 'srsl_read_notification_ids';

const SAMPLE_NOTIFICATIONS = [
  {
    notificationId: 'mock-101',
    type: 'RELIEF_ASSIGNMENT',
    status: 'ASSIGNED',
    date: new Date().toISOString(),
    period: 3,
    className: 'Grade 10B',
    subjectName: 'Mathematics',
    absentTeacher: 'Mr. W. K. Perera',
    assignedTo: 'Ms. N. Silva',
    suitabilityScore: 92,
    title: 'Relief Duty: Grade 10B (Mathematics)',
    message:
      'You have been assigned to cover Mr. W. K. Perera’s Period 3 (Mathematics) for Grade 10B.',
  },
  {
    notificationId: 'mock-102',
    type: 'RELIEF_ASSIGNMENT',
    status: 'ASSIGNED',
    date: new Date(Date.now() - 86400000).toISOString(),
    period: 5,
    className: 'Grade 8A',
    subjectName: 'Science',
    absentTeacher: 'Mrs. K. L. Fernando',
    assignedTo: 'Ms. N. Silva',
    suitabilityScore: 88,
    title: 'Relief Duty: Grade 8A (Science)',
    message:
      'You have been assigned to cover Mrs. K. L. Fernando’s Period 5 (Science) for Grade 8A.',
  },
];

const readKey = (userId) => userId == null ? READ_STORAGE_KEY : `${READ_STORAGE_KEY}:${userId}`;

export function getReadNotificationIds(userId) {
  try {
    const raw = localStorage.getItem(readKey(userId));
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

export function markNotificationRead(id, userId) {
  return markAllNotificationsRead([id], userId);
}

export function markAllNotificationsRead(ids = [], userId) {
  const readSet = getReadNotificationIds(userId);
  ids.forEach((id) => readSet.add(String(id)));
  try {
    localStorage.setItem(readKey(userId), JSON.stringify([...readSet]));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
  return readSet;
}

export async function fetchNotifications({ signal } = {}) {
  if (USE_MOCKS) {
    await delay(180);
    return clone(SAMPLE_NOTIFICATIONS);
  }

  const data = await api.get('/api/notifications', { signal });
  return Array.isArray(data.notifications) ? data.notifications : [];
}

export async function respondToRelief(reliefId, decision, evidence, reason = '') {
  const path = `/api/relief/${reliefId}/response`;
  if (decision === 'REJECTED') {
    const form = new FormData();
    form.append('decision', decision);
    if (reason) form.append('reason', reason);
    form.append('evidence', evidence);
    return api.post(path, form);
  }
  return api.post(path, { decision });
}
