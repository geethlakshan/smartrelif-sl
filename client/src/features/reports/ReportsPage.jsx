import { lazy, Suspense } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle, CalendarX, Download, FileText, RefreshCw, Scale, ShieldCheck, Sparkles, Users, UserRoundCheck,
} from 'lucide-react';
import PageHeader from '../../components/layout/PageHeader';
import StatCard from '../../components/ui/StatCard';
import Button from '../../components/ui/Button';
import Markdown from '../../components/ui/Markdown';
import { inputClass } from '../../components/ui/FormField';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/States';
import { useAsync } from '../../hooks/useAsync';
import { getInsights, getReport } from '../../services/reportsService';
import { RELIEF_WEEKLY_CAP } from '../../constants/schedule';
import { formatShortDate, lastSchoolDay, toISODate } from '../../utils/dates';
import { downloadText, toCSV } from '../../utils/csv';

// Recharts is large, so the chart is split into its own file and only
// downloaded when this page opens (React.lazy + Suspense).
const WeekdayAbsenceChart = lazy(() => import('./WeekdayAbsenceChart'));

const pct = (x, digits = 0) => `${(x * 100).toFixed(digits)}%`;

/** Default range: the 1st of the month up to the latest school day. */
function defaultRange() {
  const to = lastSchoolDay();
  return { from: new Date(to.getFullYear(), to.getMonth(), 1), to };
}

/** Reads ?from=&to= from the URL; falls back to this month if missing or invalid. */
function useRange() {
  const [params, setParams] = useSearchParams();
  const fallback = defaultRange();
  const parse = (v) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v ?? '')) return null;
    const [y, m, d] = v.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    return toISODate(date) === v ? date : null;
  };
  let from = parse(params.get('from')) ?? fallback.from;
  let to = parse(params.get('to')) ?? fallback.to;
  if (from > to) [from, to] = [to, from];
  const setRange = (next) => {
    const p = new URLSearchParams(params);
    if (next.from) p.set('from', next.from);
    if (next.to) p.set('to', next.to);
    setParams(p, { replace: true });
  };
  return { from, to, setRange };
}

const IMPACT_STYLE = {
  High: 'bg-red-50 text-red-700',
  Moderate: 'bg-amber-50 text-amber-700',
  Managed: 'bg-primary-50 text-primary-700',
  Low: 'bg-slate-100 text-slate-600',
};

/**
 * Reports & AI Insights (SRSL-72): monthly KPIs, absences by weekday, faculty
 * workload bands, most affected classes and AI decision-support cards, with
 * CSV and PDF (print) export.
 */
export default function ReportsPage() {
  const { from, to, setRange } = useRange();
  const fromIso = toISODate(from);
  const toIso = toISODate(to);

  const { data: report, error, loading, reload } = useAsync(() => getReport(from, to), [fromIso, toIso]);
  const insights = useAsync(() => getInsights(from, to), [fromIso, toIso]);
  const ready = Boolean(report && !loading && !error);

  const rangeLabel = `${formatShortDate(from)} – ${formatShortDate(to)} ${to.getFullYear()}`;

  const exportCsv = () => {
    if (!report) return;
    const { kpis } = report;
    const rows = [
      ['KPI', 'Teacher absence days', kpis.absenceDays],
      ['KPI', 'Relief periods assigned', kpis.reliefsAssigned],
      ['KPI', 'Coverage', pct(kpis.coverage, 1)],
      ['KPI', 'Avg relief load (periods/teacher/week)', kpis.avgReliefLoad.toFixed(2)],
      ['KPI', 'Equity score', pct(kpis.equityScore, 1)],
      ['KPI', 'Gini index', kpis.giniIndex.toFixed(3)],
      ...report.weekday.map((d) => ['Absence days by weekday', d.day, d.days]),
      ...report.bands.map((b) => ['Workload band (teachers)', b.label, b.count]),
      ...report.affectedClasses.map((c) => ['Most affected class', `${c.label} ${c.subject}`, `${c.reliefPeriods} periods, ${pct(c.coverage)} covered`]),
    ];
    downloadText(`smartrelief-report-${fromIso}-to-${toIso}.csv`, toCSV(['Section', 'Item', 'Value'], rows));
  };

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        breadcrumb={['School Registry', 'Reports & AI Insights']}
        title="Reports & AI Insights"
        description={`Attendance and relief analysis for ${rangeLabel}.`}
        actions={
          <>
            <div className="flex items-center gap-2">
              <label className="sr-only" htmlFor="report-from">From</label>
              <input id="report-from" type="date" value={fromIso} max={toIso} onChange={(e) => setRange({ from: e.target.value })} className={`${inputClass} w-auto`} />
              <span className="text-slate-400" aria-hidden="true">–</span>
              <label className="sr-only" htmlFor="report-to">To</label>
              <input id="report-to" type="date" value={toIso} min={fromIso} onChange={(e) => setRange({ to: e.target.value })} className={`${inputClass} w-auto`} />
            </div>
            <Button variant="secondary" icon={Download} onClick={exportCsv} disabled={!ready}>Export CSV Data</Button>
            <Button icon={FileText} onClick={() => window.print()} disabled={!ready}>Export Official Report (PDF)</Button>
          </>
        }
      />

      {loading && <LoadingState label="Building report…" />}
      {error && <ErrorState error={error} onRetry={reload} />}
      {ready && <ReportBody report={report} rangeLabel={rangeLabel} insights={insights} />}
    </div>
  );
}

function ReportBody({ report, rangeLabel, insights }) {
  const { kpis } = report;
  const empty = kpis.absenceDays === 0 && kpis.reliefsAssigned === 0 && kpis.pending === 0;

  return (
    <div className="space-y-6">
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl bg-primary-50 px-4 py-2.5 text-sm text-primary-800">
        <span className="font-semibold">Generated from attendance &amp; relief logs</span>
        <span>{rangeLabel}</span>
        <span>{kpis.teacherCount} teaching staff</span>
      </p>

      {empty ? (
        <EmptyState title="No attendance or relief records in this range" message="Pick a different date range above." />
      ) : (
        <>
          <section aria-label="Key figures" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Teacher absences" value={kpis.absenceDays} suffix="days" icon={CalendarX}
              hint={`${kpis.fullDays} full days · ${kpis.halfDays} half days`} />
            <StatCard label="Relief periods assigned" value={kpis.reliefsAssigned} suffix="periods" icon={UserRoundCheck}
              hint={`${pct(kpis.coverage, 1)} of missed lessons covered${kpis.pending ? ` · ${kpis.pending} still pending` : ''}`} />
            <StatCard label="Avg relief load" value={kpis.avgReliefLoad.toFixed(1)} suffix="pds/wk" icon={Scale}
              hint={`Per teacher per week · weekly max ${RELIEF_WEEKLY_CAP}`} />
            <StatCard label="Equity & fairness score" value={pct(kpis.equityScore, 1)} icon={Users}
              tone={kpis.overCap ? 'danger' : 'default'}
              hint={`Gini index ${kpis.giniIndex.toFixed(2)} · ${kpis.overCap} over ceiling`} />
          </section>

          <div className="grid gap-6 lg:grid-cols-5">
            <WeekdayCard report={report} />
            <WorkloadCard report={report} />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <AffectedClassesCard classes={report.affectedClasses} rangeLabel={rangeLabel} />
            <InsightsCard state={insights} />
          </div>
        </>
      )}

      <footer className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white px-5 py-4 text-sm text-slate-500 shadow-sm">
        <span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-primary-600" aria-hidden="true" /> SmartRelief SL</span>
        <span>Admin sign-off: ______________________</span>
      </footer>
    </div>
  );
}

function Card({ title, subtitle, action, className = '', children }) {
  return (
    <section className={`break-inside-avoid rounded-2xl border border-slate-100 bg-white p-5 shadow-sm ${className}`}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
          {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function WeekdayCard({ report }) {
  return (
    <Card
      className="lg:col-span-3"
      title="Absence distribution by weekday"
      subtitle={`Teacher absence days across all ${report.kpis.teacherCount} staff (half-days count 0.5)`}
    >
      <div className="rounded-xl bg-surface p-3" aria-hidden="true">
        <Suspense fallback={<LoadingState label="Loading chart…" />}>
          <WeekdayAbsenceChart data={report.weekday} peakDay={report.peakDay} />
        </Suspense>
      </div>
      {/* The same numbers as a table, for screen readers. */}
      <table className="sr-only">
        <caption>Absence days by weekday</caption>
        <thead><tr><th>Day</th><th>Absence days</th></tr></thead>
        <tbody>{report.weekday.map((d) => <tr key={d.day}><td>{d.day}</td><td>{d.days}</td></tr>)}</tbody>
      </table>
      {report.peakDay && (
        <p className="mt-3 text-sm text-slate-600">
          <span className="font-semibold text-slate-900">{report.peakDay}</span> is the peak, with {pct(report.peakDayShare)} of absence days
          {report.peakDaySubject && <> ({report.peakDaySubject} needed the most cover)</>}.
        </p>
      )}
    </Card>
  );
}

function WorkloadCard({ report }) {
  const { bands, kpis } = report;
  return (
    <Card
      className="lg:col-span-2"
      title="Faculty workload distribution"
      subtitle={`Teachers grouped by their busiest week, against the ${RELIEF_WEEKLY_CAP}-period weekly ceiling.`}
      action={<span className="shrink-0 rounded-lg bg-primary-50 px-2 py-1 text-xs font-semibold text-primary-700">{kpis.teacherCount} teachers</span>}
    >
      <ul className="space-y-4">
        {bands.map((b) => {
          const over = b.id === 'over';
          return (
            <li key={b.id}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className={`font-medium ${over ? 'text-red-700' : 'text-slate-700'}`}>{b.label}</span>
                <span className={`font-semibold ${over && b.count ? 'text-red-700' : 'text-primary-700'}`}>
                  {b.count} teachers ({pct(b.share, 1)})
                </span>
              </div>
              <div
                className="mt-1.5 h-2 rounded-full bg-slate-100"
                role="progressbar" aria-label={b.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(b.share * 100)}
              >
                <div className={`h-2 rounded-full ${over ? 'bg-red-500' : 'bg-primary-600'}`} style={{ width: `${b.share * 100}%` }} />
              </div>
              <p className="mt-1 text-xs text-slate-500">{b.note}</p>
            </li>
          );
        })}
      </ul>
      <p className={`mt-4 flex items-center gap-2 rounded-xl px-3 py-2 text-sm ${kpis.overCap ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>
        {kpis.overCap ? <AlertTriangle className="h-4 w-4" aria-hidden="true" /> : <ShieldCheck className="h-4 w-4" aria-hidden="true" />}
        {kpis.overCap ? `${kpis.overCap} teacher(s) went over the weekly ceiling.` : 'No teacher went over the weekly ceiling.'}
      </p>
    </Card>
  );
}

function AffectedClassesCard({ classes, rangeLabel }) {
  return (
    <Card
      title="Most affected classes & subjects"
      subtitle={`Classes that needed the most relief cover, ${rangeLabel}.`}
      action={<AlertTriangle className="h-5 w-5 text-slate-400" aria-hidden="true" />}
    >
      {classes.length === 0 ? (
        <EmptyState title="No relief periods in this range" />
      ) : (
        <ul className="space-y-3">
          {classes.map((c) => (
            <li key={c.class_id} className="flex items-center gap-3 rounded-xl bg-surface p-3">
              <span className="grid h-11 w-14 shrink-0 place-items-center rounded-lg bg-primary-100 font-semibold text-primary-700">{c.label}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-slate-900">{c.subject}</p>
                <p className="text-xs text-slate-500">Grade {c.grade} · {c.reliefPeriods} relief periods</p>
              </div>
              <div className="text-right">
                <span className={`inline-block rounded-md px-2 py-0.5 text-xs font-semibold ${IMPACT_STYLE[c.impact]}`}>{c.impact} impact</span>
                <p className="mt-1 text-xs text-slate-500">{pct(c.coverage)} covered</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function InsightsCard({ state }) {
  const { data, error, loading, reload } = state;
  return (
    <Card
      title={<span className="flex items-center gap-2"><Sparkles className="h-5 w-5 text-primary-600" aria-hidden="true" />Decision-support insights</span>}
      subtitle={data && !loading && !error && (data.source === 'gemini' ? 'Generated by Gemini' : 'Rule-based suggestions')}
      action={
        <button type="button" onClick={reload} disabled={loading} className="no-print rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50" aria-label="Regenerate insights">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
        </button>
      }
    >
      {loading && <LoadingState label="Generating insights…" />}
      {error && <ErrorState error={error} onRetry={reload} />}
      {data && !loading && !error && (
        <ul className="space-y-3">
          {data.insights.map((card) => (
            <li key={card.id} className="break-inside-avoid rounded-xl border border-slate-100 bg-surface p-4">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <h3 className="font-semibold text-slate-900">{card.title}</h3>
                {card.tag && <span className="rounded-md bg-primary-50 px-2 py-0.5 text-xs font-semibold text-primary-700">{card.tag}</span>}
              </div>
              <Markdown>{card.markdown}</Markdown>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
