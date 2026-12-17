'use client';
export const periods = [
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 3 months' },
  { value: 'ytd', label: 'This year' },
] as const;
export type Period = typeof periods[number]['value'];
export function periodStart(period: Period, now = new Date()) {
  if (period === 'ytd') return Date.UTC(now.getUTCFullYear(), 0, 1);
  const days = period === '7d' ? 7 : period === '90d' ? 90 : 30;
  return now.getTime() - days * 86400000;
}
export default function AnalyticsPeriod({ value, onChange, id }: {
  value: Period; onChange: (value: Period) => void; id: string;
}) {
  return <label htmlFor={id} className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-400">
    Period
    <select id={id} value={value} onChange={event => onChange(event.target.value as Period)}
      className="min-h-10 rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm font-semibold text-white">
      {periods.map(period => <option key={period.value} value={period.value}>{period.label}</option>)}
    </select>
  </label>;
}
