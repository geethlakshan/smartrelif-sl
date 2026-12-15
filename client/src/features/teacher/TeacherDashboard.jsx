import { ArrowRight, Bell, RefreshCw } from 'lucide-react';
import { Link, Navigate, useOutletContext } from 'react-router-dom';
import PageHeader from '../../components/layout/PageHeader';
import Button from '../../components/ui/Button';
import { ErrorState, LoadingState } from '../../components/ui/States';
import StatusBadge from '../../components/ui/StatusBadge';
import WorkloadBar from '../../components/ui/WorkloadBar';
import { PERIODS, formatTime } from '../../constants/schedule';
import { useAsync } from '../../hooks/useAsync';
import { api } from '../../services/api';
import { formatLongDate } from '../../utils/dates';
import { classLabel } from '../../utils/timetable';

export default function TeacherDashboard() {
  const { user } = useOutletContext();
  return user.role === 'TEACHER' ? <TeacherSchedule /> : <Navigate to="/dashboard" replace />;
}

function TeacherSchedule() {
  const { items } = useOutletContext();
  const { data: schedule, error, loading, reload } = useAsync(async () => (await api.get('/api/teacher/today')).schedule);
  const date = schedule && new Date(`${schedule.date}T00:00:00`);
  const waiting = items?.filter((item) => item.responseStatus === 'AWAITING_RESPONSE').length ?? 0;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="My dashboard" description={date && formatLongDate(date)}
        actions={<Button icon={RefreshCw} variant="outline" onClick={reload} disabled={loading}>Refresh schedule</Button>}
      />
      {waiting > 0 && (
        <Link to="/notifications" className="mb-5 flex min-h-12 items-center gap-3 rounded-xl border border-primary-200 bg-primary-50 p-3 font-medium text-primary-800">
          <Bell className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span className="flex-1">{waiting} relief {waiting === 1 ? 'duty needs' : 'duties need'} your response</span>
          <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
        </Link>
      )}
      {loading && <LoadingState label="Loading your schedule…" />}
      {error && <ErrorState error={error} onRetry={reload} />}
      {schedule && !loading && !error && (
        <>
          <section aria-label="Attendance and relief workload" className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white p-4 shadow-sm">
            <div>
              <h2 className="mb-1 text-sm font-semibold text-slate-800">Attendance</h2>
              <StatusBadge status={schedule.attendanceStatus} />
            </div>
            <div>
              <h2 className="mb-1 text-sm font-semibold text-slate-800">Weekly relief workload</h2>
              <WorkloadBar count={schedule.weeklyReliefs} cap={schedule.weeklyCap} />
            </div>
          </section>
          <h2 className="mb-3 font-semibold text-slate-900">Daily timetable</h2>
          <ol className="space-y-2">
            {PERIODS.map(({ number, start, end }) => {
              const lessons = schedule.lessons.filter((lesson) => lesson.period === number);
              const reliefs = schedule.reliefs.filter((relief) => relief.period === number);
              const onLeave = schedule.unavailablePeriods.includes(number);
              return (
                <li key={number} className={`grid grid-cols-[7rem_minmax(0,1fr)] gap-3 rounded-xl border p-3 ${reliefs.length ? 'border-primary-300 bg-primary-50' : 'border-slate-100 bg-white'}`}>
                  <div>
                    <p className="text-sm font-semibold text-primary-700">Period {number}</p>
                    <p className="mt-1 text-xs text-slate-600">{formatTime(start)} – {formatTime(end)}</p>
                  </div>
                  <div className="space-y-2">
                    {onLeave && <p className="text-sm font-medium text-amber-800">On leave</p>}
                    {reliefs.map((relief) => (
                      <div key={relief.relief_id}>
                        <Lesson lesson={relief.timetable} label="Relief duty" />
                        {relief.responseStatus === 'AWAITING_RESPONSE' && (
                          <Link to="/notifications" className="inline-flex min-h-11 items-center text-xs font-semibold text-primary-700 underline">Respond to duty</Link>
                        )}
                        {relief.responseStatus === 'ACCEPTED' && <p className="mt-1 text-xs font-medium text-green-700">Accepted</p>}
                      </div>
                    ))}
                    {lessons.map((lesson) => <Lesson key={lesson.entry_id} lesson={lesson} label="Regular lesson" />)}
                    {!onLeave && !lessons.length && !reliefs.length && <p className="text-sm text-slate-600">Free period</p>}
                  </div>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </div>
  );
}

function Lesson({ lesson, label }) {
  return (
    <div>
      <p className="text-xs font-semibold text-primary-700">{label}</p>
      <p className="text-sm font-medium text-slate-900">{lesson.subject.subject_name}</p>
      <p className="text-xs text-slate-600">Grade {classLabel(lesson.class_room)}</p>
    </div>
  );
}
