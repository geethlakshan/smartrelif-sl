import { Fragment } from 'react';
import { AlarmClock, AlertTriangle, CircleCheck, Clock, UserPlus } from 'lucide-react';
import Avatar from '../../components/ui/Avatar';
import { EmptyState } from '../../components/ui/States';
import { formatTime } from '../../constants/schedule';
import { classLabel } from '../../utils/timetable';
import { REASON_LABEL } from './reliefItems';

const PRIORITY = {
  overdue: { label: 'Overdue', cls: 'bg-red-600 text-white', icon: AlertTriangle },
  urgent: { label: 'Urgent', cls: 'bg-red-600 text-white', icon: AlertTriangle },
  high: { label: 'High', cls: 'bg-red-50 text-red-700', icon: AlarmClock },
  routine: { label: 'Scheduled', cls: 'bg-primary-50 text-primary-700', icon: Clock },
};

/**
 * SRSL-60: "Pending Relief Assignments" widget.
 * One component used on the Dashboard (compact, first few rows) and on the
 * Relief Assignments page (full list with the candidate panel opening under
 * the chosen row via `renderExpanded`).
 */
export default function PendingReliefWidget({ items, activeId, onFindRelief, renderExpanded, compact = false }) {
  const safeItems = Array.isArray(items) ? items : [];
  if (safeItems.length === 0) {
    return <EmptyState title="All classes are covered" message="No lessons are waiting for a relief teacher on this day." />;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="bg-primary-50/60 text-xs font-semibold uppercase tracking-wide text-slate-600">
          <tr>
            {!compact && <th scope="col" className="px-4 py-3">Priority</th>}
            <th scope="col" className="px-4 py-3">Absent Teacher</th>
            <th scope="col" className="px-4 py-3">Subject</th>
            <th scope="col" className="px-4 py-3">Class &amp; Period</th>
            <th scope="col" className="px-4 py-3">Status</th>
            <th scope="col" className="px-4 py-3 text-right">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {safeItems.map((item) => {
            const p = PRIORITY[item.priority];
            const safePriority = p ?? PRIORITY.routine;
            const open = item.relief.relief_id === activeId;
            const assigned = item.relief.status === 'ASSIGNED';
            return (
              <Fragment key={item.relief.relief_id}>
                <tr className={open ? 'bg-primary-50/50' : ''}>
                  {!compact && (
                    <td className="px-4 py-3">
                      {!assigned && (
                        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${safePriority.cls}`}>
                          <safePriority.icon className="h-3.5 w-3.5" aria-hidden="true" />
                          {safePriority.label}{item.priority === 'urgent' || item.priority === 'high' ? ` · ${item.minutesUntil} min` : ''}
                        </span>
                      )}
                    </td>
                  )}
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={item.absentTeacher?.full_name} size="sm" />
                      <div>
                        <p className="font-semibold text-slate-900">{item.absentTeacher?.full_name}</p>
                        <p className="text-xs text-red-600">{REASON_LABEL[item.reason] ?? 'On leave'}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3"><span className="rounded-md bg-primary-50 px-2 py-1 text-xs font-semibold text-primary-700">{item.subject?.subject_name}</span></td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">Grade {classLabel(item.cls)}</p>
                    <p className={`text-xs ${item.priority === 'urgent' || item.priority === 'overdue' ? 'text-red-600' : 'text-slate-500'}`}>
                      Period {item.relief.period} ({formatTime(item.period.start)} – {formatTime(item.period.end)})
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    {assigned ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-primary-50 px-2.5 py-1 text-xs font-semibold text-primary-700">
                        <CircleCheck className="h-3.5 w-3.5" aria-hidden="true" /> {item.substitute?.full_name}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" /> Unassigned
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {!assigned && (
                      <button
                        type="button"
                        onClick={() => onFindRelief(item)}
                        aria-expanded={renderExpanded ? open : undefined}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ${open ? 'bg-white text-primary-700 ring-1 ring-primary-300' : 'bg-primary-600 text-white hover:bg-primary-700'}`}
                      >
                        <UserPlus className="h-4 w-4" aria-hidden="true" />
                        {open ? 'Close' : 'Find Relief'}
                      </button>
                    )}
                  </td>
                </tr>
                {open && renderExpanded && (
                  <tr className="bg-primary-50/30">
                    <td colSpan={compact ? 5 : 6} className="px-4 pb-4 pt-1">{renderExpanded(item)}</td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
