import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowRight, BookOpen, Search } from 'lucide-react';
import NotFoundPage from './NotFoundPage';
import { CONTENT } from './docs/content';
import { Reveal } from '../components/Reveal';
import RichText from '../components/RichText';
import { usePageMeta } from '../hooks/usePageMeta';
import { DOCS, DOC_GROUPS } from '../utils/docsIndex';

const idOf = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const wordsOf = (slug: string) => CONTENT[slug].sections.flatMap((s) => [s.title, ...(s.body ?? []), ...(s.list ?? [])]).join(' ').toLowerCase();

export default function DocsPage() {
  const { slug } = useParams();
  const [query, setQuery] = useState('');
  const doc = DOCS.find((d) => d.slug === slug);
  usePageMeta(undefined, undefined, doc ? `/docs/${doc.slug}` : '/docs');
  if (slug && !doc) return <NotFoundPage />;

  const q = query.trim().toLowerCase();
  const found = DOCS.filter((d) => !q || `${d.title} ${d.summary}`.toLowerCase().includes(q) || wordsOf(d.slug).includes(q));
  const content = doc && CONTENT[doc.slug];

  return (
    <div className="mx-auto grid max-w-7xl gap-8 px-4 pb-20 pt-8 sm:px-6 lg:grid-cols-[16rem_minmax(0,1fr)] lg:px-8">
      <aside className="self-start lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:pr-2">
        <div className="relative">
          <Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-muted)]" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} className="input-field min-h-11 pl-9!" placeholder="Search the docs" aria-label="Search the documentation" />
        </div>
        <p role="status" className="mt-2 text-sm text-[var(--color-muted)]">{q && (found.length ? `${found.length} article${found.length === 1 ? '' : 's'} found` : 'Nothing found. Try a shorter word.')}</p>
        {/* On a phone the list would push the article down, so it only shows while searching (the front page has cards). */}
        <nav aria-label="Articles" className={q ? '' : 'hidden lg:block'}>
          {DOC_GROUPS.map((group) => {
            const items = found.filter((d) => d.group === group);
            return items.length > 0 && (
              <div key={group} className="mt-4">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--color-muted)]">{group}</h2>
                <ul className="mt-1">
                  {items.map((d) => (
                    <li key={d.slug}>
                      <Link to={`/docs/${d.slug}`} onClick={() => setQuery('')} aria-current={d.slug === slug ? 'page' : undefined}
                        className={`flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold transition-colors lg:min-h-9 ${d.slug === slug ? 'bg-[var(--color-primary)]/10 text-[var(--color-primary)]' : 'text-[var(--color-charcoal)] hover:text-[var(--color-primary)]'}`}>
                        {d.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </nav>
      </aside>

      {!doc || !content ? (
        <div className="min-w-0">
          <h1 className="display text-4xl sm:text-6xl">Documentation</h1>
          <p className="mt-3 max-w-2xl text-lg text-[var(--color-muted)]">
            Everything about Kavach, explained in plain words. Want steps with pictures instead? Open the <RichText text="[[/guide|user guide]]" />.
          </p>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2">
            {found.map((d, i) => (
              <Reveal as="li" key={d.slug} delay={(i % 2) * 60}>
                <Link to={`/docs/${d.slug}`} className="card group flex h-full flex-col p-5 transition-colors hover:border-[var(--color-primary)]">
                  <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-muted)]">{d.group}</span>
                  <span className="mt-2 flex items-center gap-2 text-lg font-bold text-[var(--color-deepgray)] group-hover:text-[var(--color-primary)]">{d.title} <ArrowRight aria-hidden="true" className="h-4 w-4 transition-transform motion-safe:group-hover:translate-x-1" /></span>
                  <span className="mt-1 text-[var(--color-muted)]">{d.summary}</span>
                </Link>
              </Reveal>
            ))}
          </ul>
        </div>
      ) : (
        <article key={doc.slug} className="min-w-0">
          <nav aria-label="Breadcrumb" className="text-sm text-[var(--color-muted)]"><Link to="/docs" className="inline-flex min-h-11 items-center font-semibold text-[var(--color-primary)] hover:underline">Documentation</Link> / {doc.group}</nav>
          <h1 className="border-b border-[var(--color-border)] pb-3 text-3xl font-extrabold tracking-tight text-[var(--color-deepgray)] sm:text-4xl">{doc.title}</h1>
          <div className="mt-5 grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_18rem]">
            <aside aria-label="Quick facts" className="card overflow-hidden xl:order-2">
              <p className="flex items-center gap-2 bg-[var(--color-primary)]/10 px-4 py-3 font-bold text-[var(--color-deepgray)]"><BookOpen aria-hidden="true" className="h-4 w-4 text-[var(--color-primary)]" /> Quick facts</p>
              <dl className="divide-y divide-[var(--color-border)] px-4 text-sm">
                {content.facts.map(([k, v]) => (
                  <div key={k} className="grid grid-cols-2 gap-3 py-2.5"><dt className="font-semibold text-[var(--color-charcoal)]">{k}</dt><dd className="text-[var(--color-muted)]">{v}</dd></div>
                ))}
              </dl>
            </aside>
            <div className="min-w-0 leading-relaxed text-[var(--color-charcoal)]">
              <p className="text-lg">{doc.summary}</p>
              <nav aria-label="On this page" className="mt-5 w-fit max-w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-3">
                <p className="font-bold text-[var(--color-deepgray)]">On this page</p>
                <ol className="list-decimal pl-5">
                  {content.sections.map((s) => <li key={s.title}><a href={`#${idOf(s.title)}`} className="inline-flex min-h-9 items-center text-[var(--color-primary)] hover:underline">{s.title}</a></li>)}
                </ol>
              </nav>
              {content.sections.map((s) => (
                <section key={s.title} className="mt-8">
                  <h2 id={idOf(s.title)} className="scroll-mt-28 border-b border-[var(--color-border)] pb-2 text-2xl font-bold text-[var(--color-deepgray)]">{s.title}</h2>
                  {s.body?.map((p) => <p key={p} className="mt-3"><RichText text={p} /></p>)}
                  {s.list && <ul className="mt-3 list-disc space-y-2 pl-5">{s.list.map((l) => <li key={l}><RichText text={l} /></li>)}</ul>}
                  {s.image && (
                    <figure className="mt-5 w-fit rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-2">
                      <img src={`/guide/${s.image}.webp`} alt={s.alt} loading="lazy" className={`h-auto rounded-lg ${/phone|gym page/.test(s.alt ?? '') ? 'aspect-[1/2] w-52' : 'aspect-[8/5] w-[40rem] max-w-full'}`} />
                      <figcaption className="px-1 pt-2 text-sm text-[var(--color-muted)]">{s.alt}. Example data.</figcaption>
                    </figure>
                  )}
                </section>
              ))}
              <section className="mt-10">
                <h2 className="border-b border-[var(--color-border)] pb-2 text-2xl font-bold text-[var(--color-deepgray)]">See also</h2>
                <ul className="mt-2">
                  {content.related.map((r) => <li key={r}><Link to={`/docs/${r}`} className="inline-flex min-h-11 items-center font-semibold text-[var(--color-primary)] hover:underline">{DOCS.find((d) => d.slug === r)?.title}</Link></li>)}
                </ul>
                <p className="mt-4 text-[var(--color-muted)]"><RichText text="Did this not answer your question? [[/help|Ask in the Help Center]]." /></p>
              </section>
            </div>
          </div>
        </article>
      )}
    </div>
  );
}
