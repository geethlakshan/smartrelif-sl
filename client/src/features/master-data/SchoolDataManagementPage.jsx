import { useCallback, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle, BookOpen, Contact, Download, DoorOpen, IdCard, Plus, Scale, Armchair, Upload,
} from 'lucide-react';
import PageHeader from '../../components/layout/PageHeader';
import Button from '../../components/ui/Button';
import StatCard from '../../components/ui/StatCard';
import { ErrorState, LoadingState } from '../../components/ui/States';
import DeleteRecordDialog from '../../components/ui/DeleteRecordDialog';
import { useAsync } from '../../hooks/useAsync';
import {
  createTeacher, getMasterData, removeMasterRecord, saveClass, saveSubject, updateTeacher,
} from '../../services/masterDataService';
import { addDays, lastSchoolDay, startOfWeek, toISODate } from '../../utils/dates';
import { enrichTeacher, registrySummary } from '../../utils/teacherStats';
import { toCSV, downloadText } from '../../utils/csv';
import TeachersTab from './TeachersTab';
import SubjectsTab from './SubjectsTab';
import ClassesTab from './ClassesTab';
import StaffInspector from './StaffInspector';
import TeacherFormModal from './TeacherFormModal';
import SubjectFormModal from './SubjectFormModal';
import ClassFormModal from './ClassFormModal';

const TABS = [
  { id: 'teachers', label: 'Teachers', icon: Contact },
  { id: 'subjects', label: 'Subjects & Curriculum', icon: BookOpen },
  { id: 'classes', label: 'Classes & Sections', icon: DoorOpen },
];

/**
 * SRSL-37: School Data Management portal.
 *
 * State that should survive a refresh or be shareable lives in the URL:
 *   /registry/:tab           which tab is open
 *   ?teacher=12              which teacher the Staff Inspector shows
 * Everything else (open modals, filters) is local component state.
 */
export default function SchoolDataManagementPage() {
  const { tab } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  // `modal` = { type: 'teacher' | 'subject' | 'class', item?: existing row }
  const [modal, setModal] = useState(null);

  const schoolDay = useMemo(() => lastSchoolDay(), []);
  const weekStart = useMemo(() => startOfWeek(schoolDay), [schoolDay]);

  const { data, error, loading, reload, setData } = useAsync(
    () => getMasterData(weekStart, addDays(weekStart, 7)),
    [weekStart],
  );

  // Derived numbers are recomputed whenever the raw data changes (useMemo caches them in between).
  const teachers = useMemo(
    () => (data ? data.teachers.map((t) => enrichTeacher(t, data.timetable, data.reliefs, weekStart, schoolDay)) : []),
    [data, weekStart, schoolDay],
  );
  const summary = useMemo(() => registrySummary(teachers), [teachers]);

  const selectedId = Number(searchParams.get('teacher')) || null;
  const selectedTeacher = teachers.find((t) => t.user_id === selectedId) ?? null;

  const inspect = useCallback((id) => setSearchParams(id ? { teacher: String(id) } : {}), [setSearchParams]);
  const closeModal = useCallback(() => setModal(null), []);
  const confirmDelete = () => setModal((current) => ({ ...current, confirmDelete: true }));
  const selectedItem = modal?.item;
  const deletion = modal?.confirmDelete && {
    teacher: { resource: 'teachers', id: selectedItem.user_id, label: selectedItem.full_name },
    subject: { resource: 'subjects', id: selectedItem.subject_id, label: selectedItem.subject_name },
    class: { resource: 'classes', id: selectedItem.class_id, label: `Grade ${selectedItem.grade}-${selectedItem.section}` },
  }[modal.type];

  if (!TABS.some((t) => t.id === tab)) return <Navigate to="/registry/teachers" replace />;

  // ---- save handlers: call the service, then update local data (no full reload needed) ----
  const saveTeacher = async (values) => {
    const existing = modal?.item;
    const saved = existing ? await updateTeacher(existing.user_id, values) : await createTeacher(values);
    setData((d) => ({
      ...d,
      teachers: existing ? d.teachers.map((t) => (t.user_id === saved.user_id ? saved : t)) : [...d.teachers, saved],
    }));
  };
  const saveSubjectRow = async (values) => {
    const existing = modal?.item;
    const saved = await saveSubject(values, existing?.subject_id);
    setData((d) => ({
      ...d,
      subjects: existing ? d.subjects.map((s) => (s.subject_id === saved.subject_id ? saved : s)) : [...d.subjects, saved],
      // keep subject names shown on teachers in step with the edit
      teachers: d.teachers.map((t) => ({ ...t, subjects: t.subjects.map((s) => (s.subject_id === saved.subject_id ? saved : s)) })),
    }));
  };
  const saveClassRow = async (values) => {
    const existing = modal?.item;
    const saved = await saveClass(values, existing?.class_id);
    setData((d) => ({
      ...d,
      classes: existing ? d.classes.map((c) => (c.class_id === saved.class_id ? saved : c)) : [...d.classes, saved],
    }));
  };

  const exportCSV = () => {
    const rows = teachers.map((t) => [
      t.user_id, t.full_name, t.email, t.department, t.subjects.map((s) => s.subject_name).join('; '),
      t.grades_taught.join('; '), t.teachingLoad, t.reliefCount, t.status ?? 'NOT_MARKED',
    ]);
    const csv = toCSV(
      ['staff_id', 'full_name', 'email', 'department', 'subjects', 'grades', 'teaching_periods', 'relief_this_week', 'status'],
      rows,
    );
    downloadText(`teachers-${toISODate(schoolDay)}.csv`, csv);
  };

  const addLabel = { teachers: 'Add New Teacher', subjects: 'Add Subject', classes: 'Add Class' }[tab];
  const addType = { teachers: 'teacher', subjects: 'subject', classes: 'class' }[tab];
  const counts = data ? { teachers: data.teachers.length, subjects: data.subjects.length, classes: data.classes.length } : {};

  return (
    <div className="flex gap-6">
      <div className="min-w-0 flex-1">
        <PageHeader
          breadcrumb={['School Registry', 'Institutional Data Management']}
          title="School Data Management"
          description="Manage permanent teaching faculty, subject curriculum codes, class sections, and weekly relief workload ceilings."
          actions={
            <>
              <Button variant="outline" icon={Upload} onClick={() => navigate('/registry/import')}>Import CSV</Button>
              <Button variant="outline" icon={Download} onClick={exportCSV} disabled={!data}>Export Master Records (CSV)</Button>
              <Button icon={Plus} onClick={() => setModal({ type: addType })} disabled={!data}>{addLabel}</Button>
            </>
          }
        />

        <div className="mb-6 inline-flex flex-wrap gap-1 rounded-2xl bg-white p-1.5 shadow-sm" role="tablist" aria-label="Registry sections">
          {TABS.map(({ id, label, icon: Icon }) => {
            const active = id === tab;
            return (
              <Link
                key={id}
                to={`/registry/${id}`}
                role="tab"
                aria-selected={active}
                className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
                  active ? 'bg-primary-50 text-primary-700' : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {label}
                {counts[id] != null && (
                  <span className={`rounded-full px-2 py-0.5 text-xs ${active ? 'bg-primary-600 text-white' : 'bg-slate-100 text-slate-600'}`}>{counts[id]}</span>
                )}
              </Link>
            );
          })}
        </div>

        {loading && !data && <LoadingState label="Loading school records…" />}
        {error && <ErrorState error={error} onRetry={reload} />}

        {data && (
          <>
            <div className={`mb-6 grid gap-4 sm:grid-cols-2 ${selectedTeacher && tab === 'teachers' ? '2xl:grid-cols-4' : 'xl:grid-cols-4'}`}>
              <StatCard label="Academic Staff" value={summary.total} suffix={`${summary.present} Present`} icon={IdCard}
                hint={`${summary.onLeave} on leave or half-day`} />
              <StatCard label="Relief Capacity" value={summary.reliefUsed} suffix={`/ ${summary.reliefCapacity}`} icon={Armchair}>
                <div className="mt-2 flex items-center gap-2">
                  <div className="h-1.5 w-28 overflow-hidden rounded-full bg-slate-200">
                    <div className="h-full rounded-full bg-primary-600" style={{ width: `${summary.reliefUsedPct}%` }} />
                  </div>
                  <span className="whitespace-nowrap text-xs font-medium text-primary-600">{summary.reliefUsedPct}% used</span>
                </div>
              </StatCard>
              <StatCard label="Average Relief Load" value={summary.averageRelief.toFixed(1)} suffix="periods / teacher" icon={Scale} hint="MoE ceiling: 4.0 max/week" />
              <StatCard
                label="Overburden Alert"
                value={summary.nearCap + summary.atCap}
                suffix="at 3/4+ quota"
                icon={AlertTriangle}
                tone={summary.nearCap + summary.atCap > 0 ? 'danger' : 'default'}
                hint={summary.atCap ? `${summary.atCap} already at the weekly cap` : 'One period away from restriction'}
              />
            </div>

            <div role="tabpanel">
              {tab === 'teachers' && (
                <TeachersTab teachers={teachers} selectedId={selectedId} onInspect={inspect} onEdit={(t) => setModal({ type: 'teacher', item: t })} />
              )}
              {tab === 'subjects' && (
                <SubjectsTab subjects={data.subjects} teachers={data.teachers} timetable={data.timetable} onEdit={(s) => setModal({ type: 'subject', item: s })} />
              )}
              {tab === 'classes' && (
                <ClassesTab classes={data.classes} timetable={data.timetable} onEdit={(c) => setModal({ type: 'class', item: c })} />
              )}
            </div>
          </>
        )}
      </div>

      {data && tab === 'teachers' && selectedTeacher && (
        <StaffInspector
          teacher={selectedTeacher}
          timetable={data.timetable}
          reliefs={data.reliefs}
          classes={data.classes}
          subjects={data.subjects}
          teachers={data.teachers}
          schoolDay={schoolDay}
          onClose={() => inspect(null)}
          onEdit={(t) => setModal({ type: 'teacher', item: t })}
        />
      )}

      {/* key= forces a fresh form each time it opens for a different row */}
      {modal?.type === 'teacher' && !deletion && (
        <TeacherFormModal key={modal.item?.user_id ?? 'new'} open onClose={closeModal} onSave={saveTeacher}
          teacher={modal.item} subjects={data.subjects} existingTeachers={data.teachers} onRemove={modal.item && confirmDelete} />
      )}
      {modal?.type === 'subject' && !deletion && (
        <SubjectFormModal key={modal.item?.subject_id ?? 'new'} open onClose={closeModal} onSave={saveSubjectRow}
          subject={modal.item} existingSubjects={data.subjects} onRemove={modal.item && confirmDelete} />
      )}
      {modal?.type === 'class' && !deletion && (
        <ClassFormModal key={modal.item?.class_id ?? 'new'} open onClose={closeModal} onSave={saveClassRow}
          cls={modal.item} existingClasses={data.classes} onRemove={modal.item && confirmDelete} />
      )}
      {deletion && <DeleteRecordDialog label={deletion.label} onClose={closeModal} onDelete={async () => {
        await removeMasterRecord(deletion.resource, deletion.id);
        if (deletion.resource === 'teachers' && selectedId === deletion.id) inspect(null);
        reload();
      }} />}
    </div>
  );
}
