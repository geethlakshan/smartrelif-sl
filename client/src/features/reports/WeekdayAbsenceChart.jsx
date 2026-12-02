import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

/**
 * Monthly Absence Distribution by Weekday (SRSL-72).
 *
 * One series (absence days per weekday), so one colour and no legend: the card
 * title names it. The peak day uses the darker step of the same blue to stand
 * out without adding a new colour. This file is lazy-loaded by the page
 * because Recharts is the biggest library in the app; the rest of the screen
 * shows first.
 */
const BAR = '#8bb8e5'; // primary-300
const PEAK = '#0b63a8'; // primary-600

function ChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const { day, days } = payload[0].payload;
  return (
    <div className="rounded-lg border border-slate-100 bg-white px-3 py-2 text-xs shadow-md">
      <p className="font-semibold text-slate-900">{day}</p>
      <p className="text-slate-600">{days} absence day{days === 1 ? '' : 's'}</p>
    </div>
  );
}

export default function WeekdayAbsenceChart({ data, peakDay }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} margin={{ top: 24, right: 8, bottom: 0, left: -16 }} barCategoryGap="28%">
        <CartesianGrid vertical={false} stroke="#e2e8f0" strokeDasharray="3 3" />
        <XAxis dataKey="short" tickLine={false} axisLine={false} tick={{ fill: '#475569', fontSize: 12 }} />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: '#94a3b8', fontSize: 11 }} />
        <Tooltip content={<ChartTooltip />} cursor={{ fill: '#eef5fc' }} />
        <Bar dataKey="days" radius={[4, 4, 0, 0]} isAnimationActive={false}>
          {data.map((d) => (
            <Cell key={d.day} fill={d.day === peakDay ? PEAK : BAR} />
          ))}
          <LabelList dataKey="days" position="top" style={{ fill: '#334155', fontSize: 12, fontWeight: 600 }} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
