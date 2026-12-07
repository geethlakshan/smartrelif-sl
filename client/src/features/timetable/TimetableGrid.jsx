import { Fragment } from 'react';
import { MapPin, Pencil, RefreshCcwDot, Utensils } from 'lucide-react';
import Avatar from '../../components/ui/Avatar';
import { INTERVAL, PERIODS, SCHOOL_DAYS, formatTime } from '../../constants/schedule';
import { classLabel, subjectCode } from '../../utils/timetable';
import { addDays, formatShortDate, isSameDay } from '../../utils/dates';

// Tag shown at the bottom of a cell, from the subject group (the schema's only category field).
function lessonTag(group = '') {
  if (/core/i.test(group)) return 'Core';
  if (/practical|technology/i.test(group)) return 'Practical';
  if (/language/i.test(group)) return 'Language';
  if (/humanities|religion/i.test(group)) return 'Humanities';
  return 'Basket';
}

function Cell({ entry, relief, lookups, view, highlightText }) {
  if (!entry) {
    return (
      <div className="flex h-full min-h-28 items-center justify-center rounded-xl border border-dashed border-slate-200 text-xs font-medium text-slate-400">
        Free period
      </div>
    );
  }
  const subject = lookups.subjectById[entry.subject_id];
  const cls = lookups.classById[entry.class_id];
  const teacher = lookups.teacherById[entry.user_id];
  const cover = relief ? lookups.teacherById[relief.user_id] : null;
  const dimmed = highlightText && ![subject?.subject_name, teacher?.full_name, classLabel(cls)]
    .join(' ').toLowerCase().includes(highlightText);

  return (
    <div className={`flex h-full min-h-28 flex-col rounded-xl p-3 transition-opacity ${
      relief ? 'bg-primary-50 ring-2 ring-primary-500' : 'bg-white ring-1 ring-slate-100'
    } ${dimmed ? 'opacity-30' : ''}`}>
      <div className="flex items-start justify-between gap-2">
        <p className="font-semibold leading-tight text-slate-900">{subject?.subject_name}</p>
        <span className={`shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold ${relief ? 'bg-primary-600 text-white' : 'bg-primary-50 text-primary-700'}`}>
          {subjectCode(subject?.subject_name, cls?.grade)}
        </span>
      </div>

      {relief ? (
        <div className="mt-2 rounded-lg bg-white p-2 text-xs">
          <p className="flex items-center gap-1 font-semibold uppercase text-primary-700">
            <RefreshCcwDot className="h-3.5 w-3.5" aria-hidden="true" /> Relief Active
          </p>
          <p className="mt-1 font-medium text-primary-700">{cover?.full_name}</p>
          <p className="text-slate-400 line-through">{teacher?.full_name}</p>
        </div>
      ) : (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-700">
          {view === 'class' ? (
            <><Avatar name={teacher?.full_name} size="sm" /> <span className="truncate">{teacher?.full_name}</span></>
          ) : (
            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-semibold">Grade {classLabel(cls)}</span>
          )}
        </p>
      )}

      <div className="mt-auto flex items-center justify-between pt-2 text-[11px] text-slate-500">
        <span className="flex items-center gap-1"><MapPin className="h-3 w-3" aria-hidden="true" />{view === 'class' ? `Room ${classLabel(cls)}` : subject?.subject_group}</span>
        <span className="font-medium text-primary-600">{lessonTag(subject?.subject_group)}</span>
      </div>
    </div>
  );
}

/**
 * SRSL-99: 8-period Mon-Fri grid with the interval row after Period 4.
 * It only draws what it is given: the page decides which entries to pass
 * (one class, or one teacher), so the same grid serves both views.
 *
 * CSS grid is used instead of a <table> because cells need equal-height cards
 * and the interval needs to span all five day columns.
 */
export default function TimetableGrid({ grid, reliefsBySlot, lookups, view, weekStart, today, highlightText, onEdit }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-100 bg-slate-50/60 shadow-sm">
      <div className="grid min-w-[1000px] grid-cols-[150px_repeat(5,minmax(0,1fr))]" role="table" aria-label="Weekly timetable">
        {/* header row */}
        <div role="row" className="contents">
          <div role="columnheader" className="bg-primary-50 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Time Slot</div>
          {SCHOOL_DAYS.map((day, i) => {
            const date = addDays(weekStart, i);
            const isToday = isSameDay(date, today);
            return (
              <div role="columnheader" key={day} className={`px-4 py-3 ${isToday ? 'bg-primary-100' : 'bg-primary-50'}`}>
                <p className={`font-semibold ${isToday ? 'text-primary-700' : 'text-slate-800'}`}>
                  {day} {isToday && <span className="ml-1 rounded bg-primary-600 px-1.5 py-0.5 text-[10px] text-white">TODAY</span>}
                </p>
                <p className="text-xs text-slate-500">{formatShortDate(date)}</p>
              </div>
            );
          })}
        </div>

        {PERIODS.map((p) => (
          <Fragment key={p.number}>
            <div role="row" className="contents">
              <div role="rowheader" className="border-t border-slate-100 bg-white px-4 py-3">
                <p className="font-semibold text-primary-600">Period {p.number}</p>
                <p className="text-xs font-medium text-slate-700">{formatTime(p.start)} – {formatTime(p.end)}</p>
                <p className="text-[11px] text-slate-400">40 Minutes</p>
              </div>
              {SCHOOL_DAYS.map((day, i) => {
                const isToday = isSameDay(addDays(weekStart, i), today);
                const entry = grid[day][p.number];
                return (
                  <div role="cell" key={day} className={`relative border-t border-slate-100 p-1.5 ${onEdit && entry ? 'pb-9' : ''} ${isToday ? 'bg-primary-50/70' : ''}`}>
                    <Cell entry={entry} relief={entry && reliefsBySlot[`${day}:${p.number}:${entry.entry_id}`]} lookups={lookups} view={view} highlightText={highlightText} />
                    {onEdit && entry && (
                      <button type="button" className="no-print absolute bottom-1.5 right-1.5 rounded-md p-1.5 text-slate-600 hover:bg-primary-100"
                        onClick={() => onEdit(day, p.number, entry)} aria-label={`Edit ${day} period ${p.number}`}>
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {p.number === INTERVAL.afterPeriod && (
              <div role="row" className="contents">
                <div role="rowheader" className="flex items-center gap-2 bg-primary-100 px-4 py-3 font-semibold text-primary-800">
                  <Utensils className="h-4 w-4" aria-hidden="true" /> INTERVAL
                </div>
                <div role="cell" className="col-span-5 flex items-center gap-3 bg-primary-100 px-4 py-3 text-sm text-primary-900">
                  <span className="rounded-full bg-primary-600 px-3 py-1 text-xs font-semibold text-white">
                    {formatTime(INTERVAL.start)} – {formatTime(INTERVAL.end)} • 40 MINS
                  </span>
                  Main Morning Interval • Staff tea, relief handover checks &amp; student mid-day nutrition
                </div>
              </div>
            )}
          </Fragment>
        ))}
      </div>
    </div>
  );
}
