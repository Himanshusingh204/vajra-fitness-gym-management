import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getMyHours, saveMyHours, type WorkingHour } from '../../api/booking.api';
import { errorText } from '../../utils/errorText';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
// The server counts from Sunday.
const weekdayOf = (row: number) => (row + 1) % 7;
const HOURS = Array.from({ length: 16 }, (_, i) => (i + 6) * 60);
const clock = (minute: number) => new Date(2000, 0, 1, minute / 60).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

function Editor({ saved }: { saved: WorkingHour[] }) {
  const qc = useQueryClient();
  const [hours, setHours] = useState(saved);
  const save = useMutation({
    mutationFn: () => saveMyHours(hours),
    onSuccess: (next) => qc.setQueryData(['my-hours'], next),
  });
  const set = (weekday: number, next: WorkingHour | null) => {
    save.reset();
    setHours([...hours.filter((h) => h.weekday !== weekday), ...(next ? [next] : [])]);
  };
  const pick = (label: string, value: number, options: number[], onChange: (v: number) => void) => (
    <select aria-label={label} className="input-field w-auto py-2! text-sm" value={value} onChange={(e) => onChange(Number(e.target.value))}>
      {options.map((m) => <option key={m} value={m}>{clock(m)}</option>)}
    </select>
  );

  return (
    <form className="space-y-1" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      {DAYS.map((day, row) => {
        const weekday = weekdayOf(row);
        const h = hours.find((x) => x.weekday === weekday);
        return (
          <div key={day} className="flex min-h-14 flex-wrap items-center gap-3 border-b border-[var(--color-border)] py-2 last:border-0">
            <label className="flex w-36 cursor-pointer items-center gap-2.5 text-sm font-semibold text-[var(--color-deepgray)]">
              <input type="checkbox" className="h-4 w-4 accent-[var(--color-primary)]" checked={!!h} onChange={(e) => set(weekday, e.target.checked ? { weekday, startMinute: 9 * 60, endMinute: 18 * 60 } : null)} />
              {day}
            </label>
            {h ? (
              <div className="flex items-center gap-2 text-sm text-[var(--color-muted)]">
                {pick(`${day} from`, h.startMinute, HOURS.slice(0, -1), (startMinute) => set(weekday, { ...h, startMinute, endMinute: Math.max(h.endMinute, startMinute + 60) }))}
                to
                {pick(`${day} until`, h.endMinute, HOURS.filter((m) => m > h.startMinute), (endMinute) => set(weekday, { ...h, endMinute }))}
              </div>
            ) : (
              <span className="text-sm text-[var(--color-muted)]">{hours.length ? 'Day off' : 'Open, 6 am to 9 pm'}</span>
            )}
          </div>
        );
      })}
      <div className="flex flex-wrap items-center gap-3 pt-4">
        <button type="submit" className="btn-primary min-h-11" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save hours'}</button>
        {save.isSuccess && <p role="status" className="text-sm font-semibold text-green-700 dark:text-green-400">Saved. Members now see these times.</p>}
        {save.isError && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{errorText(save.error)}</p>}
      </div>
    </form>
  );
}

export default function WorkingHours() {
  const { data, isLoading, isError } = useQuery({ queryKey: ['my-hours'], queryFn: getMyHours });
  return (
    <section className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
      <h2 className="text-lg font-bold dark:text-white">Working hours</h2>
      <p className="mt-1 mb-4 text-sm text-[var(--color-muted)]">Members can only book you in these hours. With nothing ticked, every day is open. Sessions already booked stay as they are.</p>
      {isLoading ? <p className="text-sm text-[var(--color-muted)]">Loading…</p> : isError || !data ? <p role="alert" className="text-sm">Could not load your hours.</p> : <Editor saved={data} />}
    </section>
  );
}
