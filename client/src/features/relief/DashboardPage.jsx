import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ClipboardCheck, Scale, UserCheck, UserX, Users } from 'lucide-react';
import PageHeader from '../../components/layout/PageHeader';
import StatCard from '../../components/ui/StatCard';
import Avatar from '../../components/ui/Avatar';
import { ErrorState, LoadingState } from '../../components/ui/States';
import { ATTENDANCE_STATUS, RELIEF_WEEKLY_CAP } from '../../constants/schedule';
import { formatLongDate, toISODate } from '../../utils/dates';
import PendingReliefWidget from './PendingReliefWidget';
import { useReliefDay } from './useReliefDay';

/**
 * Admin Dashboard: today at a glance, with the Pending Relief Assignments
 * widget (SRSL-60) as its main block. "Find Relief" jumps to the Relief
 * Assignments page with that lesson already open.
 */
export default function DashboardPage() {
  const navigate = useNavigate();
  const { data, error, loading, reload, items, date } = useReliefDay();

  const stats = useMemo(() => {
    if (!data) return null;
    const statuses = data.attendances.map((a) => a.status);
    const present = statuses.filter((s) => s === ATTENDANCE_STATUS.PRESENT).length;
    const absent = statuses.filter((s) => s === ATTENDANCE_STATUS.ABSENT).length;
    const half = statuses.filter((s) => s === ATTENDANCE_STATUS.MORNING_HALF || s === ATTENDANCE_STATUS.AFTERNOON_HALF).length;
    const assigned = items.filter((i) => i.relief.status === 'ASSIGNED').length;
    const weekly = Object.fromEntries(data.teachers.map((t) => [t.user_id, 0]));
    data.reliefs.forEach((r) => { if (r.user_id in weekly) weekly[r.user_id] += 1; });
    const absentIds = new Set(data.attendances.filter((a) => a.status !== ATTENDANCE_STATUS.PRESENT).map((a) => a.user_id));
    const lightest = data.teachers
      .filter((t) => !absentIds.has(t.user_id))
      .sort((a, b) => weekly[a.user_id] - weekly[b.user_id] || a.full_name.localeCompare(b.full_name))
      .slice(0, 4)
      .map((t) => ({ teacher: t, count: weekly[t.user_id] }));
    return { total: data.teachers.length, present, absent, half, assigned, totalReliefs: items.length, lightest };
  }, [data, items]);

  const pending = items.filter((i) => i.relief.status === 'PENDING');
  const urgent = pending.filter((i) => i.priority === 'urgent' || i.priority === 'overdue').length;
  const pct = stats?.totalReliefs ? Math.round((stats.assigned / stats.totalReliefs) * 100) : 100;

  return (
    <>
      <PageHeader title="Dashboard" description={`${formatLongDate(date)} • Live timetable audit`} />

      {loading && !data && <LoadingState label="Loading today’s overview…" />}
      {error && <ErrorState error={error} onRetry={reload} />}

      {stats && (
        <>
          {pending.length > 0 && (
            <div className="mb-6 flex flex-wrap items-center gap-4 rounded-2xl border-l-4 border-primary-600 bg-white p-5 shadow-sm">
              <div className="min-w-0 flex-1">
                <p className="text-lg font-semibold text-slate-900">{pending.length} Relief Assignment{pending.length === 1 ? '' : 's'} Need Attention</p>
                <p className="text-sm text-slate-600">{stats.absent + stats.half} staff absences are affecting {stats.totalReliefs} teaching periods. Ranked substitutes are ready.</p>
              </div>
              <Link to={`/relief?date=${toISODate(date)}`} className="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-700">
                Review Assignments <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          )}

          <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Total Teaching Staff" value={stats.total} icon={Users} hint="All cadres active" />
            <StatCard label="Present Today" value={stats.present} suffix={`${Math.round((stats.present / stats.total) * 1000) / 10}%`} icon={UserCheck} />
            <StatCard label="Absent / Half-Day" value={stats.absent + stats.half} icon={UserX} tone={stats.absent + stats.half ? 'danger' : 'default'} hint={`${stats.absent} full absent, ${stats.half} half-day`} />
            <StatCard label="Relief Duties Assigned" value={`${stats.assigned} / ${stats.totalReliefs}`} suffix={`${pct}% done`} icon={ClipboardCheck} hint={`${pending.length} pending`} />
          </div>

          <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
            <section className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm" aria-labelledby="pending-title">
              <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4">
                <div>
                  <h2 id="pending-title" className="flex items-center gap-2 text-lg font-semibold text-slate-900">
                    Pending Relief Assignments
                    {urgent > 0 && <span className="rounded-md bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">{urgent} Urgent</span>}
                  </h2>
                  <p className="text-sm text-slate-500">Ordered by period, earliest first, so the next deadline is always on top.</p>
                </div>
              </div>
              <PendingReliefWidget
                compact
                items={pending.slice(0, 6)}
                onFindRelief={(item) => navigate(`/relief?date=${toISODate(date)}&entryId=${item.entry.entry_id}`)}
              />
              {pending.length > 6 && (
                <Link to={`/relief?date=${toISODate(date)}`} className="block border-t border-slate-100 px-5 py-3 text-sm font-semibold text-primary-600 hover:bg-slate-50">
                  View all {pending.length} pending →
                </Link>
              )}
            </section>

            <div className="space-y-6">
              <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
                <h2 className="font-semibold text-slate-900">Today’s Coverage Status</h2>
                <div className="mt-3 flex justify-between text-sm"><span className="text-slate-600">Relief coverage</span><span className="font-semibold">{pct}% complete</span></div>
                <div className="mt-1.5 flex h-2 overflow-hidden rounded-full bg-amber-400">
                  <div className="h-full bg-primary-600" style={{ width: `${pct}%` }} />
                </div>
                <p className="mt-2 text-xs text-slate-600"><span className="text-primary-600">●</span> Assigned: {stats.assigned} &nbsp; <span className="text-amber-500">●</span> Pending: {pending.length}</p>
              </section>
              <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
                <h2 className="flex items-center justify-between font-semibold text-slate-900">Fair Workload Snapshot <Scale className="h-4 w-4 text-primary-600" aria-hidden="true" /></h2>
                <p className="text-xs text-slate-500">Present teachers with the lowest relief load this week</p>
                <ol className="mt-3 space-y-2">
                  {stats.lightest.map(({ teacher, count }, i) => (
                    <li key={teacher.user_id} className="flex items-center gap-3 rounded-lg bg-slate-50 px-3 py-2">
                      <span className="text-xs font-semibold text-slate-500">{i + 1}</span>
                      <Avatar name={teacher.full_name} size="sm" />
                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-800">{teacher.full_name}</span>
                      <span className="whitespace-nowrap text-xs font-semibold text-primary-700">{count}/{RELIEF_WEEKLY_CAP}</span>
                    </li>
                  ))}
                </ol>
              </section>
            </div>
          </div>
        </>
      )}
    </>
  );
}
