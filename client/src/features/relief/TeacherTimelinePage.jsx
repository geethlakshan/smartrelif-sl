
import { useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { PERIODS, RELIEF_WEEKLY_CAP } from '../../constants/schedule';
import { useReliefDay } from './useReliefDay';
import WorkloadBar from '../../components/ui/WorkloadBar';

const STATUS_STYLES = {
  ASSIGNED: 'bg-blue-100 text-blue-800',
  COMPLETED: 'bg-green-100 text-green-800',
  PENDING: 'bg-orange-100 text-orange-800',
  OVERDUE: 'bg-red-100 text-red-800',
};

function getStatus(relief) {
  if (!relief) return 'FREE';
  return String(relief.status || 'PENDING').toUpperCase();
}

function getNote(relief) {
  return (
    relief?.lesson_handover_notes ||
    relief?.handover_notes ||
    relief?.notes ||
    'No handover note provided.'
  );
}

export default function TeacherTimelinePage() {
  const { data, items, loading, error, date } = useReliefDay();
  const [activeTab, setActiveTab] = useState('today');

  // Signed-in user comes from AppLayout (loaded from /api/auth/me).
  const { user = {} } = useOutletContext() ?? {};

  const userId = user.user_id ?? user.userId ?? user.id;

  const myItems = useMemo(
    () => items.filter((item) => item.relief?.user_id === userId),
    [items, userId]
  );

  const weeklyCount = useMemo(() => {
    const weeklyReliefs = data?.reliefs;
    if (Array.isArray(weeklyReliefs)) {
      return weeklyReliefs.filter(
        (relief) =>
          relief.user_id === userId &&
          ['ASSIGNED', 'COMPLETED'].includes(
            String(relief.status).toUpperCase()
          )
      ).length;
    }

    return myItems.filter((item) =>
      ['ASSIGNED', 'COMPLETED'].includes(
        String(item.relief?.status).toUpperCase()
      )
    ).length;
  }, [data, userId, myItems]);

  const periods = PERIODS.map((period) => ({
    ...period,
    item: myItems.find(
      (item) => Number(item.relief?.period) === period.number
    ),
  }));

  if (loading) {
    return <div className="p-6 text-slate-600">Loading your relief timetable...</div>;
  }

  if (error) {
    return <div className="p-6 text-red-600">Unable to load your timetable. Please refresh.</div>;
  }

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
      <header>
        <p className="text-sm text-slate-500">Teacher Dashboard</p>
        <h1 className="text-2xl font-bold text-slate-900">My Relief Timeline</h1>
        <p className="mt-1 text-sm text-slate-500">
          {date.toLocaleDateString('en', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          })}
        </p>
      </header>

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-slate-900">Weekly Relief Workload</h2>
            <p className="text-sm text-slate-500">
              {weeklyCount} of {RELIEF_WEEKLY_CAP} Covered
            </p>
          </div>
          <span className="text-xl font-bold text-slate-800">
            {weeklyCount}/{RELIEF_WEEKLY_CAP}
          </span>
        </div>
        <WorkloadBar count={weeklyCount} />
      </section>

      <nav className="flex gap-2 border-b border-slate-200">
        <button
          onClick={() => setActiveTab('today')}
          className={`px-4 py-2 text-sm font-semibold ${
            activeTab === 'today'
              ? 'border-b-2 border-blue-600 text-blue-700'
              : 'text-slate-500'
          }`}
        >
          Today
        </button>
        <button
          onClick={() => setActiveTab('profile')}
          className={`px-4 py-2 text-sm font-semibold ${
            activeTab === 'profile'
              ? 'border-b-2 border-blue-600 text-blue-700'
              : 'text-slate-500'
          }`}
        >
          Profile Accountability
        </button>
      </nav>

      {activeTab === 'today' ? (
        <section>
          <h2 className="mb-4 text-lg font-bold text-slate-900">
            Period Timeline
          </h2>

          <div className="space-y-3">
            {periods.map(({ number, start, end, item }) => {
              const relief = item?.relief;
              const status = getStatus(relief);
              const style = STATUS_STYLES[status] || 'bg-slate-100 text-slate-700';

              return (
                <article
                  key={number}
                  className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-bold text-slate-900">
                        Period {number}
                      </p>
                      <p className="text-sm text-slate-500">
                        {start} – {end}
                      </p>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${style}`}>
                      {status === 'FREE' ? 'No Relief' : status}
                    </span>
                  </div>

                  {item ? (
                    <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                      <p className="text-sm text-slate-700">
                        <strong>Class:</strong>{' '}
                        {item.cls?.grade
                          ? `Grade ${item.cls.grade} ${item.cls?.section || ''}`
                          : 'Class details unavailable'}
                      </p>
                      <p className="text-sm text-slate-700">
                        <strong>Subject:</strong>{' '}
                        {item.subject?.name || item.subject?.subject_name || 'Not available'}
                      </p>
                      <p className="text-sm text-slate-700">
                        <strong>Absent Teacher:</strong>{' '}
                        {item.absentTeacher?.name || 'Not available'}
                      </p>
                      <div className="rounded-lg bg-slate-50 p-3">
                        <p className="text-xs font-semibold text-slate-600">
                          Lesson Handover Notes
                        </p>
                        <p className="mt-1 text-sm text-slate-700">
                          {getNote(relief)}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-3 text-sm text-slate-500">
                      No relief assigned for this period.
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      ) : (
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Profile Accountability</h2>
          <p className="mt-1 text-sm text-slate-500">
            Your relief duty summary
          </p>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-slate-50 p-4">
              <p className="text-sm text-slate-500">Today's Duties</p>
              <p className="mt-1 text-2xl font-bold">{myItems.length}</p>
            </div>
            <div className="rounded-lg bg-slate-50 p-4">
              <p className="text-sm text-slate-500">This Week</p>
              <p className="mt-1 text-2xl font-bold">{weeklyCount}</p>
            </div>
            <div className="rounded-lg bg-slate-50 p-4">
              <p className="text-sm text-slate-500">Accepted / Assigned</p>
              <p className="mt-1 text-2xl font-bold">
                {myItems.filter((item) =>
                  ['ASSIGNED', 'COMPLETED'].includes(
                    String(item.relief?.status).toUpperCase()
                  )
                ).length}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-4">
              <p className="text-sm text-slate-500">Remaining Weekly Quota</p>
              <p className="mt-1 text-2xl font-bold">
                {Math.max(0, RELIEF_WEEKLY_CAP - weeklyCount)}
              </p>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
