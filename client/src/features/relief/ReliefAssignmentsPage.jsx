import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RefreshCw, Send, X } from 'lucide-react';
import PageHeader from '../../components/layout/PageHeader';
import Button from '../../components/ui/Button';
import SearchInput from '../../components/ui/SearchInput';
import { ErrorState, LoadingState } from '../../components/ui/States';
import { assignRelief } from '../../services/reliefService';
import { formatLongDate } from '../../utils/dates';
import { classLabel } from '../../utils/timetable';
import PendingReliefWidget from './PendingReliefWidget';
import CandidateDropdown from './CandidateDropdown';
import ReliefAssignedModal from './ReliefAssignedModal';
import { useReliefDay } from './useReliefDay';

/**
 * SRSL-59: Relief Assignments. Pending lessons → "Find Relief" opens the ranked
 * candidates under that row → pick one → confirm bar → assign → success modal.
 *
 * A link from the attendance screen (?entryId=123) opens that lesson straight away.
 */
export default function ReliefAssignmentsPage() {
  const [params] = useSearchParams();
  const { data, error, loading, reload, items, date } = useReliefDay();
  const [tab, setTab] = useState('pending');
  const [query, setQuery] = useState('');
  const [activeId, setActiveId] = useState(null);
  const [selected, setSelected] = useState(null); // { reliefId, candidate }
  const [assigning, setAssigning] = useState(false);
  const [assignError, setAssignError] = useState(null);
  const [result, setResult] = useState(null);

  const safeItems = Array.isArray(items) ? items : [];
  const pending = safeItems.filter((i) => i.relief?.status === 'PENDING');
  const assigned = safeItems.filter((i) => i.relief?.status === 'ASSIGNED');
  const teacherEmails = useMemo(() => new Map(data?.teachers.map((teacher) => [teacher.user_id, teacher.email])), [data]);

  // Deep link from attendance: open the matching lesson until the admin picks another.
  const linkedEntry = Number(params.get('entryId')) || null;
  const linkedRelief = pending.find((i) => i.entry?.entry_id === linkedEntry)?.relief.relief_id ?? null;
  const openId = activeId === null ? linkedRelief : activeId;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = tab === 'pending' ? pending : assigned;
    if (!q) return list;
    return list.filter((i) => `${classLabel(i.cls)} ${i.subject?.subject_name} ${i.absentTeacher?.full_name} ${i.substitute?.full_name ?? ''} ${i.substitute?.email ?? ''}`.toLowerCase().includes(q));
  }, [tab, pending, assigned, query]);

  const selectedItem = selected && safeItems.find((i) => i.relief?.relief_id === selected.reliefId);
  const coverage = safeItems.length ? Math.round((assigned.length / safeItems.length) * 1000) / 10 : 100;

  const toggleRow = (item) => {
    const id = item.relief.relief_id;
    setActiveId(openId === id ? 0 : id); // 0 = explicitly closed (stops the deep link reopening it)
    setSelected(null);
    setAssignError(null);
  };

  const confirm = async () => {
    setAssigning(true);
    setAssignError(null);
    try {
      const relief = await assignRelief(selected.reliefId, selected.candidate.teacher.user_id, selected.candidate.total);
      setResult({ item: selectedItem, candidate: selected.candidate, relief });
      setSelected(null);
      setActiveId(0);
      reload();
    } catch (err) {
      setAssignError(err.message);
    } finally {
      setAssigning(false);
    }
  };

  return (
    <>
      <PageHeader
        breadcrumb={['School Portal', 'Dispatch System']}
        title="Relief Assignments"
        description={`Manage and dispatch relief coverage for unattended classes on ${formatLongDate(date)}.`}
        actions={data && (
          <div className="flex flex-wrap items-center gap-2">
            <Button icon={RefreshCw} variant="outline" onClick={reload} disabled={loading}>Refresh queue</Button>
            <span className="rounded-xl bg-white px-4 py-2 text-sm shadow-sm">Coverage Rate: <strong className="text-primary-700">{coverage}%</strong></span>
            {pending.length > 0 && <span className="rounded-xl bg-red-50 px-4 py-2 text-sm font-semibold text-red-700">{pending.length} Unassigned</span>}
          </div>
        )}
      />

      {loading && !data && <LoadingState label="Loading relief queue…" />}
      {error && <ErrorState error={error} onRetry={reload} />}

      {data && (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <div className="flex gap-1 rounded-2xl bg-white p-1.5 shadow-sm" role="tablist" aria-label="Relief queue">
              {[['pending', 'Pending Relief', pending.length], ['assigned', 'Assigned Today', assigned.length]].map(([id, label, count]) => (
                <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
                  className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold ${tab === id ? 'bg-primary-600 text-white' : 'text-slate-600 hover:bg-slate-50'}`}>
                  {label}
                  <span className={`rounded-full px-2 py-0.5 text-xs ${tab === id ? 'bg-white text-primary-700' : 'bg-slate-100'}`}>{count}</span>
                </button>
              ))}
            </div>
            <SearchInput className="ml-auto w-72" value={query} onChange={setQuery} placeholder="Search by class (e.g. 10-A) or teacher" label="Search reliefs" />
          </div>

          <section className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm" aria-label={tab === 'pending' ? 'Pending relief duties' : 'Assigned relief duties'}>
            <PendingReliefWidget
              items={visible}
              activeId={openId}
              onFindRelief={toggleRow}
              renderExpanded={(item) => (
                <CandidateDropdown
                  item={item}
                  selectedId={selected?.reliefId === item.relief.relief_id ? selected.candidate.teacher.user_id : null}
                  onSelect={(candidate) => { setSelected({ reliefId: item.relief.relief_id, candidate }); setAssignError(null); }}
                  teacherEmails={teacherEmails}
                />
              )}
            />
          </section>

          {selected && selectedItem && (
            <div className="sticky bottom-4 z-10 mt-4 flex flex-wrap items-center gap-4 rounded-2xl bg-slate-800 p-4 text-white shadow-xl" role="region" aria-label="Confirm assignment">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">Selected: {selected.candidate.teacher.full_name} (Score: {selected.candidate.total}%)</p>
                <p className="break-all text-sm text-slate-300">
                  {teacherEmails.get(selected.candidate.teacher.user_id) || `Staff ID #${selected.candidate.teacher.user_id}`}
                </p>
                <p className="text-sm text-slate-300">Grade {classLabel(selectedItem.cls)} • Period {selectedItem.relief.period} • {selectedItem.subject?.subject_name}</p>
                {assignError && <p role="alert" className="mt-1 text-sm font-medium text-red-300">{assignError}</p>}
              </div>
              <Button variant="ghost" icon={X} className="text-white hover:bg-slate-700" onClick={() => setSelected(null)}>Cancel</Button>
              <Button icon={Send} onClick={confirm} disabled={assigning}>{assigning ? 'Assigning…' : 'Confirm & Notify Teacher'}</Button>
            </div>
          )}
        </>
      )}

      <ReliefAssignedModal result={result} onClose={() => setResult(null)} />
    </>
  );
}
