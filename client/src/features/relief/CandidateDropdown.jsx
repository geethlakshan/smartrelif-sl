import { useState } from 'react';
import { ChevronDown, Sparkles } from 'lucide-react';
import Avatar from '../../components/ui/Avatar';
import { ErrorState, LoadingState, EmptyState } from '../../components/ui/States';
import { useAsync } from '../../hooks/useAsync';
import { getCandidates } from '../../services/reliefService';
import { rationale } from '../../utils/reliefScoring';
import ScoreBreakdown from './ScoreBreakdown';

const RANK_LABEL = ['#1 Top Recommendation', '#2 Strong Match', '#3 Standby Match'];

/**
 * SRSL-61: ranked candidates for one pending lesson.
 * Shows the top 3 by default (what the admin needs 90% of the time) with a
 * "show all" toggle, so the list stays readable but nobody is hidden.
 * Candidates are loaded only when this opens, not for every row up front.
 */
export default function CandidateDropdown({ item, selectedId, onSelect, teacherEmails }) {
  const { data, error, loading, reload } = useAsync(() => getCandidates(item.relief.relief_id), [item.relief.relief_id]);
  const [showAll, setShowAll] = useState(false);
  const candidates = Array.isArray(data) ? data : [];

  if (loading && !data) return <LoadingState label="Ranking available teachers…" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (candidates.length === 0) {
  return (
    <EmptyState
      title="No teacher is free for this period"
      message="Everyone is teaching, on leave, or at the weekly relief cap. Consider combining classes or a manual override."
    />
  );
}

  const shown = showAll ? candidates : candidates.slice(0, 3);
  return (
    <div>
      <p className="mb-3 flex items-center gap-2 text-sm text-slate-600">
        <Sparkles className="h-4 w-4 text-primary-600" aria-hidden="true" />
        {candidates.length} available teachers ranked by the 5-factor suitability score.
      </p>
      <ul role="listbox" aria-label={`Candidates for Period ${item.relief.period}`} className="space-y-2">
        {shown.map((c, i) => {
          const selected = c.teacher.user_id === selectedId;
          return (
            <li key={c.teacher.user_id} role="none">
              <button role="option" aria-selected={selected}
                type="button"
                onClick={() => onSelect(c)}
                className={`w-full rounded-xl border p-3 text-left transition-colors ${selected ? 'border-primary-500 bg-primary-50 ring-2 ring-primary-200' : 'border-slate-100 bg-white hover:border-primary-200'}`}
              >
                <div className="flex items-center gap-3">
                  <Avatar name={c.teacher.full_name} highlighted={i === 0} />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900">{c.teacher.full_name}</span>
                      {i < 3 && <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${i === 0 ? 'bg-primary-600 text-white' : 'bg-primary-50 text-primary-700'}`}>{RANK_LABEL[i]}</span>}
                    </p>
                    <p className="break-all text-xs text-slate-600">
                      {teacherEmails.get(c.teacher.user_id) || `Staff ID #${c.teacher.user_id}`}
                    </p>
                    <p className="truncate text-xs text-slate-500">{rationale(c, item.subject?.subject_name, item.cls?.grade)}</p>
                  </div>
                  <p className="text-right">
                    <span className="text-2xl font-bold text-primary-700">{c.total}</span><span className="text-sm font-semibold text-primary-700">%</span>
                    <span className="block text-[10px] font-medium uppercase text-slate-500">Suitability</span>
                  </p>
                </div>
                <div className="mt-3"><ScoreBreakdown breakdown={c.breakdown} /></div>
              </button>
            </li>
          );
        })}
      </ul>
      {candidates.length > 3 && (
        <button type="button" onClick={() => setShowAll((v) => !v)} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:underline">
          <ChevronDown className={`h-4 w-4 transition-transform ${showAll ? 'rotate-180' : ''}`} aria-hidden="true" />
          {showAll ? 'Show top 3 only' : `Show all ${candidates.length} candidates`}
        </button>
      )}
    </div>
  );
}
