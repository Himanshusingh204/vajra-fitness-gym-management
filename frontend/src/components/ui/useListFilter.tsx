import { useState } from 'react';
import { Search } from 'lucide-react';

type Options<T> = {
  /** Names the controls, e.g. "members". */
  name: string;
  /** What the search box matches against. Leave out for no search box. */
  text?: (row: T) => string;
  /** The value rows are filtered by. Choices come from the rows themselves. */
  group?: (row: T) => string;
  groupName?: string;
  label?: (group: string) => string;
};

const words = (s: string) => {
  const w = s.toLowerCase().replaceAll('_', ' ');
  return w.charAt(0).toUpperCase() + w.slice(1);
};

/** Search box and filter for a list that is already loaded. Render `controls`, list `rows`. */
export function useListFilter<T>(all: T[] | undefined, { name, text, group, groupName = 'status', label = words }: Options<T>) {
  const [search, setSearch] = useState('');
  const [chosen, setChosen] = useState('');
  const list = all ?? [];
  const counts = new Map<string, number>();
  if (group) for (const row of list) counts.set(group(row), (counts.get(group(row)) ?? 0) + 1);
  const q = search.trim().toLowerCase();
  const rows = list.filter((r) => (!chosen || group?.(r) === chosen) && (!q || !!text?.(r).toLowerCase().includes(q)));
  const active = !!q || !!chosen;
  const clear = () => {
    setSearch('');
    setChosen('');
  };

  const controls = list.length > 0 && (
    <div className="flex flex-wrap items-center gap-2">
      {text && (
        <div className="relative w-full sm:w-56">
          <Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-muted)]" />
          <input type="search" className="input-field py-2! pl-9! text-sm" placeholder={`Search ${name}`} aria-label={`Search ${name}`} value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      )}
      {group && (counts.size > 1 || chosen) && (
        <select className="input-field w-auto! py-2! text-sm" aria-label={`Filter ${name} by ${groupName}`} value={chosen} onChange={(e) => setChosen(e.target.value)}>
          <option value="">Any {groupName} ({list.length})</option>
          {chosen && !counts.has(chosen) && <option value={chosen}>{label(chosen)} (0)</option>}
          {[...counts].map(([g, n]) => <option key={g} value={g}>{label(g)} ({n})</option>)}
        </select>
      )}
      {active && <button type="button" onClick={clear} className="min-h-9 px-2 text-sm font-semibold text-[var(--color-primary)] hover:underline">Clear</button>}
    </div>
  );
  /** Shown when there are rows but none match. */
  const noMatch = list.length > 0 && rows.length === 0 && (
    <p role="status" className="p-8 text-center text-[var(--color-muted)]">No {name} match. Change the search or filter to see more.</p>
  );
  return { rows, controls, noMatch };
}
