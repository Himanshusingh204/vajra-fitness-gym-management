import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { getMyDays } from '../../api/tracker.api';
import { METRICS, shown, todayKey } from './trackerMetrics';

/** Today's steps, water, sleep and workout on the member home. */
export default function TodayStrip() {
  // Same key as the tracker page, so both show one copy.
  const { data } = useQuery({ queryKey: ['myDays'], queryFn: () => getMyDays() });
  const today = data?.days.find((d) => d.date === todayKey());
  if (!data) return null;
  return (
    <section aria-labelledby="today-strip" className="card mb-6 rounded-xl">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 id="today-strip" className="font-bold">Your day so far</h2>
        <span className="flex gap-4 text-sm font-semibold text-[var(--color-primary)]"><Link to="/dashboard/tracker" className="hover:underline">Log</Link><Link to="/dashboard/analytics" className="hover:underline">Analytics</Link></span>
      </div>
      <ul className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {METRICS.map((m) => {
          const value = today?.[m.key] ?? 0;
          const Icon = m.icon;
          return (
            <li key={m.key}>
              <p className="flex items-center gap-1.5 text-sm text-[var(--color-muted)]"><Icon className="h-4 w-4" style={{ color: m.color }} aria-hidden="true" />{m.label}</p>
              <p className="text-sm text-[var(--color-muted)]"><b className="text-lg tabular-nums text-[var(--color-deepgray)]">{shown(m, value).toLocaleString('en-IN')}</b> / {shown(m, m.goal).toLocaleString('en-IN')} {m.unit}</p>
              <div aria-hidden="true" className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--color-border)]"><div className="h-full rounded-full" style={{ width: `${Math.min(100, (value / m.goal) * 100)}%`, background: m.color }} /></div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
