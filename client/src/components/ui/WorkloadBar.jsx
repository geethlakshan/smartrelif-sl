import { AlertTriangle } from 'lucide-react';
import { RELIEF_WEEKLY_CAP } from '../../constants/schedule';
import { reliefLevel, RELIEF_LEVEL_LABEL } from '../../utils/teacherStats';

const BAR = { standby: 'bg-primary-300', normal: 'bg-primary-600', 'near-cap': 'bg-red-600', 'at-cap': 'bg-red-700' };
const TEXT = { standby: 'text-primary-700', normal: 'text-primary-700', 'near-cap': 'text-red-700', 'at-cap': 'text-red-700' };

/**
 * "2 / 4 Duties" bar from the Teachers Registry (SRSL-37 acceptance criteria).
 * Turns red with a warning icon one duty before the MoE weekly cap.
 */
export default function WorkloadBar({ count, cap = RELIEF_WEEKLY_CAP, compact = false }) {
  const level = reliefLevel(count, cap);
  const pct = Math.min(100, (count / cap) * 100);
  const warn = level === 'near-cap' || level === 'at-cap';
  return (
    <div className={compact ? 'w-24' : 'w-36'}>
      <div className="flex items-center justify-between gap-2 text-xs font-semibold">
        <span className={`inline-flex items-center gap-1 ${TEXT[level]}`}>
          {warn && <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />}
          {count} / {cap} Duties
        </span>
        {!compact && <span className="font-medium text-slate-500">{RELIEF_LEVEL_LABEL[level]}</span>}
      </div>
      <div
        className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200"
        role="progressbar"
        aria-label="Weekly relief duties"
        aria-valuemin={0}
        aria-valuemax={cap}
        aria-valuenow={Math.min(cap, count)}
        aria-valuetext={`${count} of ${cap} duties`}
      >
        <div className={`h-full rounded-full ${BAR[level]}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
