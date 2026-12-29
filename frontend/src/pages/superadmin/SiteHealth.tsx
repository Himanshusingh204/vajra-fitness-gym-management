import { useRef, useState } from 'react';
import { CheckCircle, ExternalLink, Loader2, XCircle } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import { PAGE_META } from '../../utils/pageMeta';

const AREAS = ['SEO', 'Accessibility', 'AI search'] as const;
type Area = (typeof AREAS)[number];
type Check = { area: Area; name: string; ok: boolean; fix: string };
type SiteFiles = { sitemap: string; robots: string; llms: string };

const AI_BOTS = ['GPTBot', 'ClaudeBot', 'PerplexityBot', 'Google-Extended'];
const blocked = (robots: string, bot: string) => new RegExp(`User-agent:\\s*${bot}\\s[^]*?Disallow:\\s*/\\s*(\\n|$)`, 'i').test(robots.split(/\n\s*\n/).filter((b) => b.includes(bot)).join('\n\n'));

const text = async (url: string) => {
  const res = await fetch(url);
  return res.ok ? res.text() : '';
};

// Opens the page in a hidden frame and waits until it has drawn its heading.
const render = (path: string) =>
  new Promise<{ doc: Document; close: () => void }>((resolve, reject) => {
    const frame = document.createElement('iframe');
    frame.title = 'Page being checked';
    frame.setAttribute('aria-hidden', 'true');
    frame.tabIndex = -1;
    frame.style.cssText = 'position:fixed;left:-9999px;top:0;width:1280px;height:900px';
    const started = Date.now();
    const look = setInterval(() => {
      const doc = frame.contentDocument;
      if (doc?.querySelector('main h1')) {
        clearInterval(look);
        resolve({ doc, close: () => frame.remove() });
      } else if (Date.now() - started > 10_000) {
        clearInterval(look);
        frame.remove();
        reject(new Error('The page did not open within 10 seconds.'));
      }
    }, 250);
    frame.src = path;
    document.body.append(frame);
  });

const nameOf = (el: Element) => (el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent || el.querySelector('img[alt]')?.getAttribute('alt') || (el.hasAttribute('aria-labelledby') ? 'named' : '')).trim();

const inspect = async (path: string, files: SiteFiles): Promise<Check[]> => {
  // What a reader without JavaScript gets, which is how most AI search tools and link previews read a page.
  const raw = new DOMParser().parseFromString(await text(path), 'text/html');
  const { doc, close } = await render(path);
  try {
    const meta = (d: Document, key: string) => d.querySelector(`meta[name="${key}"], meta[property="${key}"]`)?.getAttribute('content') ?? '';
    const description = meta(doc, 'description');
    const all = (selector: string) => [...doc.querySelectorAll(selector)];
    const headings = all('main :is(h1,h2,h3,h4,h5,h6)').map((h) => Number(h.tagName[1]));
    const unnamed = all('button, a[href]').filter((el) => !nameOf(el)).length;
    const unlabelled = (all('input:not([type=hidden]), select, textarea') as HTMLInputElement[]).filter((el) => !el.labels?.length && !el.getAttribute('aria-label') && !el.getAttribute('aria-labelledby')).length;
    const noAlt = all('img:not([alt])').length;
    const address = PAGE_META[path]?.canonical ?? path;
    const listed = (file: string) => new RegExp(`https?://[^/\\s<)]+${address === '/' ? '/?' : address}(?=[<)\\s]|$)`, 'm').test(file);
    raw.querySelectorAll('script, style').forEach((el) => el.remove());

    return [
      { area: 'SEO', name: 'Title is 10 to 65 characters', ok: doc.title.length >= 10 && doc.title.length <= 65, fix: `It is ${doc.title.length} characters. Google cuts long titles off.` },
      { area: 'SEO', name: 'Description is 50 to 165 characters', ok: description.length >= 50 && description.length <= 165, fix: `It is ${description.length} characters. This is the text under the link in Google.` },
      { area: 'SEO', name: 'One main heading', ok: headings.filter((h) => h === 1).length === 1, fix: `The page has ${headings.filter((h) => h === 1).length} main headings (h1).` },
      { area: 'SEO', name: 'Listed in the sitemap', ok: listed(files.sitemap), fix: 'Google may find the page late. Add it to the sitemap list on the server.' },
      { area: 'SEO', name: 'Link preview has a title and picture', ok: !!meta(raw, 'og:title') && !!meta(raw, 'og:image'), fix: 'Shared links on WhatsApp or Facebook look empty.' },
      { area: 'SEO', name: 'Search engines may show it', ok: !meta(doc, 'robots').includes('noindex'), fix: 'The page asks Google not to show it.' },
      { area: 'Accessibility', name: 'Language is set', ok: !!doc.documentElement.lang, fix: 'Screen readers may use the wrong accent.' },
      { area: 'Accessibility', name: 'Pictures have descriptions', ok: !noAlt, fix: `${noAlt} pictures have no alt text.` },
      { area: 'Accessibility', name: 'Buttons and links have names', ok: !unnamed, fix: `${unnamed} buttons or links say nothing to a screen reader.` },
      { area: 'Accessibility', name: 'Form fields have labels', ok: !unlabelled, fix: `${unlabelled} fields have no label.` },
      { area: 'Accessibility', name: 'Headings go in order', ok: headings.every((h, i) => i === 0 || h <= headings[i - 1] + 1), fix: 'A heading level is skipped, which confuses screen reader users.' },
      { area: 'AI search', name: 'ChatGPT, Claude, Perplexity and Gemini may read it', ok: !AI_BOTS.some((bot) => blocked(files.robots, bot)), fix: 'robots.txt blocks one of them.' },
      { area: 'AI search', name: 'Text can be read without JavaScript', ok: (raw.body.textContent ?? '').replace(/\s+/g, ' ').trim().length > 80, fix: 'AI tools see an empty page. The build adds this text, so check the released site, not a local one.' },
      { area: 'AI search', name: 'Listed in llms.txt', ok: listed(files.llms), fix: 'A map of the site for AI tools. Few of them read it so far, so this one matters least.' },
      { area: 'AI search', name: 'Has structured facts', ok: !!doc.querySelector('script[type="application/ld+json"]'), fix: 'Add structured data, so AI tools know who runs the site.' },
    ];
  } finally {
    close();
  }
};

type Result = { path: string; title: string; description: string; checks?: Check[]; error?: string };

export default function SiteHealth() {
  const pages = Object.keys(PAGE_META);
  const [results, setResults] = useState<Record<string, Result>>({});
  const [running, setRunning] = useState<string | null>(null);
  const stop = useRef(false);

  const run = async (paths: string[]) => {
    stop.current = false;
    setRunning(paths[0]);
    const [sitemap, robots, llms] = await Promise.all(['/sitemap.xml', '/robots.txt', '/llms.txt'].map((f) => text(f).catch(() => '')));
    for (const path of paths) {
      if (stop.current) break;
      setRunning(path);
      const base = { path, ...PAGE_META[path] };
      try {
        const checks = await inspect(path, { sitemap, robots, llms });
        setResults((r) => ({ ...r, [path]: { ...base, checks } }));
      } catch (error) {
        setResults((r) => ({ ...r, [path]: { ...base, error: error instanceof Error ? error.message : 'The check failed.' } }));
      }
    }
    setRunning(null);
  };

  const done = Object.values(results).flatMap((r) => r.checks ?? []);
  return (
    <div>
      <PageHeader
        title="Site health"
        description="Search engines (SEO), accessibility and AI search (GEO) for every public page. Each page is opened and read as a visitor sees it."
        actions={running
          ? <button type="button" onClick={() => { stop.current = true; }} className="btn-outline">Stop</button>
          : <button type="button" onClick={() => void run(pages)} className="btn-primary">Check all {pages.length} pages</button>}
      />
      <p role="status" className="mb-4 min-h-5 text-sm text-[var(--color-muted)]">{running ? `Checking ${running} (${Object.keys(results).length} of ${pages.length} done)` : done.length ? '' : 'Nothing checked yet. A full check takes a minute or two.'}</p>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {AREAS.map((area) => {
          const mine = done.filter((c) => c.area === area);
          const passed = mine.filter((c) => c.ok).length;
          return (
            <div key={area} className="card">
              <p className="text-sm font-medium text-[var(--color-muted)]">{area === 'AI search' ? 'AI search (GEO)' : area}</p>
              <p className="display mt-1 text-4xl">{mine.length ? `${Math.round((passed / mine.length) * 100)}%` : '—'}</p>
              <p className="text-xs text-[var(--color-muted)]">{mine.length ? `${passed} of ${mine.length} checks passed` : 'Run a check'}</p>
            </div>
          );
        })}
      </div>

      <ul className="space-y-3">
        {pages.map((path) => {
          const result = results[path];
          const problems = result?.checks?.filter((c) => !c.ok).length ?? 0;
          return (
            <li key={path} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
              <details>
                <summary className="flex min-h-14 cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3">
                  <span className="min-w-0 flex-1"><span className="block truncate font-semibold text-[var(--color-deepgray)]">{PAGE_META[path].title}</span><span className="block text-xs text-[var(--color-muted)]">{path}</span></span>
                  {running === path && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
                  {result && <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${result.error || problems ? 'bg-amber-100 text-amber-700' : 'bg-green-100 text-green-700'}`}>{result.error ? 'Could not check' : problems ? `${problems} to fix` : 'All good'}</span>}
                </summary>
                <div className="border-t border-[var(--color-border)] px-5 py-4 text-sm">
                  <p className="text-[var(--color-charcoal)]">{PAGE_META[path].description}</p>
                  <div className="mt-3 flex flex-wrap gap-3">
                    <button type="button" disabled={!!running} onClick={() => void run([path])} className="btn-outline px-3 py-1.5">Check this page</button>
                    <a href={path} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-[var(--color-primary)] hover:underline">Open <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /></a>
                  </div>
                  {result?.error && <p role="alert" className="mt-3 text-red-600">{result.error}</p>}
                  {result?.checks && AREAS.map((area) => (
                    <div key={area} className="mt-4">
                      <h3 className="font-bold">{area}</h3>
                      <ul className="mt-1 space-y-1.5">
                        {result.checks!.filter((c) => c.area === area).map((c) => (
                          <li key={c.name} className="flex items-start gap-2">
                            {c.ok ? <CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-green-600" aria-label="Passed" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-label="To fix" />}
                            <span>{c.name}{!c.ok && <span className="block text-[var(--color-muted)]">{c.fix}</span>}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </details>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
