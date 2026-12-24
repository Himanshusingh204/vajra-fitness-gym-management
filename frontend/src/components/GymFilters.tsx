import { startTransition, useOptimistic, useState, type ReactNode } from 'react';
import { ChevronDown, LocateFixed } from 'lucide-react';
import type { FilterOption } from '../api/gym.api';
import { PRICE_BANDS, pickedList } from '../utils/gymFilters';
import { Stars } from './Stars';

export type GymFilterValues = Record<string, string>;
const SHORT_LIST = 6;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details open className="group border-b border-[var(--color-border)] py-4 first:pt-0 last:border-0 last:pb-0">
      <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-bold text-[var(--color-deepgray)] [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown className="h-4 w-4 text-[var(--color-muted)] transition-transform duration-200 group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="details-body pt-2">{children}</div>
    </details>
  );
}

function CheckList({ options, value, onChange }: { options: FilterOption[]; value?: string; onChange: (value: string) => void }) {
  const [all, setAll] = useState(false);
  // The URL updates a moment later; the tick should not wait for it.
  const [picked, setPicked] = useOptimistic(pickedList(value));
  const toggle = (name: string) => {
    const next = picked.includes(name) ? picked.filter((p) => p !== name) : [...picked, name];
    startTransition(() => {
      setPicked(next);
      onChange(next.join(','));
    });
  };
  // Ticked choices stay visible even when the list is short.
  const shown = all ? options : options.filter((o, i) => i < SHORT_LIST || picked.includes(o.name));
  return (
    <>
      {shown.map((o) => (
        <label key={o.name} className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm text-[var(--color-charcoal)] hover:text-[var(--color-primary)]">
          <input
            type="checkbox"
            className="check"
            checked={picked.includes(o.name)}
            onChange={() => toggle(o.name)}
          />
          <span className="min-w-0 flex-1 truncate">{o.name}</span>
          <span className="text-xs tabular-nums text-[var(--color-muted)]">{o.total}</span>
        </label>
      ))}
      {options.length > SHORT_LIST && (
        <button type="button" onClick={() => setAll(!all)} className="min-h-9 text-sm font-semibold text-[var(--color-primary)] hover:underline">
          {all ? 'See less' : `See all ${options.length}`}
        </button>
      )}
    </>
  );
}

type Props = {
  cities: FilterOption[];
  facilities: FilterOption[];
  filters: GymFilterValues;
  onChange: (patch: GymFilterValues) => void;
  near: boolean;
  onNear: () => void;
  geoError: string;
};

export default function GymFilters({ cities, facilities, filters, onChange, near, onNear, geoError }: Props) {
  const row = (active: boolean) =>
    `flex min-h-9 w-full items-center gap-2 rounded-md text-left text-sm transition-colors hover:text-[var(--color-primary)] ${active ? 'font-bold text-[var(--color-primary)]' : 'text-[var(--color-charcoal)]'}`;

  return (
    <div>
      <Section title="Location">
        <button type="button" aria-pressed={near} onClick={onNear} className={`${near ? 'btn-primary' : 'btn-outline'} mb-2 min-h-11 w-full`}>
          <LocateFixed className="h-4 w-4" aria-hidden="true" /> {near ? 'Showing gyms near me' : 'Gyms near me'}
        </button>
        {geoError && <p role="alert" className="mb-2 text-sm text-[var(--color-primary)]">{geoError}</p>}
        <CheckList options={cities} value={filters.city} onChange={(city) => onChange({ city })} />
      </Section>

      <Section title="Member reviews">
        {[4, 3, 2].map((n) => {
          const active = filters.minRating === String(n);
          return (
            <button key={n} type="button" aria-pressed={active} aria-label={`${n} stars and up`} onClick={() => onChange({ minRating: active ? '' : String(n) })} className={row(active)}>
              <Stars rating={n} /> & up
            </button>
          );
        })}
      </Section>

      <Section title="Plan price">
        {PRICE_BANDS.map(([label, min, max]) => {
          const active = (filters.minPrice ?? '') === min && (filters.maxPrice ?? '') === max;
          return (
            <button key={label} type="button" aria-pressed={active} onClick={() => onChange(active ? { minPrice: '', maxPrice: '' } : { minPrice: min, maxPrice: max })} className={row(active)}>
              {label}
            </button>
          );
        })}
        <form
          key={`${filters.minPrice}-${filters.maxPrice}`}
          className="mt-2 flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            onChange({ minPrice: String(data.get('min')), maxPrice: String(data.get('max')) });
          }}
        >
          <input name="min" type="number" min={0} inputMode="numeric" defaultValue={filters.minPrice} placeholder="₹ Min" aria-label="Minimum price" className="input-field min-h-11 min-w-0 px-2" />
          <input name="max" type="number" min={0} inputMode="numeric" defaultValue={filters.maxPrice} placeholder="₹ Max" aria-label="Maximum price" className="input-field min-h-11 min-w-0 px-2" />
          <button type="submit" className="btn-outline min-h-11 shrink-0 px-3">Go</button>
        </form>
      </Section>

      {facilities.length > 0 && (
        <Section title="Facilities">
          <CheckList options={facilities} value={filters.facility} onChange={(facility) => onChange({ facility })} />
        </Section>
      )}
    </div>
  );
}
