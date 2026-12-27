import { useMemo, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Droplets, Dumbbell, Footprints, Loader2, Moon, Plus, type LucideIcon } from 'lucide-react';
import { getMyDays, saveMyDay, type TrackerDay } from '../../api/tracker.api';
import { BarChart } from '../../components/charts';
import PageHeader from '../../components/ui/PageHeader';

type MetricKey = Exclude<keyof TrackerDay, 'date'>;
type Metric = {
  key: MetricKey; label: string; icon: LucideIcon; goal: number; max: number;
  /** Stored units in one shown unit: sleep is kept in minutes and shown in hours. */
  per: number; unit: string; adds: [number, string][];
};

// Keep goals, limits and steps the same as mobile/app/tracker.tsx.
const METRICS: Metric[] = [
  { key: 'steps', label: 'Steps', icon: Footprints, goal: 8000, max: 100_000, per: 1, unit: 'steps', adds: [[1000, '1,000'], [2500, '2,500']] },
  { key: 'waterMl', label: 'Water', icon: Droplets, goal: 2500, max: 20_000, per: 1, unit: 'ml', adds: [[250, '250 ml'], [500, '500 ml']] },
  { key: 'sleepMinutes', label: 'Sleep', icon: Moon, goal: 480, max: 1440, per: 60, unit: 'hours', adds: [[30, '30 min'], [60, '1 hour']] },
  { key: 'activeMinutes', label: 'Workout', icon: Dumbbell, goal: 30, max: 1440, per: 1, unit: 'min', adds: [[15, '15 min'], [30, '30 min']] },
];

const KEY = ['myDays'];
const EMPTY = { steps: 0, waterMl: 0, sleepMinutes: 0, activeMinutes: 0 };
const shown = (m: Metric, value: number) => Math.round((value / m.per) * 10) / 10;

// The gym's calendar day, which is what the server checks against.
const todayKey = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

function MetricCard({ metric: m, value, onSave }: { metric: Metric; value: number; onSave: (value: number) => void }) {
  const [draft, setDraft] = useState('');
  const Icon = m.icon;
  const percent = Math.min(100, Math.round((value / m.goal) * 100));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSave(Math.round(Number(draft) * m.per));
    setDraft('');
  };

  return (
    <section aria-label={m.label} className="min-w-0 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-5">
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary)]/10 text-[var(--color-primary)]"><Icon className="h-5 w-5" /></span>
        <h3 className="font-bold text-[var(--color-deepgray)]">{m.label}</h3>
        <span className="ml-auto text-sm font-semibold text-[var(--color-muted)]">{percent >= 100 ? 'Goal reached' : `${percent}%`}</span>
      </div>
      <p aria-live="polite" className="mt-3 text-sm text-[var(--color-muted)]">
        <span className="text-2xl font-extrabold tabular-nums text-[var(--color-deepgray)]">{shown(m, value).toLocaleString('en-IN')}</span>
        {' '}of {shown(m, m.goal).toLocaleString('en-IN')} {m.unit}
      </p>
      <div role="progressbar" aria-label={`${m.label} goal`} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--color-border)]">
        <div className="h-full rounded-full bg-[var(--color-primary)] transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${percent}%` }} />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        {m.adds.map(([amount, label]) => (
          <button key={amount} type="button" aria-label={`Add ${label} to ${m.label.toLowerCase()}`} disabled={value >= m.max} onClick={() => onSave(Math.min(m.max, value + amount))}
            className="inline-flex min-h-11 items-center justify-center gap-1 rounded-lg border border-[var(--color-border)] px-2 text-sm font-semibold text-[var(--color-deepgray)] transition-colors hover:border-[var(--color-primary)] disabled:opacity-50 motion-reduce:transition-none">
            <Plus className="h-4 w-4" aria-hidden="true" />{label}
          </button>
        ))}
      </div>
      <form onSubmit={submit} className="mt-2 flex gap-2">
        <input type="number" inputMode="decimal" required min={0} max={m.max / m.per} step={m.per === 1 ? 1 : 'any'} value={draft} onChange={(e) => setDraft(e.target.value)}
          aria-label={`Set today's ${m.label.toLowerCase()} in ${m.unit}`} placeholder={`Set total (${m.unit})`} className="input-field min-h-11 min-w-0 flex-1" />
        <button type="submit" aria-label={`Save ${m.label.toLowerCase()}`} className="min-h-11 rounded-lg px-3 text-sm font-bold text-[var(--color-primary)]">Save</button>
      </form>
    </section>
  );
}

export default function Tracker() {
  const queryClient = useQueryClient();
  const { data, isPending, isError, refetch } = useQuery({ queryKey: KEY, queryFn: getMyDays });
  const [chartKey, setChartKey] = useState<MetricKey>('steps');
  const chosen = METRICS.find((m) => m.key === chartKey)!;

  const save = useMutation({
    mutationKey: KEY,
    mutationFn: saveMyDay,
    // One at a time, so quick taps reach the server in order.
    scope: { id: 'tracker' },
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey: KEY }) === 1) return queryClient.invalidateQueries({ queryKey: KEY });
    },
  });

  const days = data?.days;
  const today = days?.find((d) => d.date === todayKey()) ?? EMPTY;

  const setToday = (key: MetricKey, value: number) => {
    const date = todayKey();
    void queryClient.cancelQueries({ queryKey: KEY });
    queryClient.setQueryData<{ days: TrackerDay[] }>(KEY, (old) => old && {
      days: old.days.some((d) => d.date === date)
        ? old.days.map((d) => (d.date === date ? { ...d, [key]: value } : d))
        : [...old.days.slice(1), { ...EMPTY, date, [key]: value }],
    });
    save.mutate({ date, [key]: value });
  };

  const series = useMemo(() => [{
    name: chosen.label,
    data: (days ?? []).map((d) => ({
      label: new Date(`${d.date}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'UTC' }),
      value: shown(chosen, d[chosen.key]),
    })),
  }], [days, chosen]);
  const config = useMemo(() => ({ height: 240, animate: !window.matchMedia('(prefers-reduced-motion: reduce)').matches }), []);

  return (
    <div className="max-w-5xl">
      <PageHeader title="Daily tracker" description="Log your steps, water, sleep and workout for today." />
      {isPending ? (
        <p role="status" className="flex items-center gap-2 p-8 text-[var(--color-muted)]"><Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> Loading your day</p>
      ) : isError ? (
        <div role="alert" className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 text-center">
          <p className="text-[var(--color-deepgray)]">We couldn’t load your tracker.</p>
          <button type="button" onClick={() => refetch()} className="btn-primary mt-4">Try again</button>
        </div>
      ) : (
        <>
          {save.isError && <p role="alert" className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-300">That was not saved. Check your connection and try again.</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            {METRICS.map((m) => <MetricCard key={m.key} metric={m} value={today[m.key]} onSave={(value) => setToday(m.key, value)} />)}
          </div>
          <section aria-labelledby="tracker-week" className="mt-6 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-[var(--color-deepgray)] sm:p-5">
            <h3 id="tracker-week" className="font-bold">Last 7 days</h3>
            <div role="group" aria-label="Choose what to show" className="my-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {METRICS.map((m) => (
                <button key={m.key} type="button" aria-pressed={m.key === chartKey} onClick={() => setChartKey(m.key)}
                  className={`min-h-11 rounded-lg border px-3 text-sm font-semibold ${m.key === chartKey ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/10 text-[var(--color-primary)]' : 'border-[var(--color-border)] text-[var(--color-muted)]'}`}>
                  {m.label}
                </button>
              ))}
            </div>
            <div aria-hidden="true"><BarChart series={series} config={config} /></div>
            <ul className="sr-only">
              {series[0].data.map((d) => <li key={d.label}>{d.label}: {d.value} {chosen.unit}</li>)}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
