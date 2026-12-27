import { gymPath } from '../utils/routes';
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { BadgeCheck, Clock, Dumbbell, MapPin } from 'lucide-react';
import { getPublicGyms } from '../api/gym.api';
import { splitList } from '../pages/gym-site/gymData';
import GymLogo from './GymLogo';
import { RatingBadge } from './Stars';
import { formatDuration, formatPrice } from '../utils/format';

const LENGTHS: [string, (days: number) => boolean][] = [
  ['Any length', () => true],
  ['Up to 1 month', (d) => d <= 31],
  ['2 to 6 months', (d) => d > 31 && d <= 186],
  ['Over 6 months', (d) => d > 186],
];
const PAGE = 9;

// Every gym's plans in one list, cheapest per month first. gymId limits it to one gym.
export function MembershipPlans({ gymId }: { gymId?: string }) {
  const { data: gyms = [], isLoading, isError, refetch } = useQuery({ queryKey: ['public-gyms'], queryFn: getPublicGyms, staleTime: 60_000 });
  const [city, setCity] = useState('');
  const [length, setLength] = useState(0);
  const [shown, setShown] = useState(PAGE);

  const cities = useMemo(() => [...new Set(gyms.map((g) => g.city))].sort(), [gyms]);
  const plans = useMemo(
    () =>
      gyms
        .filter((g) => (!gymId || g.id === gymId) && (!city || g.city === city))
        .flatMap((gym) => gym.membershipPlans.filter((p) => p.isActive !== false && LENGTHS[length][1](p.duration)).map((plan) => ({ gym, plan })))
        .sort((a, b) => a.plan.price / a.plan.duration - b.plan.price / b.plan.duration),
    [gyms, gymId, city, length],
  );

  if (isLoading) return <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="h-96 animate-pulse rounded-xl bg-[var(--color-border)]" />)}</div>;
  if (isError) return <p role="alert" className="text-center text-[var(--color-muted)]">We couldn't load the plans. <button type="button" className="font-semibold underline" onClick={() => refetch()}>Try again</button></p>;

  return (
    <div>
      {!gymId && (
        <div className="mb-6 grid gap-3 sm:grid-cols-2 md:mx-auto md:max-w-xl">
          <select aria-label="City" className="input-field min-h-11" value={city} onChange={(e) => { setCity(e.target.value); setShown(PAGE); }}>
            <option value="">All cities</option>
            {cities.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select aria-label="Membership length" className="input-field min-h-11" value={length} onChange={(e) => { setLength(Number(e.target.value)); setShown(PAGE); }}>
            {LENGTHS.map(([label], i) => <option key={label} value={i}>{label}</option>)}
          </select>
        </div>
      )}

      {plans.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[var(--color-border-strong)] p-10 text-center text-[var(--color-muted)]">
          {gymId ? 'This gym has not published any plans yet.' : 'No memberships match. Try another city or length.'}
        </p>
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {plans.slice(0, shown).map(({ gym, plan }) => (
            <li key={plan.id} className="group flex flex-col overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-[var(--color-border-strong)] hover:shadow-[0_20px_45px_-32px_rgba(0,0,0,0.45)]">
              <Link to={gymPath(gym)} aria-label={`View ${gym.name}`} className="relative block h-36 overflow-hidden bg-[var(--color-section-dark)]">
                <img src={gym.imageUrl || '/gym/2.webp'} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
              </Link>
              <div className="flex flex-1 flex-col p-5 pt-0">
                <div className="flex items-end justify-between gap-3">
                  <GymLogo gym={gym} className="relative -mt-7 h-14 w-14 shadow-sm" />
                  <RatingBadge avg={gym.ratingAvg} count={gym.ratingCount} />
                </div>
                <h3 className="mt-3 flex items-center gap-1.5 text-lg font-extrabold leading-tight text-[var(--color-deepgray)]">
                  <Link to={gymPath(gym)} className="min-w-0 truncate hover:text-[var(--color-primary)]">{gym.name}</Link>
                  <BadgeCheck aria-label="Verified gym" className="h-4 w-4 shrink-0 text-[var(--color-secondary)]" />
                </h3>
                <ul className="mt-2 space-y-1 text-sm text-[var(--color-muted)]">
                  <li className="flex items-center gap-1.5"><MapPin className="h-4 w-4 shrink-0" aria-hidden="true" /> <span className="truncate">{gym.city}, {gym.state}</span></li>
                  {gym.openingHours && <li className="flex items-center gap-1.5"><Clock className="h-4 w-4 shrink-0" aria-hidden="true" /> <span className="truncate">{gym.openingHours}</span></li>}
                  {splitList(gym.facilities).length > 0 && <li className="flex items-center gap-1.5"><Dumbbell className="h-4 w-4 shrink-0" aria-hidden="true" /> <span className="truncate">{splitList(gym.facilities).join(', ')}</span></li>}
                </ul>
                <div className="mt-4 rounded-lg bg-[var(--color-base-dark)]/60 p-3.5">
                  <p className="font-bold text-[var(--color-deepgray)]">{plan.name}</p>
                  {plan.description && <p className="mt-0.5 line-clamp-2 text-sm text-[var(--color-muted)]">{plan.description}</p>}
                </div>
                <div className="mt-auto flex flex-wrap items-end justify-between gap-3 pt-4">
                  <p>
                    <span className="text-2xl font-extrabold tabular-nums text-[var(--color-deepgray)]">{formatPrice(plan.price)}</span>
                    <span className="text-sm text-[var(--color-muted)]"> / {formatDuration(plan.duration)}</span>
                    {plan.duration >= 60 && <span className="block text-xs text-[var(--color-muted)]">about {formatPrice(Math.round(plan.price / (plan.duration / 30)))} a month</span>}
                  </p>
                  <Link to={`/register/member?gym=${gym.id}&plan=${plan.id}`} className="btn-primary min-h-11" aria-label={`Join ${gym.name} on ${plan.name}`}>Join</Link>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {plans.length > shown && (
        <div className="mt-8 text-center"><button type="button" className="btn-outline min-h-11" onClick={() => setShown(shown + PAGE)}>Show more memberships</button></div>
      )}
    </div>
  );
}
