import { Link } from 'react-router';
import { Reveal } from './Reveal';
import RichText from './RichText';
import { usePageMeta } from '../hooks/usePageMeta';

export type LegalSection = { title: string; body?: string[]; list?: string[] };

const PAGES = [['Terms & Conditions', '/terms'], ['Privacy Policy', '/privacy'], ['Cookie Policy', '/cookies'], ['Refund Policy', '/refund'], ['Delete Account', '/delete-account']];

// Shared layout of the policy pages: a short version first, then every point in full.
export default function LegalPage({ path, title, updated, short, sections }: { path: string; title: string; updated: string; short: string[]; sections: LegalSection[] }) {
  usePageMeta(undefined, undefined, path);
  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-4 pb-20 pt-10 sm:px-6 lg:grid-cols-[15rem_minmax(0,1fr)] lg:px-8">
      <nav aria-label="Policies" className="self-start lg:sticky lg:top-24">
        <ul className="flex flex-wrap gap-2 lg:flex-col">
          {PAGES.map(([label, to]) => (
            <li key={to}>
              <Link to={to} aria-current={to === path ? 'page' : undefined} className={`flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold transition-colors ${to === path ? 'bg-[var(--color-primary)]/10 text-[var(--color-primary)]' : 'text-[var(--color-charcoal)] hover:text-[var(--color-primary)]'}`}>{label}</Link>
            </li>
          ))}
        </ul>
      </nav>
      <article className="min-w-0 leading-relaxed text-[var(--color-charcoal)]">
        <h1 className="text-4xl font-extrabold tracking-tight text-[var(--color-deepgray)] sm:text-5xl">{title}</h1>
        <p className="mt-3 text-sm text-[var(--color-muted)]">Last updated: {updated}</p>
        <Reveal className="card mt-8 p-6">
          <h2 className="text-lg font-bold text-[var(--color-deepgray)]">The short version</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5">{short.map((s) => <li key={s}><RichText text={s} /></li>)}</ul>
          <p className="mt-4 text-sm text-[var(--color-muted)]">This summary is here to help. The full text below is what counts.</p>
        </Reveal>
        {sections.map((s, i) => (
          <section key={s.title} className="mt-10">
            <h2 className="text-xl font-bold text-[var(--color-primary)]">{i + 1}. {s.title}</h2>
            {s.body?.map((p) => <p key={p} className="mt-3"><RichText text={p} /></p>)}
            {s.list && <ul className="mt-3 list-disc space-y-2 pl-5">{s.list.map((l) => <li key={l}><RichText text={l} /></li>)}</ul>}
          </section>
        ))}
      </article>
    </div>
  );
}
