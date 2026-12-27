import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BellRing, CalendarClock, Mail, Send } from 'lucide-react';
import { cancelReminder, createReminder, getReminders, type ReminderAudience } from '../../api/reminder.api';
import { getGymMembers } from '../../api/member.api';
import EmptyState from '../../components/ui/EmptyState';
import { useNotificationStore } from '../../store/useNotificationStore';

const AUDIENCES: { id: ReminderAudience; label: string; hint: string }[] = [
  { id: 'ALL', label: 'All active members', hint: 'Everyone with an active account' },
  { id: 'EXPIRING', label: 'Plan ending soon', hint: 'Membership ends in the next few days' },
  { id: 'FEES_DUE', label: 'Fees due', hint: 'Has a pending or overdue fee' },
  { id: 'SELECTED', label: 'Pick members', hint: 'Choose people yourself' },
];

const TEMPLATES = [
  { label: 'Fee due', audience: 'FEES_DUE', title: 'Fee reminder', message: 'Your gym fee is due. You can pay from the Payments page or at the front desk.' },
  { label: 'Plan ending', audience: 'EXPIRING', title: 'Your plan is ending soon', message: 'Renew before your end date to keep training without a break.' },
  { label: 'Gym closed', audience: 'ALL', title: 'Gym closed tomorrow', message: 'The gym will stay closed tomorrow. Regular timings resume the day after.' },
] as const;

const EMPTY = { title: '', message: '', audience: 'ALL' as ReminderAudience, memberIds: [] as string[], sendEmail: true, sendWhatsApp: false, sendAt: '' };
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const label = 'block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1.5';

type Member = { id: string; status: string; user: { username: string; email: string } };

export default function RemindersTab({ gymId }: { gymId: string }) {
  const queryClient = useQueryClient();
  const addNotification = useNotificationStore((s) => s.addNotification);
  // "Message" on the members list opens this with those members picked.
  const [params] = useSearchParams();
  const to = params.get('to')?.split(',') ?? [];
  const [form, setForm] = useState(to.length ? { ...EMPTY, audience: 'SELECTED' as ReminderAudience, memberIds: to } : EMPTY);
  const [search, setSearch] = useState('');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['reminders', gymId],
    queryFn: () => getReminders(gymId),
    refetchInterval: 60000,
  });
  const { data: members = [], isLoading: membersLoading } = useQuery<Member[]>({
    queryKey: ['reminder-members', gymId],
    queryFn: () => getGymMembers(gymId),
    enabled: form.audience === 'SELECTED',
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['reminders', gymId] });
  // Failed requests already show a toast from the API client.
  const send = useMutation({
    mutationFn: () => createReminder(gymId, {
      title: form.title.trim(),
      message: form.message.trim(),
      audience: form.audience,
      sendEmail: form.sendEmail,
      sendWhatsApp: form.sendWhatsApp,
      ...(form.audience === 'SELECTED' ? { memberIds: form.memberIds } : {}),
      ...(form.sendAt ? { sendAt: new Date(form.sendAt).toISOString() } : {}),
    }),
    onSuccess: (r) => {
      addNotification('success', r.status === 'SCHEDULED' ? `Scheduled for ${when(r.sendAt)}.` : `Sent to ${r.recipientCount} member${r.recipientCount === 1 ? '' : 's'}.`);
      setForm(EMPTY);
      setSearch('');
      refresh();
    },
  });
  const cancel = useMutation({ mutationFn: cancelReminder, onSettled: refresh });

  const term = search.trim().toLowerCase();
  const matches = members
    .filter((m) => m.status === 'ACTIVE' && `${m.user.username} ${m.user.email}`.toLowerCase().includes(term))
    .sort((a, b) => Number(to.includes(b.id)) - Number(to.includes(a.id)));
  const toggle = (id: string) =>
    setForm((f) => ({ ...f, memberIds: f.memberIds.includes(id) ? f.memberIds.filter((m) => m !== id) : [...f.memberIds, id] }));

  const reach = form.audience === 'SELECTED' ? form.memberIds.length : data?.audiences[form.audience];
  // Scheduled groups are worked out again at send time, so an empty group today is fine for those.
  const blocked = form.audience === 'SELECTED' ? reach === 0 : reach === 0 && !form.sendAt;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-5">
      <form
        className="space-y-5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6 lg:col-span-3"
        onSubmit={(e) => { e.preventDefault(); send.mutate(); }}
      >
        <div>
          <h2 className="text-lg font-bold dark:text-white">Send a reminder</h2>
          <p className="mt-1 text-sm text-gray-500">Members see it in their account and as a phone notification if they use the app.</p>
        </div>

        <div className="flex flex-wrap gap-2" aria-label="Start from a template">
          {TEMPLATES.map((t) => (
            <button
              key={t.label}
              type="button"
              onClick={() => setForm({ ...form, title: t.title, message: t.message, audience: t.audience, memberIds: [] })}
              className="min-h-9 rounded-full border border-[var(--color-border)] px-3 text-xs font-semibold text-[var(--color-muted)] hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
            >
              {t.label}
            </button>
          ))}
        </div>

        <fieldset>
          <legend className={label}>Who gets it</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {AUDIENCES.map((a) => (
              <label
                key={a.id}
                className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors has-focus-visible:ring-2 has-focus-visible:ring-[var(--color-ring)] ${
                  form.audience === a.id ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/5' : 'border-[var(--color-border)] hover:border-[var(--color-border-strong)]'
                }`}
              >
                <input type="radio" name="audience" className="mt-1 accent-[var(--color-primary)]" checked={form.audience === a.id} onChange={() => setForm({ ...form, audience: a.id, memberIds: [] })} />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold dark:text-white">{a.label}</span>
                  <span className="block text-xs text-gray-500">{a.hint}</span>
                </span>
                {a.id !== 'SELECTED' && data && <span className="text-sm font-bold tabular-nums dark:text-white">{data.audiences[a.id]}</span>}
              </label>
            ))}
          </div>
        </fieldset>

        {form.audience === 'SELECTED' && (
          <div>
            <label htmlFor="reminder-search" className={label}>Members ({form.memberIds.length} selected)</label>
            <input id="reminder-search" className="input-field" placeholder="Search by name or email" value={search} onChange={(e) => setSearch(e.target.value)} />
            <ul className="mt-2 max-h-56 divide-y divide-[var(--color-border)] overflow-y-auto rounded-lg border border-[var(--color-border)]">
              {matches.map((m) => (
                <li key={m.id}>
                  <label className="flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-gray-50 dark:hover:bg-white/5">
                    <input type="checkbox" className="accent-[var(--color-primary)]" checked={form.memberIds.includes(m.id)} onChange={() => toggle(m.id)} />
                    <span className="min-w-0">
                      <span className="block truncate font-semibold dark:text-white">{m.user.username}</span>
                      <span className="block truncate text-xs text-gray-500">{m.user.email}</span>
                    </span>
                  </label>
                </li>
              ))}
              {matches.length === 0 && <li className="p-4 text-sm text-gray-500">{membersLoading ? 'Loading members…' : 'No active members match.'}</li>}
            </ul>
          </div>
        )}

        <div>
          <label htmlFor="reminder-title" className={label}>Title</label>
          <input id="reminder-title" className="input-field" maxLength={100} required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </div>
        <div>
          <label htmlFor="reminder-message" className={label}>Message</label>
          <textarea id="reminder-message" className="input-field" rows={4} maxLength={1000} required value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
        </div>

        <div className="grid items-end gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="reminder-at" className={label}>Send at (leave empty to send now)</label>
            <input id="reminder-at" type="datetime-local" className="input-field" value={form.sendAt} onChange={(e) => setForm({ ...form, sendAt: e.target.value })} />
          </div>
          <label className="flex min-h-11 items-center gap-2.5 text-sm font-semibold dark:text-white">
            <input type="checkbox" className="h-4 w-4 accent-[var(--color-primary)]" checked={form.sendEmail} onChange={(e) => setForm({ ...form, sendEmail: e.target.checked })} />
            Send by email too
          </label>
          {data?.whatsapp && (
            <label className="flex min-h-11 items-center gap-2.5 text-sm font-semibold dark:text-white">
              <input type="checkbox" className="h-4 w-4 accent-[var(--color-primary)]" checked={form.sendWhatsApp} onChange={(e) => setForm({ ...form, sendWhatsApp: e.target.checked })} />
              Send on WhatsApp too
            </label>
          )}
        </div>

        <button type="submit" className="btn-primary w-full justify-center sm:w-auto" disabled={send.isPending || !data || blocked}>
          {form.sendAt ? <CalendarClock className="h-4 w-4" /> : <Send className="h-4 w-4" />}
          {send.isPending ? 'Sending…' : form.sendAt ? 'Schedule reminder' : `Send to ${reach ?? 0} member${reach === 1 ? '' : 's'}`}
        </button>
        {data && blocked && <p className="text-sm text-gray-500">{form.audience === 'SELECTED' ? 'Pick at least one member.' : 'Nobody is in this group right now.'}</p>}
      </form>

      <section className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] lg:col-span-2">
        <h2 className="border-b border-[var(--color-border)] px-6 py-4 text-lg font-bold dark:text-white">History</h2>
        {isLoading ? (
          <div className="m-6 h-24 animate-pulse rounded-lg bg-gray-100 dark:bg-white/5" aria-busy="true" />
        ) : isError ? (
          <EmptyState title="Could not load reminders" actionLabel="Try again" onAction={() => refetch()} />
        ) : !data?.reminders.length ? (
          <EmptyState icon={<BellRing className="h-8 w-8" />} title="No reminders yet" hint="Reminders you send or schedule are listed here." />
        ) : (
          <ul className="divide-y divide-[var(--color-border)]">
            {data.reminders.map((r) => (
              <li key={r.id} className="px-6 py-4 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 font-semibold break-words dark:text-white">{r.title}</p>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${
                    r.status === 'SENT' ? 'bg-green-100 text-green-700' : r.status === 'SCHEDULED' ? 'bg-amber-100 text-amber-700' : 'bg-gray-100 text-gray-600'
                  }`}>{r.status.charAt(0) + r.status.slice(1).toLowerCase()}</span>
                </div>
                <p className="mt-1 line-clamp-2 text-gray-500">{r.message}</p>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
                  <span>{when(r.sentAt ?? r.sendAt)}</span>
                  <span>{r.status === 'SENT' ? `${r.recipientCount} member${r.recipientCount === 1 ? '' : 's'}` : AUDIENCES.find((a) => a.id === r.audience)?.label}</span>
                  {r.sendEmail && <span className="inline-flex items-center gap-1"><Mail className="h-3 w-3" aria-hidden="true" /> Email</span>}
                  {r.sendWhatsApp && <span>WhatsApp</span>}
                  {r.status === 'SCHEDULED' && (
                    <button type="button" className="font-semibold text-red-600 hover:underline" disabled={cancel.isPending} onClick={() => cancel.mutate(r.id)}>Cancel</button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
