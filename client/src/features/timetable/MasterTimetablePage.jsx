import { useMemo, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Download, FileDown, Printer, ShieldCheck, ShieldAlert, Upload, CalendarDays, Plus } from 'lucide-react';
import PageHeader from '../../components/layout/PageHeader';
import Button from '../../components/ui/Button';
import Select from '../../components/ui/Select';
import SearchInput from '../../components/ui/SearchInput';
import { ErrorState, LoadingState } from '../../components/ui/States';
import { useAsync } from '../../hooks/useAsync';
import { useDebounce } from '../../hooks/useDebounce';
import { getMasterData, removeMasterRecord } from '../../services/masterDataService';
import { PERIODS_PER_WEEK, SCHOOL_DAYS, PERIODS } from '../../constants/schedule';
import { addDays, dayName, formatShortDate, lastSchoolDay, startOfWeek } from '../../utils/dates';
import { buildGrid, classLabel, entriesForClass, entriesForTeacher, findConflicts } from '../../utils/timetable';
import { toCSV, downloadText } from '../../utils/csv';
import TimetableGrid from './TimetableGrid';
import CsvUploadModal from '../../pages/CsvUploadModal';
import LessonFormModal from './LessonFormModal';
import DeleteRecordDialog from '../../components/ui/DeleteRecordDialog';
/**
 * SRSL-99: Master Timetable with Class View / Teacher View toggle.
 * The view, the selected class or teacher, and the week offset live in the URL
 * (?view=teacher&teacherId=7&week=-1), so the Staff Inspector's "Full Timetable"
 * button can deep-link straight to one teacher's week.
 */
export default function MasterTimetablePage() {
  const [params, setParams] = useSearchParams();
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [editor, setEditor] = useState(null);
  const location = useLocation();
  const [importedCount, setImportedCount] = useState(() => location.state?.imported ?? null);
  const [filter, setFilter] = useState('');
  const highlightText = useDebounce(filter.trim().toLowerCase());

  const view = params.get('view') === 'teacher' ? 'teacher' : 'class';
  const weekOffset = Number(params.get('week')) || 0;
  const today = useMemo(() => lastSchoolDay(), []);
  const weekStart = useMemo(() => addDays(startOfWeek(today), weekOffset * 7), [today, weekOffset]);

  const { data, error, loading, reload } = useAsync(
    () => getMasterData(weekStart, addDays(weekStart, 7)),
    [weekStart],
  );

  const update = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v == null || v === '' ? next.delete(k) : next.set(k, String(v))));
    setParams(next);
  };

  const lookups = useMemo(() => data && ({
    subjectById: Object.fromEntries(data.subjects.map((s) => [s.subject_id, s])),
    classById: Object.fromEntries(data.classes.map((c) => [c.class_id, c])),
    teacherById: Object.fromEntries(data.teachers.map((t) => [t.user_id, t])),
  }), [data]);

  const sortedClasses = useMemo(() => (data ? [...data.classes].sort((a, b) => a.grade - b.grade || a.section.localeCompare(b.section)) : []), [data]);
  const sortedTeachers = useMemo(() => (data ? [...data.teachers].sort((a, b) => a.full_name.localeCompare(b.full_name)) : []), [data]);

  const classId = sortedClasses.find((cls) => cls.class_id === Number(params.get('classId')))?.class_id ?? sortedClasses[0]?.class_id;
  const teacherId = sortedTeachers.find((teacher) => teacher.user_id === Number(params.get('teacherId')))?.user_id ?? sortedTeachers[0]?.user_id;
  const canEdit = !loading && !error && Boolean(classId && teacherId && data?.subjects.length);
  const openLesson = (day, period, entry) => setEditor({
    initial: entry ?? { day_of_week: day, period, ...(view === 'class' ? { class_id: classId } : { user_id: teacherId }) },
  });

  const entries = useMemo(() => {
    if (!data) return [];
    return view === 'class' ? entriesForClass(data.timetable, classId) : entriesForTeacher(data.timetable, teacherId);
  }, [data, view, classId, teacherId]);

  const grid = useMemo(() => buildGrid(entries), [entries]);

  // A relief overrides one lesson on one date: key it by weekday + period + lesson.
  const reliefsBySlot = useMemo(() => {
    const map = {};
    (data?.reliefs ?? []).filter((r) => r.status === 'ASSIGNED').forEach((r) => {
      map[`${dayName(new Date(r.date))}:${r.period}:${r.entry_id}`] = r;
    });
    return map;
  }, [data]);
  const overridesShown = entries.filter((e) => reliefsBySlot[`${e.day_of_week}:${e.period}:${e.entry_id}`]).length;

  // Integrity check runs on the whole school timetable, not just the visible grid.
  const conflicts = useMemo(() => (data ? findConflicts(data.timetable) : []), [data]);

  const subjectLabel = view === 'class'
    ? `Grade ${classLabel(lookups?.classById[classId])}`
    : lookups?.teacherById[teacherId]?.full_name;

  const downloadTemplate = () => {
    const csv = toCSV(['day_of_week', 'period', 'class', 'subject', 'teacher_email'], [
      ['Monday', 1, '10-A', 'Mathematics', 'n.silva@colombonat.lk'],
    ]);
    downloadText('timetable-template.csv', csv);
  };

  const exportCurrentCSV = () => {
    const rows = [];
    SCHOOL_DAYS.forEach((day) => PERIODS.forEach(({ number }) => {
      const e = grid[day][number];
      if (e) rows.push([day, number, classLabel(lookups.classById[e.class_id]), lookups.subjectById[e.subject_id]?.subject_name, lookups.teacherById[e.user_id]?.full_name]);
    }));
    downloadText(`timetable-${(subjectLabel ?? 'export').replace(/[^\w-]+/g, '_')}.csv`, toCSV(['day', 'period', 'class', 'subject', 'teacher'], rows));
  };

  return (
    <>
      <PageHeader
        breadcrumb={['School Registry', 'Academic Schedules', `${subjectLabel ?? ''} Master Grid`]}
        title="Master Timetable"
        description="Academic year master schedule with this week's relief overrides."
        actions={
          <>
            <Button icon={Plus} onClick={() => openLesson('Monday', 1)} disabled={!canEdit}>Add lesson</Button>
            <Button variant="secondary" icon={Upload} onClick={() => setIsUploadModalOpen(true)}>Upload Timetable CSV </Button>
            <Button variant="outline" icon={Download} onClick={downloadTemplate}>Download Template</Button>
            <Button variant="outline" icon={FileDown} onClick={exportCurrentCSV} disabled={!data}>Export CSV</Button>
            <Button variant="outline" icon={Printer} onClick={() => window.print()} disabled={!data}>Export (PDF)</Button>
          </>
        }
      />
      {importedCount !== null && (
        <p role="status" className="mb-4 rounded-xl bg-green-50 p-3 text-sm text-green-800">
          Imported {importedCount} timetable {importedCount === 1 ? 'lesson' : 'lessons'}.
        </p>
      )}
      {isUploadModalOpen && (
        <CsvUploadModal
          onClose={() => setIsUploadModalOpen(false)}
          onDownloadTemplate={downloadTemplate}
          onImported={(count) => {
            setImportedCount(count);
            setIsUploadModalOpen(false);
            reload();
          }}
        />
      )}
      {editor && (editor.confirmDelete ? (
        <DeleteRecordDialog label={`${editor.initial.day_of_week} period ${editor.initial.period} lesson`}
          onClose={() => setEditor(null)}
          onDelete={async () => { await removeMasterRecord('timetable', editor.initial.entry_id); reload(); }}
        />
      ) : (
        <LessonFormModal initial={editor.initial} teachers={sortedTeachers} classes={sortedClasses} subjects={data.subjects}
          onClose={() => setEditor(null)} onSaved={() => { setEditor(null); reload(); }}
          onRemove={() => setEditor({ ...editor, confirmDelete: true })}
        />
      ))}

      <div className="no-print mb-4 flex flex-wrap items-center gap-3 rounded-2xl bg-primary-50/70 p-3">
        <div className="flex items-center gap-1 rounded-xl bg-white p-1 shadow-sm">
          <button type="button" onClick={() => update({ week: weekOffset - 1 || null })} className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100" aria-label="Previous week"><ChevronLeft className="h-4 w-4" /></button>
          <span className="flex items-center gap-2 px-2 text-sm font-semibold text-slate-800">
            <CalendarDays className="h-4 w-4 text-primary-600" aria-hidden="true" />
            {formatShortDate(weekStart)} – {formatShortDate(addDays(weekStart, 4))}
          </span>
          <button type="button" onClick={() => update({ week: weekOffset + 1 || null })} className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100" aria-label="Next week"><ChevronRight className="h-4 w-4" /></button>
        </div>
        {weekOffset === 0 ? (
          <span className="rounded-full bg-primary-100 px-3 py-1 text-xs font-semibold text-primary-700">Current Week</span>
        ) : (
          <button type="button" onClick={() => update({ week: null })} className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-primary-700 shadow-sm">Back to current week</button>
        )}

        <div className="flex rounded-xl bg-white p-1 shadow-sm" role="group" aria-label="Timetable view">
          {[['class', 'Class View'], ['teacher', 'Teacher View']].map(([v, label]) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => update({ view: v === 'class' ? null : v })}
              className={`rounded-lg px-4 py-1.5 text-sm font-semibold ${view === v ? 'bg-primary-600 text-white' : 'text-slate-600 hover:bg-slate-50'}`}
            >
              {label}
            </button>
          ))}
        </div>

        {data && (view === 'class' ? (
          <Select label="Class" className="w-56" value={classId} onChange={(v) => update({ classId: v })}
            options={sortedClasses.map((c) => ({ value: c.class_id, label: `Grade ${classLabel(c)}` }))} />
        ) : (
          <Select label="Teacher" className="w-64" value={teacherId} onChange={(v) => update({ teacherId: v })}
            options={sortedTeachers.map((t) => ({ value: t.user_id, label: t.full_name }))} />
        ))}

        <SearchInput className="ml-auto w-64" value={filter} onChange={setFilter} placeholder="Highlight teacher, subject…" label="Highlight lessons" />
      </div>

      {loading && !data && <LoadingState label="Loading timetable…" />}
      {error && <ErrorState error={error} onRetry={reload} />}

      {data && (
        <>
          <div className="mb-3 flex flex-wrap gap-3 text-sm">
            <span className="rounded-lg bg-white px-3 py-1.5 font-medium text-slate-700 shadow-sm">Allocated: {entries.length}/{PERIODS_PER_WEEK} Periods</span>
            <span className="rounded-lg bg-white px-3 py-1.5 font-medium text-slate-700 shadow-sm">Active Relief: <span className="text-primary-600">{overridesShown} Overrides</span></span>
          </div>

          <TimetableGrid grid={grid} reliefsBySlot={reliefsBySlot} lookups={lookups} view={view} weekStart={weekStart} today={today} highlightText={highlightText}
            onEdit={canEdit ? openLesson : undefined} />

          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 font-semibold text-slate-900">
                  {conflicts.length ? <ShieldAlert className="h-5 w-5 text-red-600" /> : <ShieldCheck className="h-5 w-5 text-primary-600" />}
                  Integrity &amp; Conflict Checks
                </h2>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${conflicts.length ? 'bg-red-50 text-red-700' : 'bg-primary-50 text-primary-700'}`}>
                  {conflicts.length ? `${conflicts.length} clash${conflicts.length > 1 ? 'es' : ''}` : 'Passed'}
                </span>
              </div>
              {conflicts.length === 0 ? (
                <p className="mt-2 text-sm text-slate-600">Zero double-booking detected across all {data.classes.length} classes and {data.teachers.length} teachers.</p>
              ) : (
                <ul className="mt-2 space-y-1 text-sm text-red-700">
                  {conflicts.slice(0, 5).map((c, i) => (
                    <li key={i}>
                      {c.kind === 'teacher' ? lookups.teacherById[c.a.user_id]?.full_name : `Grade ${classLabel(lookups.classById[c.a.class_id])}`} is double-booked on {c.a.day_of_week}, Period {c.a.period}.
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
              <h2 className="font-semibold text-slate-900">Timetable Legend</h2>
              <ul className="mt-3 grid grid-cols-2 gap-2 text-sm text-slate-700">
                <li className="flex items-center gap-2"><span className="h-3 w-3 rounded bg-white ring-1 ring-slate-200" /> Regular lesson</li>
                <li className="flex items-center gap-2"><span className="h-3 w-3 rounded bg-primary-50 ring-2 ring-primary-500" /> Active relief override</li>
                <li className="flex items-center gap-2"><span className="h-3 w-3 rounded bg-primary-100" /> Today</li>
                <li className="flex items-center gap-2"><span className="h-3 w-3 rounded border border-dashed border-slate-300" /> Free period</li>
              </ul>
            </section>
          </div>
        </>
      )}
    </>
  );
}
