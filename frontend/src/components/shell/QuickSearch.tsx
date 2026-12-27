import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { CornerDownLeft, Search } from 'lucide-react';
import { getGymMembers } from '../../api/member.api';
import Avatar from '../ui/Avatar';
import type { ShellLink } from './DashboardShell';

type Person = { id: string; status: string; user: { username: string; email?: string; phone?: string | null } };
type Result = { key: string; label: string; hint: string; to: string; icon: React.ReactNode };

/** Ctrl+K: jump to any page, or to a member when `gymId` is given. */
export default function QuickSearch({ links, gymId }: { links: ShellLink[]; gymId?: string }) {
  const navigate = useNavigate();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [active, setActive] = useState(0);
  const { data: people = [] } = useQuery<Person[]>({ queryKey: ['reminder-members', gymId], queryFn: () => getGymMembers(gymId!), enabled: open && !!gymId });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => {
    if (open) dialog.current?.showModal();
  }, [open]);

  const q = text.trim().toLowerCase();
  const pages: Result[] = links
    .filter((l) => l.label.toLowerCase().includes(q))
    .map(({ to, label, icon: Icon }) => ({ key: to, label, hint: 'Page', to, icon: <Icon className="h-4 w-4" aria-hidden="true" /> }));
  const members: Result[] = q
    ? people
        .filter((p) => `${p.user.username} ${p.user.email ?? ''} ${p.user.phone ?? ''}`.toLowerCase().includes(q))
        .slice(0, 6)
        .map((p) => ({ key: p.id, label: p.user.username, hint: p.user.phone || p.user.email || 'Member', to: `/owner/members?open=${p.id}`, icon: <Avatar name={p.user.username} className="h-7 w-7 text-[10px]" /> }))
    : [];
  const results = [...members, ...pages].slice(0, 10);
  const at = Math.min(active, results.length - 1);

  const close = () => dialog.current?.close();
  const go = (r: Result | undefined) => {
    if (!r) return;
    close();
    navigate(r.to);
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label="Search Ctrl K" aria-keyshortcuts="Control+K" className="flex h-10 shrink-0 items-center gap-2 rounded-lg border border-transparent px-2.5 text-sm text-[var(--color-muted)] transition-colors hover:bg-[var(--color-border)]/40 md:border-[var(--color-border)] md:pr-2">
        <Search className="h-4 w-4" aria-hidden="true" />
        <span className="hidden md:inline">Search</span>
        <kbd className="hidden rounded border border-[var(--color-border)] px-1.5 font-sans text-[11px] md:inline">Ctrl K</kbd>
      </button>
      {open && (
        <dialog
          ref={dialog}
          aria-label="Search"
          className="quick-search m-auto mt-[12vh] w-[min(36rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-0 text-[var(--color-charcoal)] shadow-2xl dark:text-white"
          onClose={() => { setOpen(false); setText(''); setActive(0); }}
          onClick={(e) => { if (e.target === e.currentTarget) close(); }}
        >
          <div className="flex items-center gap-3 border-b border-[var(--color-border)] px-4">
            <Search className="h-5 w-5 shrink-0 text-[var(--color-muted)]" aria-hidden="true" />
            <input
              autoFocus
              role="combobox"
              aria-expanded="true"
              aria-controls="quick-results"
              aria-activedescendant={results[at] ? `quick-${at}` : undefined}
              aria-label={gymId ? 'Search pages and members' : 'Search pages'}
              placeholder={gymId ? 'Search a member or a page' : 'Search a page'}
              className="h-14 w-full bg-transparent text-base outline-none"
              value={text}
              onChange={(e) => { setText(e.target.value); setActive(0); }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                  e.preventDefault();
                  setActive((at + (e.key === 'ArrowDown' ? 1 : results.length - 1)) % Math.max(results.length, 1));
                } else if (e.key === 'Enter') {
                  e.preventDefault();
                  go(results[at]);
                }
              }}
            />
          </div>
          <ul id="quick-results" role="listbox" aria-label="Results" className="max-h-[50vh] overflow-y-auto p-2">
            {results.map((r, i) => (
              <li
                key={r.key}
                id={`quick-${i}`}
                role="option"
                aria-selected={i === at}
                onMouseMove={() => setActive(i)}
                onClick={() => go(r)}
                className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-lg px-3 text-sm ${i === at ? 'bg-[var(--color-primary)]/10 text-[var(--color-primary)]' : ''}`}
              >
                <span className="flex w-7 shrink-0 justify-center">{r.icon}</span>
                <span className="min-w-0 flex-1 truncate font-semibold">{r.label}</span>
                <span className="max-w-[45%] truncate text-xs text-[var(--color-muted)]">{r.hint}</span>
                {i === at && <CornerDownLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
              </li>
            ))}
          </ul>
          {results.length === 0 && <p role="status" className="px-4 pb-6 text-center text-sm text-[var(--color-muted)]">Nothing found for “{text}”.</p>}
        </dialog>
      )}
    </>
  );
}
