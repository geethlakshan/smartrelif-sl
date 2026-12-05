import { CircleCheck, CircleMinus } from 'lucide-react';
import { SCORE_FACTORS, totalScore } from '../../utils/reliefScoring';

/**
 * The five score pills (30/30, 30/30, 15/15, 12/15, 10/10 = 92%), the SRSL-59
 * acceptance criteria. Reusable: the full breakdown screen in SRSL-100 can
 * render this same component.
 */
export default function ScoreBreakdown({ breakdown, compact = false }) {
  const total = totalScore(breakdown);
  return (
    <div className={`grid gap-2 ${compact ? 'grid-cols-5' : 'grid-cols-2 sm:grid-cols-5'}`} aria-label={`Suitability ${total}%`}>
      {SCORE_FACTORS.map((f) => {
        const value = breakdown[f.key] ?? 0;
        const full = value === f.max;
        const Icon = value > 0 ? CircleCheck : CircleMinus;
        return (
          <div key={f.key} className="rounded-lg bg-primary-50/60 px-2.5 py-2">
            {!compact && <p className="text-[11px] font-medium text-slate-600">{f.label}</p>}
            <p className={`flex items-center gap-1 text-xs font-semibold ${value === 0 ? 'text-slate-400' : 'text-primary-700'}`} title={f.label}>
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {value} / {f.max}{!compact && ' pts'}
            </p>
            <div className="mt-1 h-1 overflow-hidden rounded-full bg-slate-200">
              <div className={`h-full rounded-full ${full ? 'bg-primary-600' : 'bg-primary-300'}`} style={{ width: `${(value / f.max) * 100}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
