import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { ArrowUpRight, type LucideIcon } from 'lucide-react';
import { Counter } from '../Counter';

type Tone = 'primary' | 'good' | 'warn' | 'plain';

const TONES: Record<Tone, string> = {
  primary: 'bg-[var(--color-primary)]/10 text-[var(--color-primary)]',
  good: 'bg-[var(--color-secondary)]/10 text-[var(--color-secondary)]',
  warn: 'bg-[var(--color-accent)]/15 text-[var(--color-accent)]',
  plain: 'bg-[var(--color-steel)]/10 text-[var(--color-steel)]',
};

type Props = {
  label: string;
  /** Numbers count up; text is shown as it is. */
  value: number | string;
  prefix?: string;
  hint?: ReactNode;
  icon: LucideIcon;
  tone?: Tone;
  /** Makes the whole tile open that page. */
  to?: string;
};

export default function StatTile({ label, value, prefix, hint, icon: Icon, tone = 'plain', to }: Props) {
  const body = (
    <>
      <div className="flex items-center justify-between">
        <span className={`tile-icon flex h-10 w-10 items-center justify-center rounded-xl ${TONES[tone]}`} aria-hidden="true"><Icon className="h-[18px] w-[18px]" /></span>
        {to && <ArrowUpRight className="h-4 w-4 text-[var(--color-muted)] opacity-0 transition-[opacity,transform] duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden="true" />}
      </div>
      <p className="mt-4 text-sm font-medium text-[var(--color-muted)]">{label}</p>
      <p className="mt-0.5 truncate text-2xl font-extrabold tabular-nums tracking-tight text-[var(--color-deepgray)] sm:text-[1.75rem]">
        {typeof value === 'number' ? <Counter end={value} prefix={prefix} duration={900} /> : value}
      </p>
      {hint && <p className="mt-1 text-xs text-[var(--color-muted)]">{hint}</p>}
    </>
  );
  const box = 'tile group relative block h-full overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-5';
  return to ? <Link to={to} className={`${box} lift hover:border-[var(--color-border-strong)]`}>{body}</Link> : <div className={box}>{body}</div>;
}
