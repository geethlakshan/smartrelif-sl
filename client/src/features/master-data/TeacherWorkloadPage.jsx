import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, Calendar, Clock, ShieldCheck } from 'lucide-react';
import PageHeader from '../../components/layout/PageHeader';
import Avatar from '../../components/ui/Avatar';
import StatusBadge from '../../components/ui/StatusBadge';
import WorkloadBar from '../../components/ui/WorkloadBar';
import { ErrorState, LoadingState } from '../../components/ui/States';
import { useAsync } from '../../hooks/useAsync';
import { getMasterData } from '../../services/masterDataService';
import { PERIODS, RELIEF_WEEKLY_CAP } from '../../constants/schedule';
import { addDays, formatShortDate, isSameDay, lastSchoolDay, startOfWeek } from '../../utils/dates';
import { enrichTeacher } from '../../utils/teacherStats';
import { classLabel } from '../../utils/timetable';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

export default function TeacherWorkloadPage() {
  const { teacherId } = useParams();
  const numericId = Number(teacherId);

  const schoolDay = useMemo(() => lastSchoolDay(), []);
  const weekStart = useMemo(() => startOfWeek(schoolDay), [schoolDay]);

  const { data, error, loading, reload } = useAsync(
    () => getMasterData(weekStart, addDays(weekStart, 7)),
    [weekStart],
  );

  const teacher = useMemo(() => {
    if (!data) return null;
    const raw = data.teachers.find((t) => Number(t.user_id) === numericId);
    if (!raw) return null;
    return enrichTeacher(raw, data.timetable, data.reliefs, weekStart, schoolDay);
  }, [data, numericId, weekStart, schoolDay]);

  const classById = useMemo(
    () => (data ? Object.fromEntries(data.classes.map((c) => [c.class_id, c])) : {}),
    [data],
  );
  const subjectById = useMemo(
    () => (data ? Object.fromEntries(data.subjects.map((s) => [s.subject_id, s])) : {}),
    [data],
  );
  const teacherById = useMemo(
    () => (data ? Object.fromEntries(data.teachers.map((t) => [t.user_id, t])) : {}),
    [data],
  );
  const entryById = useMemo(
    () => (data ? Object.fromEntries(data.timetable.map((e) => [e.entry_id, e])) : {}),
    [data],
  );

  const weeklyGrid = useMemo(() => {
    if (!data || !teacher) return {};
    const grid = {};

    DAYS.forEach((day, idx) => {
      const dateForDay = addDays(weekStart, idx);
      grid[day] = PERIODS.map(({ number }) => {
        const relief = data.reliefs.find(
          (r) => Number(r.user_id) === numericId && r.period === number && isSameDay(r.date, dateForDay),
        );
        if (relief) {
          const entry = entryById[relief.entry_id];
          return {
            period: number,
            kind: 'relief',
            cls: classById[entry?.class_id],
            subject: subjectById[entry?.subject_id],
            coveringFor: teacherById[entry?.user_id],
          };
        }

        const entry = data.timetable.find(
          (e) => Number(e.user_id) === numericId && e.day_of_week === day && e.period === number,
        );
        if (entry) {
          return {
            period: number,
            kind: 'teaching',
            cls: classById[entry.class_id],
            subject: subjectById[entry.subject_id],
          };
        }

        return { period: number, kind: 'free' };
      });
    });

    return grid;
  }, [data, teacher, weekStart, numericId, entryById, classById, subjectById, teacherById]);

  const cellStyle = {
    teaching: 'border-slate-200 bg-slate-50 text-slate-800',
    relief: 'border-primary-300 bg-primary-50 text-primary-900',
    free: 'border-emerald-100 bg-emerald-50/50 text-emerald-700',
  };

  return (
    <div className="space-y-6">
      <div>
        <Link
          to={`/registry/teachers?teacher=${numericId}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary-600 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Teachers Registry
        </Link>
      </div>

      {loading && !data && <LoadingState label="Loading teacher profile & weekly workload…" />}
      {error && <ErrorState error={error} onRetry={reload} />}

      {data && !teacher && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-base font-semibold text-slate-900">Teacher not found</p>
          <p className="mt-1 text-sm text-slate-500">No faculty record matched ID #{teacherId}.</p>
        </div>
      )}

      {data && teacher && (
        <>
          <PageHeader
            breadcrumb={['School Registry', 'Teachers', teacher.full_name]}
            title={`${teacher.full_name} — Workload Profile`}
            description={`Week of ${formatShortDate(weekStart)} to ${formatShortDate(addDays(weekStart, 4))} • ${teacher.department}`}
          />

          {/* Profile & Workload Summary */}
          <div className="grid gap-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm lg:grid-cols-3">
            <div className="flex items-start gap-4 lg:col-span-2">
              <Avatar name={teacher.full_name} size="lg" highlighted />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-bold text-slate-900">{teacher.full_name}</h2>
                  <StatusBadge status={teacher.status} />
                </div>
                <p className="text-sm text-slate-600">{teacher.email} • Staff ID #{teacher.user_id}</p>
                <div className="flex flex-wrap gap-2 pt-1 text-xs">
                  <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                    <BookOpen className="h-3.5 w-3.5 text-primary-600" />
                    {teacher.subjects.map((s) => s.subject_name).join(', ') || 'No subjects assigned'}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                    <Calendar className="h-3.5 w-3.5 text-primary-600" />
                    Grades: {teacher.grades_taught.join(', ') || '—'}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-3 rounded-xl bg-slate-50 p-4">
              <div>
                <p className="text-xs font-medium text-slate-500">Weekly Teaching Load</p>
                <p className="mt-0.5 text-lg font-bold text-slate-900">
                  {teacher.teachingLoad} <span className="text-sm font-normal text-slate-500">/ {teacher.teachingLoadCap} periods</span>
                </p>
              </div>
              <div>
                <p className="mb-1 text-xs font-medium text-slate-500">Weekly Relief Quota</p>
                <WorkloadBar count={teacher.reliefCount} />
              </div>
              <div className="flex items-center gap-1.5 pt-1 text-xs text-slate-600">
                <ShieldCheck className="h-4 w-4 shrink-0 text-primary-600" />
                <span>Cap: {RELIEF_WEEKLY_CAP} relief periods/week</span>
              </div>
            </div>
          </div>

          {/* Weekly Period Matrix */}
          <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-slate-900">Weekly Timetable &amp; Relief Matrix</h3>
                <p className="text-xs text-slate-500">Regular periods, assigned relief duties, and free slots across Mon–Fri.</p>
              </div>
              <div className="flex flex-wrap gap-3 text-xs">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded border border-slate-200 bg-slate-50" /> Teaching
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded border border-primary-300 bg-primary-50" /> Relief Duty
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded border border-emerald-200 bg-emerald-50" /> Free
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-500">
                    <th className="py-2.5 pr-3 font-semibold">Period</th>
                    {DAYS.map((d) => (
                      <th key={d} className="px-2 py-2.5 font-semibold">{d}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {PERIODS.map(({ number, label }) => (
                    <tr key={number}>
                      <td className="py-2 pr-3 font-semibold text-slate-700 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-slate-400" />
                          {label || `P${number}`}
                        </span>
                      </td>
                      {DAYS.map((day) => {
                        const slot = weeklyGrid[day]?.[number - 1] ?? { kind: 'free' };
                        return (
                          <td key={`${day}-${number}`} className="p-1.5 align-top">
                            <div className={`rounded-lg border p-2 ${cellStyle[slot.kind]}`}>
                              {slot.kind === 'free' ? (
                                <p className="font-medium">Free</p>
                              ) : (
                                <>
                                  <p className="font-semibold">
                                    {slot.kind === 'relief' ? 'Relief • ' : ''}
                                    {classLabel(slot.cls) || 'Class'}
                                  </p>
                                  <p className="mt-0.5 truncate opacity-85">
                                    {slot.subject?.subject_name || 'Subject'}
                                  </p>
                                  {slot.kind === 'relief' && slot.coveringFor && (
                                    <p className="mt-0.5 truncate text-[11px] opacity-80">
                                      For {slot.coveringFor.full_name}
                                    </p>
                                  )}
                                </>
                              )}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}