import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink } from 'lucide-react';
import api from '../../services/api';
import PageHeader from '../../components/ui/PageHeader';
import { errorText } from '../../utils/errorText';
import { MAINTENANCE_PAGES, MAINTENANCE_SECTION, maintenanceKey } from '../../utils/maintenance';

type Entry = { id: string; key: string; value: string; isActive: boolean };

function PageRow({ path, label, entry }: { path: string; label: string; entry?: Entry }) {
  const queryClient = useQueryClient();
  const [message, setMessage] = useState(entry?.value ?? '');
  const on = !!entry?.isActive;
  const save = useMutation({
    mutationFn: (isActive: boolean) => {
      const body = { key: maintenanceKey(path), value: message, section: MAINTENANCE_SECTION, isActive };
      return entry ? api.put(`/admin/cms/site-content/${entry.id}`, body) : api.post('/admin/cms/site-content', body);
    },
    onSuccess: () => Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin-site-content'] }),
      queryClient.invalidateQueries({ queryKey: ['site-content'] }),
    ]),
  });

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
      <button type="button" role="switch" aria-checked={on} aria-label={`Maintenance for ${label}`} disabled={save.isPending} onClick={() => save.mutate(!on)} className="flex min-h-11 items-center disabled:opacity-60">
        <span className={`flex h-7 w-12 items-center rounded-full p-1 transition-colors ${on ? 'bg-[var(--color-primary)]' : 'bg-[var(--color-border-strong)]'}`}>
          <span className={`h-5 w-5 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-5' : ''}`} />
        </span>
      </button>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-[var(--color-deepgray)]">{label}</p>
        {path.startsWith('/') && !path.endsWith('*') ? (
          <a href={path} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-[var(--color-muted)] hover:underline">{path} <ExternalLink className="h-3 w-3" aria-hidden="true" /></a>
        ) : null}
      </div>
      {on && (
        <form className="flex w-full gap-2 sm:w-auto sm:flex-1" onSubmit={(e) => { e.preventDefault(); save.mutate(true); }}>
          <input value={message} onChange={(e) => setMessage(e.target.value)} maxLength={300} aria-label={`Message on ${label}`} placeholder="Message to visitors (optional)" className="input-field min-w-0 flex-1" />
          <button type="submit" disabled={save.isPending || message === entry?.value} className="btn-outline px-3">Save</button>
        </form>
      )}
      {save.isError && <p role="alert" className="w-full text-sm text-red-600">{errorText(save.error)}</p>}
    </li>
  );
}

export default function MaintenancePanel() {
  // Same key as the content page, so the two always agree.
  const { data: entries, isPending, isError, refetch } = useQuery<Entry[]>({
    queryKey: ['admin-site-content'],
    queryFn: () => api.get('/admin/cms/site-content').then((r) => r.data),
  });
  const find = (path: string) => entries?.find((e) => e.key === maintenanceKey(path));

  return (
    <div>
      <PageHeader title="Maintenance" description="Switch a page on here and visitors see “We’ll be back soon” in its place within a minute or two. You can still open it. Sign-in pages and this console always stay open." />
      {isPending ? (
        <div role="status" aria-label="Loading" className="h-64 animate-pulse rounded-xl bg-gray-100 dark:bg-white/5" />
      ) : isError ? (
        <div role="alert" className="card p-8 text-center"><p>We couldn’t load the switches.</p><button type="button" onClick={() => refetch()} className="btn-primary mt-4">Try again</button></div>
      ) : (
        <div className="space-y-4">
          {MAINTENANCE_PAGES.map(({ group, pages }, i) => {
            const closed = pages.filter(([path]) => find(path)?.isActive).length;
            return (
              <details key={group} open={i < 2 || closed > 0} className="group rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-5">
                <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-3 font-bold text-[var(--color-deepgray)]">
                  {group}
                  <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${closed ? 'bg-amber-100 text-amber-700' : 'text-[var(--color-muted)]'}`}>{closed ? `${closed} in maintenance` : 'All open'}</span>
                </summary>
                {group === 'Public pages' && <p className="pb-3 text-sm text-[var(--color-muted)]">Keep these short, a day or two at most. Google may drop a page that stays closed for longer.</p>}
                <ul className="divide-y divide-[var(--color-border)] border-t border-[var(--color-border)]">
                  {pages.map(([path, label]) => <PageRow key={path} path={path} label={label} entry={find(path)} />)}
                </ul>
              </details>
            );
          })}
        </div>
      )}
    </div>
  );
}
