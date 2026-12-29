import { useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { CalendarCheck, Flame, NotebookPen, TrendingDown, TrendingUp } from 'lucide-react';
import { Link } from 'react-router';
import { getMyDays, getMySummary } from '../../api/tracker.api';
import { LineChart } from '../../components/charts';
import PageHeader from '../../components/ui/PageHeader';
import StatTile from '../../components/ui/StatTile';
import { METRICS, shown, type MetricKey } from './trackerMetrics';

const RANGES = [7, 30, 90];

/** The member's own numbers from the daily tracker. The phone and desktop apps read the same summary. */
export default function Analytics() {
  const [days, setDays] = useState(30);
  const [chartKey, setChartKey] = useState<MetricKey>('steps');
  const summary = useQuery({ queryKey: ['myDays', 'summary', days], queryFn: () => getMySummary(days), placeholderData: keepPreviousData });
  const log = useQuery({ queryKey: ['myDays', 'range', days], queryFn: () => getMyDays(days), placeholderData: keepPreviousData });
  const chosen = METRICS.find((m) => m.key === chartKey)!;
  const series = useMemo(() => [{
    name: chosen.label,
    data: (log.data?.days ?? []).map((d) => ({ label: new Date(`${d.date}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }), value: shown(chosen, d[chosen.key]) })),
  }], [log.data, chosen]);
  const config = useMemo(() => ({ height: 260, showArea: true, showPoints: days <= 30, animate: !window.matchMedia('(prefers-reduced-motion: reduce)').matches }), [days]);
  const data = summary.data;

  return (
    <div className="max-w-5xl">
      <PageHeader
        title="My analytics"
        description="Worked out for you from your daily tracker and gym visits."
        actions={
          <div role="group" aria-label="Period" className="flex rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-1">
            {RANGES.map((r) => (
              <button key={r} type="button" aria-pressed={r === days} onClick={() => setDays(r)} className={`min-h-10 rounded-md px-3 text-sm font-semibold ${r === days ? 'bg-[var(--color-primary)]/10 text-[var(--color-primary)]' : 'text-[var(--color-muted)]'}`}>{r} days</button>
            ))}
          </div>
        }
      />
      {summary.isError || log.isError ? (
        <div role="alert" className="card p-8 text-center">
          <p>We couldn’t load your numbers.</p>
          <button type="button" onClick={() => { void summary.refetch(); void log.refetch(); }} className="btn-primary mt-4">Try again</button>
        </div>
      ) : !data ? (
        <div role="status" aria-label="Loading" className="h-80 animate-pulse rounded-xl bg-gray-100 dark:bg-white/5" />
      ) : (
        <div className="space-y-6">
          <div className="stagger grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 max-lg:[&>:last-child]:col-span-2">
            <StatTile label="Streak" value={data.streak} hint={data.streak === 1 ? 'day in a row' : 'days in a row'} icon={Flame} tone="warn" to="/dashboard/tracker" />
            <StatTile label="Days logged" value={data.daysLogged} hint={`of the last ${data.days}`} icon={NotebookPen} tone="primary" to="/dashboard/tracker" />
            <StatTile label="Gym visits" value={data.visits} hint={`in ${data.days} days`} icon={CalendarCheck} tone="good" to="/dashboard/attendance" />
          </div>
          {data.daysLogged === 0 && <p className="card">Nothing logged in this period. <Link to="/dashboard/tracker" className="font-semibold text-[var(--color-primary)] underline">Log today</Link> on the website or in the app, and your numbers show up here.</p>}

          <div className="grid gap-4 sm:grid-cols-2">
            {METRICS.map((m) => {
              const { average, best, goalDays, previousAverage, goal } = data.metrics[m.key];
              const change = previousAverage ? Math.round(((average - previousAverage) / previousAverage) * 100) : null;
              const Trend = (change ?? 0) < 0 ? TrendingDown : TrendingUp;
              const Icon = m.icon;
              return (
                <section key={m.key} aria-label={m.label} className="card rounded-xl">
                  <div className="flex items-center gap-3">
                    <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ color: m.color, background: `color-mix(in srgb, ${m.color} 14%, transparent)` }}><Icon className="h-5 w-5" /></span>
                    <h3 className="font-bold">{m.label}</h3>
                    {change !== null && average > 0 && <span className="ml-auto inline-flex items-center gap-1 text-sm font-semibold text-[var(--color-muted)]"><Trend className="h-4 w-4" aria-hidden="true" />{change > 0 ? '+' : ''}{change}% on the {data.days} days before</span>}
                  </div>
                  <p className="mt-3 text-sm text-[var(--color-muted)]"><span className="display text-4xl">{shown(m, average).toLocaleString('en-IN')}</span> {m.unit} on an average day</p>
                  <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-[var(--color-border)] pt-3 text-sm">
                    {[['Goal', shown(m, goal)], ['Best', shown(m, best)], ['Goal days', goalDays]].map(([name, value]) => (
                      <div key={name}><dt className="text-xs text-[var(--color-muted)]">{name}</dt><dd className="font-bold tabular-nums">{value.toLocaleString('en-IN')}</dd></div>
                    ))}
                  </dl>
                </section>
              );
            })}
          </div>

          <section aria-labelledby="trend" className="card rounded-xl">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h3 id="trend" className="font-bold">Day by day</h3>
              <select aria-label="What to show" value={chartKey} onChange={(e) => setChartKey(e.target.value as MetricKey)} className="input-field w-auto min-w-40">
                {METRICS.map((m) => <option key={m.key} value={m.key}>{m.label} ({m.unit})</option>)}
              </select>
            </div>
            <div aria-hidden="true"><LineChart series={series} config={config} /></div>
            <ul className="sr-only">{series[0].data.map((d) => <li key={d.label}>{d.label}: {d.value} {chosen.unit}</li>)}</ul>
          </section>
        </div>
      )}
    </div>
  );
}
