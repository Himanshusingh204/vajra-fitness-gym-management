import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useMutation } from '@tanstack/react-query';
import { ArrowRight, CalendarCheck } from 'lucide-react';
import { sendGymEnquiry } from '../../api/gym.api';
import { formatDuration, formatPrice } from '../../utils/format';
import { useAuthStore } from '../../store/useAuthStore';
import { useGymSite } from './gymData';

const TIMES = ['Morning', 'Afternoon', 'Evening'];
const VISIT_DAYS = 7;

const nextDays = () =>
  Array.from({ length: VISIT_DAYS }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i + 1);
    return d;
  });

const chip = (on: boolean) =>
  `cursor-pointer rounded-lg border text-center transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--color-primary)] ${
    on ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-white dark:text-[#0d0d0d]' : 'border-[var(--color-border-strong)] text-[var(--color-charcoal)] hover:border-[var(--color-primary)]'
  }`;

// Goes to the gym as an enquiry; the gym calls back to confirm.
function VisitForm({ gymId }: { gymId: string }) {
  const username = useAuthStore((s) => s.user?.username);
  const [days] = useState(nextDays);
  const [day, setDay] = useState(0);
  const [time, setTime] = useState(TIMES[0]);
  const [name, setName] = useState(username ?? '');
  const [phone, setPhone] = useState('');
  const when = days[day].toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
  const send = useMutation({
    mutationFn: () => sendGymEnquiry(gymId, { name, phone, notes: `Wants to visit on ${when}, ${time.toLowerCase()}.` }),
  });

  if (send.isSuccess) {
    return <p role="status" className="mt-4 rounded-xl bg-[var(--color-base-dark)] p-4 text-sm leading-relaxed text-[var(--color-charcoal)]">Request sent for {when}, {time.toLowerCase()}. The gym will call you to confirm.</p>;
  }
  const submit = (e: FormEvent) => {
    e.preventDefault();
    send.mutate();
  };
  return (
    <form onSubmit={submit} className="mt-4 space-y-4">
      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-[var(--color-deepgray)]">Day</legend>
        <div className="grid grid-cols-7 gap-1">
          {days.map((d, i) => (
            <label key={i} className={`${chip(day === i)} py-1.5`}>
              <input type="radio" name="visit-day" checked={day === i} onChange={() => setDay(i)} className="sr-only" />
              <span className="block text-xs">{d.toLocaleDateString('en-IN', { weekday: 'short' })}</span>
              <span className="block font-bold tabular-nums">{d.getDate()}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-[var(--color-deepgray)]">Time</legend>
        <div className="grid grid-cols-3 gap-2">
          {TIMES.map((t) => (
            <label key={t} className={`${chip(time === t)} py-2.5 text-sm font-semibold`}>
              <input type="radio" name="visit-time" checked={time === t} onChange={() => setTime(t)} className="sr-only" />
              {t}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="grid gap-1.5 text-sm font-semibold text-[var(--color-deepgray)]">
        Your name
        <input required minLength={2} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className="input-field font-normal" />
      </label>
      <label className="grid gap-1.5 text-sm font-semibold text-[var(--color-deepgray)]">
        Phone number
        <input required inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="input-field font-normal" />
      </label>
      {send.isError && <p role="alert" className="text-sm text-[var(--color-primary)]">Couldn't send your request. Check the phone number and try again.</p>}
      <button type="submit" disabled={send.isPending} className="btn-primary min-h-11 w-full">{send.isPending ? 'Sending...' : 'Request a visit'}</button>
    </form>
  );
}

export default function JoinCard() {
  const { gym, joinUrl } = useGymSite();
  const [planId, setPlanId] = useState(gym.plans[0]?.id);
  const [visiting, setVisiting] = useState(false);

  return (
    <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[0_24px_50px_-36px_rgba(0,0,0,0.5)] sm:p-6">
      <h2 className="text-xl font-extrabold tracking-tight text-[var(--color-deepgray)]">Join {gym.name}</h2>
      {gym.plans.length > 0 && (
        <fieldset className="mt-4 max-h-80 space-y-2 overflow-y-auto">
          <legend className="sr-only">Membership plan</legend>
          {gym.plans.map((p) => (
            <label
              key={p.id}
              className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border px-4 py-2.5 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--color-primary)] ${
                planId === p.id ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/5' : 'border-[var(--color-border)] hover:border-[var(--color-border-strong)]'
              }`}
            >
              <input type="radio" name="plan" checked={planId === p.id} onChange={() => setPlanId(p.id)} className="h-4 w-4 shrink-0 accent-[var(--color-primary)] dark:[color-scheme:dark]" />
              <span className="min-w-0 flex-1">
                <span className="block break-words font-semibold text-[var(--color-deepgray)]">{p.name}</span>
                <span className="block text-sm text-[var(--color-muted)]">{formatDuration(p.duration)}</span>
              </span>
              <span className="shrink-0 text-lg font-extrabold tabular-nums text-[var(--color-deepgray)]">{formatPrice(p.price)}</span>
            </label>
          ))}
        </fieldset>
      )}
      <Link to={planId ? `${joinUrl}&plan=${planId}` : joinUrl} className="btn-primary group mt-4 min-h-12 w-full">
        Send join request
        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1 motion-reduce:transition-none" />
      </Link>
      <p className="mt-2 text-center text-sm text-[var(--color-muted)]">The gym confirms your start date.</p>
      <div className="mt-5 border-t border-[var(--color-border)] pt-5">
        {visiting ? (
          <>
            <h3 className="font-bold text-[var(--color-deepgray)]">Visit the gym first</h3>
            <VisitForm gymId={gym.id} />
          </>
        ) : (
          <button type="button" onClick={() => setVisiting(true)} className="btn-outline min-h-11 w-full">
            <CalendarCheck className="h-4 w-4" /> Book a visit
          </button>
        )}
      </div>
    </div>
  );
}
