import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { CalendarCheck, CreditCard, MessageSquare, X } from 'lucide-react';
import api from '../../services/api';
import WhatsAppLink from '../../components/WhatsAppLink';
import Avatar from '../../components/ui/Avatar';
import StatusBadge from '../../components/ui/StatusBadge';

type Member = { id: string; status: string; joiningDate: string; user: { username: string; email: string; phone: string | null }; membershipPlan: { name: string } | null; gym: { name: string } };
type Fee = { id: string; amount: number; status: string; dueDate: string; paymentDate: string; notes: string | null };
type Membership = { id: string; startDate: string; endDate: string; lifecycleStatus: string; plan: { name: string } | null };
type Visits = { total: number; records: { id: string; checkIn: string; checkOut: string | null }[] };

const day = (d: string | Date) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const time = (d: string) => new Date(d).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const key = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** Everything about one member, beside the list. */
export default function MemberPanel({ gymId, id, onClose }: { gymId: string; id: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);
  const { data: m, isError } = useQuery<Member>({ queryKey: ['member', id], queryFn: () => api.get(`/members/${id}`).then((r) => r.data) });
  const { data: fees = [] } = useQuery<Fee[]>({ queryKey: ['member-fees', id], queryFn: () => api.get(`/fees/member/${id}`).then((r) => r.data) });
  const { data: memberships = [] } = useQuery<Membership[]>({ queryKey: ['member-memberships', id], queryFn: () => api.get(`/memberships/gym/${gymId}`, { params: { memberId: id } }).then((r) => r.data) });
  const { data: visits } = useQuery<Visits>({ queryKey: ['member-visits', id], queryFn: () => api.get(`/attendance/gym/${gymId}`, { params: { memberId: id, limit: 100 } }).then((r) => r.data) });

  const paid = fees.filter((f) => f.status === 'PAID').reduce((n, f) => n + Number(f.amount), 0);
  const due = fees.filter((f) => ['PENDING', 'OVERDUE', 'PARTIAL'].includes(f.status)).reduce((n, f) => n + Number(f.amount), 0);
  const came = new Set(visits?.records.map((v) => key(new Date(v.checkIn))));
  const lastFiveWeeks = Array.from({ length: 35 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - 34 + i);
    return d;
  });
  const current = memberships[0];
  const heading = 'mb-2 text-sm font-bold text-[var(--color-deepgray)] dark:text-white';

  return (
    <dialog
      ref={dialog}
      aria-label={m ? m.user.username : 'Member'}
      className="side-sheet m-0 ml-auto h-dvh max-h-none w-full max-w-md overflow-y-auto border-l border-[var(--color-border)] bg-[var(--color-surface)] p-0 text-[var(--color-charcoal)] dark:text-white"
      onClose={onClose}
      onClick={(e) => { if (e.target === e.currentTarget) dialog.current?.close(); }}
    >
      <button type="button" autoFocus aria-label="Close" onClick={() => dialog.current?.close()} className="absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/40 text-white transition-colors hover:bg-black/70"><X className="h-5 w-5" /></button>
      <div className="relative h-32 bg-[#5c0018]">
        <img src="/images/auth-member.webp" alt="" className="h-full w-full object-cover opacity-50" />
      </div>
      {!m ? (
        <p role="status" className="p-6 text-[var(--color-muted)]">{isError ? "Couldn't load this member." : 'Loading…'}</p>
      ) : (
        <div className="stagger space-y-6 px-6 pb-8">
          <div>
            <Avatar name={m.user.username} className="relative -mt-10 h-20 w-20 border-4 border-[var(--color-surface)] text-2xl" />
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-extrabold">{m.user.username}</h2>
              <StatusBadge status={m.status} />
            </div>
            <p className="mt-1 break-words text-sm text-[var(--color-muted)]">{[m.user.email, m.user.phone].filter(Boolean).join(' · ')}</p>
            <p className="text-sm text-[var(--color-muted)]">Joined {day(m.joiningDate)}</p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              {m.status === 'ACTIVE' && <Link to={`/owner/reminders?to=${m.id}`} className="btn-primary min-h-10 px-4 text-sm"><MessageSquare className="h-4 w-4" aria-hidden="true" /> Message</Link>}
              <WhatsAppLink phone={m.user.phone} name={m.user.username} text={`Hi ${m.user.username}, this is ${m.gym.name}.`} />
            </div>
          </div>

          <dl className="grid grid-cols-3 gap-2 text-center">
            {[['Visits', String(visits?.total ?? '…')], ['Paid', rupees(paid)], ['Due', rupees(due)]].map(([label, value]) => (
              <div key={label} className="rounded-lg border border-[var(--color-border)] px-2 py-3">
                <dt className="text-xs text-[var(--color-muted)]">{label}</dt>
                <dd className={`mt-0.5 truncate font-extrabold tabular-nums ${label === 'Due' && due ? 'text-red-600 dark:text-red-400' : ''}`}>{value}</dd>
              </div>
            ))}
          </dl>

          <section>
            <h3 className={heading}>Last five weeks</h3>
            <div role="img" aria-label={`Came on ${lastFiveWeeks.filter((d) => came.has(key(d))).length} of the last 35 days`} className="grid grid-cols-7 gap-1.5">
              {lastFiveWeeks.map((d) => <span key={key(d)} title={`${day(d)}${came.has(key(d)) ? ', came in' : ''}`} className={`h-6 rounded ${came.has(key(d)) ? 'bg-[var(--color-primary)]' : 'bg-[var(--color-border)]/60'}`} />)}
            </div>
          </section>

          <section>
            <h3 className={heading}>Membership</h3>
            {current ? (
              <div className="rounded-lg border border-[var(--color-border)] p-3 text-sm">
                <p className="flex items-center justify-between gap-2 font-semibold">{current.plan?.name ?? 'Membership'} <StatusBadge status={current.lifecycleStatus} /></p>
                <p className="mt-1 text-[var(--color-muted)]">{day(current.startDate)} to {day(current.endDate)}</p>
                <Link to="/owner/memberships" className="mt-2 inline-block font-semibold text-[var(--color-primary)] hover:underline">Renew or freeze</Link>
              </div>
            ) : <p className="text-sm text-[var(--color-muted)]">No membership yet.</p>}
          </section>

          <section>
            <h3 className={heading}><CreditCard className="mr-1.5 inline h-4 w-4" aria-hidden="true" />Fees</h3>
            {fees.length === 0 ? <p className="text-sm text-[var(--color-muted)]">No fees yet.</p> : (
              <ul className="divide-y divide-[var(--color-border)] text-sm">
                {fees.slice(0, 6).map((f) => <li key={f.id} className="flex items-center justify-between gap-3 py-2"><span><b>{rupees(Number(f.amount))}</b> <span className="text-[var(--color-muted)]">{f.status === 'PAID' ? `paid ${day(f.paymentDate)}` : `due ${day(f.dueDate)}`}</span></span><StatusBadge status={f.status} /></li>)}
              </ul>
            )}
          </section>

          <section>
            <h3 className={heading}><CalendarCheck className="mr-1.5 inline h-4 w-4" aria-hidden="true" />Recent visits</h3>
            {visits?.records.length ? (
              <ul className="divide-y divide-[var(--color-border)] text-sm">
                {visits.records.slice(0, 8).map((v) => <li key={v.id} className="flex justify-between gap-3 py-2"><span>{day(v.checkIn)}</span><span className="text-[var(--color-muted)]">{time(v.checkIn)}{v.checkOut ? ` to ${time(v.checkOut)}` : ''}</span></li>)}
              </ul>
            ) : <p className="text-sm text-[var(--color-muted)]">No visits yet.</p>}
          </section>
        </div>
      )}
    </dialog>
  );
}
