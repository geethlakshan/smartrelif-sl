import { Link } from 'react-router-dom';
import { CalendarDays, Pencil, RefreshCcwDot, ShieldCheck } from 'lucide-react';
import Drawer from '../../components/ui/Drawer';
import Avatar from '../../components/ui/Avatar';
import Button from '../../components/ui/Button';
import StatusBadge from '../../components/ui/StatusBadge';
import WorkloadBar from '../../components/ui/WorkloadBar';
import { PERIODS, RELIEF_WEEKLY_CAP } from '../../constants/schedule';
import { classLabel } from '../../utils/timetable';
import { dayName, formatShortDate, isSameDay } from '../../utils/dates';

/**
 * SRSL-98: Staff Inspector slide-over. Shows one teacher's details, their
 * schedule for the current school day (teaching / relief / free), and this
 * week's relief log, without leaving the registry.
 */
export default function StaffInspector({ teacher, timetable, reliefs, classes, subjects, teachers, schoolDay, onClose, onEdit }) {
  if (!teacher) return null;

  const classById = Object.fromEntries(classes.map((c) => [c.class_id, c]));
  const subjectById = Object.fromEntries(subjects.map((s) => [s.subject_id, s]));
  const teacherById = Object.fromEntries(teachers.map((t) => [t.user_id, t]));
  const entryById = Object.fromEntries(timetable.map((e) => [e.entry_id, e]));
  const today = dayName(schoolDay);

  // Build the 8 period tiles for today: relief duty beats regular teaching beats free.
  const todaysReliefs = reliefs.filter((r) => r.user_id === teacher.user_id && isSameDay(r.date, schoolDay));
  const slots = PERIODS.map(({ number }) => {
    const relief = todaysReliefs.find((r) => r.period === number);
    if (relief) return { number, kind: 'relief', cls: classById[entryById[relief.entry_id]?.class_id] };
    const entry = timetable.find((e) => e.user_id === teacher.user_id && e.day_of_week === today && e.period === number);
    if (entry) return { number, kind: 'teaching', cls: classById[entry.class_id] };
    return { number, kind: 'free' };
  });
  const teachingCount = slots.filter((s) => s.kind !== 'free').length;

  const tileStyle = {
    teaching: 'bg-slate-50 text-slate-700',
    relief: 'bg-primary-100 text-primary-800 ring-1 ring-primary-300',
    free: 'bg-primary-50 text-primary-600',
  };

  const reliefLog = [...teacher.weeklyReliefs].sort((a, b) => new Date(b.date) - new Date(a.date));

  return (
    <Drawer
      open
      onClose={onClose}
      title="Staff Inspector"
      badge={<span className="rounded-full bg-primary-50 px-2.5 py-1 text-xs font-semibold text-primary-700">Live Focus</span>}
    >
      <div className="flex items-center gap-4">
        <Avatar name={teacher.full_name} size="lg" highlighted />
        <div className="min-w-0">
          <p className="text-lg font-semibold text-slate-900">{teacher.full_name}</p>
          <p className="text-sm font-medium text-primary-600">{teacher.department} • {teacher.subjects.map((s) => s.subject_name).join(', ')}</p>
          <div className="mt-1"><StatusBadge status={teacher.status} /></div>
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 text-sm">
        <div><dt className="text-xs text-slate-500">Staff ID</dt><dd className="font-medium">#{teacher.user_id}</dd></div>
        <div><dt className="text-xs text-slate-500">Grades</dt><dd className="font-medium">{teacher.grades_taught.join(', ')}</dd></div>
        <div className="col-span-2"><dt className="text-xs text-slate-500">Official Email</dt><dd className="break-all font-medium">{teacher.email}</dd></div>
        <div><dt className="text-xs text-slate-500">Teaching Load</dt><dd className="font-medium">{teacher.teachingLoad} / {teacher.teachingLoadCap} pds</dd></div>
        <div><dt className="text-xs text-slate-500">Relief This Week</dt><dd className="mt-1"><WorkloadBar count={teacher.reliefCount} compact /></dd></div>
      </dl>

      <section className="mt-5" aria-labelledby="today-schedule">
        <div className="mb-2 flex items-center justify-between">
          <h3 id="today-schedule" className="text-sm font-semibold text-slate-900">Schedule ({today}, {formatShortDate(schoolDay)})</h3>
          <span className="text-xs font-medium text-primary-600">{teachingCount} Teaching • {8 - teachingCount} Free</span>
        </div>
        <ol className="grid grid-cols-4 gap-2">
          {slots.map((s) => (
            <li key={s.number} className={`rounded-lg px-2 py-2.5 text-center text-xs ${tileStyle[s.kind]}`}>
              <p className="text-slate-500">P{s.number}{s.kind === 'relief' && ' (Relief)'}</p>
              <p className="mt-0.5 text-sm font-semibold">{s.kind === 'free' ? 'Free' : classLabel(s.cls)}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-5" aria-labelledby="relief-log">
        <div className="mb-2 flex items-center justify-between">
          <h3 id="relief-log" className="text-sm font-semibold text-slate-900">Assigned Relief Log (this week)</h3>
          <span className="text-xs text-slate-500">{reliefLog.length} Duties Logged</span>
        </div>
        {reliefLog.length === 0 ? (
          <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-500">No relief duties this week. This teacher is in the standby pool.</p>
        ) : (
          <ul className="space-y-2">
            {reliefLog.map((r) => {
              const entry = entryById[r.entry_id];
              const isToday = isSameDay(r.date, schoolDay);
              return (
                <li key={r.relief_id} className={`rounded-lg p-3 text-sm ${isToday ? 'bg-primary-50' : 'bg-slate-50'}`}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-primary-700">{dayName(new Date(r.date)).slice(0, 3)} {formatShortDate(r.date)} • Period {r.period}</p>
                    <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-600">{isToday ? 'Active today' : 'Completed'}</span>
                  </div>
                  <p className="mt-1 font-medium text-slate-800">
                    Grade {classLabel(classById[entry?.class_id])} {subjectById[entry?.subject_id]?.subject_name}
                    {entry && <span className="font-normal text-slate-600"> (covering for {teacherById[entry.user_id]?.full_name ?? 'a colleague'})</span>}
                  </p>
                  <p className="text-xs text-slate-500">Ref: #RLF-{new Date(r.date).getFullYear()}-{String(r.relief_id).padStart(3, '0')}</p>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className="mt-5 flex gap-2 rounded-xl bg-primary-50 p-3 text-xs text-slate-700">
        <ShieldCheck className="h-4 w-4 shrink-0 text-primary-600" aria-hidden="true" />
        <p><span className="font-semibold">MoE Circular ED/01/2024:</span> relief is capped at {RELIEF_WEEKLY_CAP} periods per week for each educator.</p>
      </div>

      <div className="mt-5 space-y-2">
        <Link
          to={`/registry/teachers/${teacher.user_id}/workload`}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-primary-200 bg-primary-50/60 px-4 py-2 text-sm font-semibold text-primary-700 hover:bg-primary-50"
        >
          View Full Workload &amp; Weekly Matrix
        </Link>
        <Link
          to={`/relief?teacherId=${teacher.user_id}`}
          className={`flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold ${
            teacher.reliefLevel === 'at-cap' ? 'pointer-events-none bg-slate-200 text-slate-500' : 'bg-primary-600 text-white hover:bg-primary-700'
          }`}
          aria-disabled={teacher.reliefLevel === 'at-cap'}
        >
          <RefreshCcwDot className="h-4 w-4" aria-hidden="true" />
          {teacher.reliefLevel === 'at-cap' ? 'Weekly relief cap reached' : 'Assign Direct Relief Duty'}
        </Link>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" icon={Pencil} onClick={() => onEdit(teacher)}>Edit Profile</Button>
          <Link to={`/timetable?view=teacher&teacherId=${teacher.user_id}`} className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            <CalendarDays className="h-4 w-4" aria-hidden="true" /> Full Timetable
          </Link>
        </div>
      </div>
    </Drawer>
  );
}
