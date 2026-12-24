import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Building2, Check, ChevronRight, Salad, TrendingUp, UserCircle } from 'lucide-react';
import { getMyAccount } from '../../api/auth.api';
import { getMyProgress } from '../../api/progress.api';
import { getMyNutritionPlans } from '../../api/nutrition.api';
import EmptyState from '../../components/ui/EmptyState';
import { MembershipPlans } from '../../components/MembershipPlans';
import SavedGyms from './SavedGyms';

const heading = 'text-3xl font-extrabold text-[var(--color-deepgray)] md:text-4xl';

// Home for a member who has not joined a gym. Everything here works without one.
export function NoGymHome({ name }: { name?: string }) {
  const { data: account } = useQuery({ queryKey: ['my-account'], queryFn: getMyAccount });
  const { data: progress } = useQuery({ queryKey: ['myProgress'], queryFn: getMyProgress });
  const { data: diets } = useQuery({ queryKey: ['myNutritionPlans'], queryFn: getMyNutritionPlans });

  const steps: { to: string; icon: ReactNode; title: string; hint: string; done: boolean }[] = [
    { to: '/profile', icon: <UserCircle />, title: 'Complete your profile', hint: 'Choose your username and add your phone number.', done: !!(account?.phone && account.handle) },
    { to: '/dashboard/progress', icon: <TrendingUp />, title: 'Log your weight', hint: 'Track weight, BMI and body fat over time.', done: !!progress?.entries },
    { to: '/dashboard/nutrition', icon: <Salad />, title: 'Write a diet plan', hint: 'Keep your daily meals in one place.', done: !!diets?.length },
    { to: '/dashboard/gyms', icon: <Building2 />, title: 'Join a gym', hint: 'Opens check-ins, classes, trainers and payments.', done: false },
  ];

  return (
    <div className="max-w-6xl space-y-10">
      <div>
        <h1 className={heading}>Welcome, {name?.split(' ')[0]}</h1>
        <p className="mt-2 text-[var(--color-muted)]">Start on your own today. Join a gym whenever you are ready.</p>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2">
        {steps.map((s) => (
          <li key={s.to}>
            <Link to={s.to} className="flex h-full items-center gap-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 transition-colors hover:border-[var(--color-primary)]">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[var(--color-primary)]/10 text-[var(--color-primary)] [&_svg]:h-5 [&_svg]:w-5" aria-hidden="true">{s.done ? <Check /> : s.icon}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold text-[var(--color-deepgray)]">{s.title}{s.done && <span className="ml-2 text-xs font-semibold text-green-700 dark:text-green-400">Done</span>}</span>
                <span className="block text-sm text-[var(--color-muted)]">{s.hint}</span>
              </span>
              <ChevronRight className="h-5 w-5 shrink-0 text-[var(--color-muted)]" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
      <SavedGyms />
    </div>
  );
}

const NEEDS_GYM: Record<string, { title: string; hint: string }> = {
  membership: { title: 'You have no membership yet', hint: 'Pick a plan below. The gym approves your request and your membership shows up here.' },
  fees: { title: 'No payments yet', hint: 'Fees and receipts from your gym will be listed here.' },
  attendance: { title: 'No visits yet', hint: 'Join a gym to check in and keep a streak.' },
  workouts: { title: 'No workout plans yet', hint: 'Trainers at your gym send your workout plans here.' },
  classes: { title: 'No classes yet', hint: 'Join a gym to see its class timetable and book a spot.' },
  pt: { title: 'No sessions yet', hint: 'Join a gym to book personal training with its trainers.' },
};

export function NeedsGym({ tab }: { tab: string }) {
  const navigate = useNavigate();
  const copy = NEEDS_GYM[tab] ?? NEEDS_GYM.membership;
  return (
    <div className="max-w-6xl space-y-8">
      <div className="rounded-xl border border-dashed border-[var(--color-border-strong)] bg-[var(--color-surface)]">
        <EmptyState icon={<Building2 className="h-8 w-8" />} title={copy.title} hint={copy.hint} actionLabel={tab === 'membership' ? undefined : 'Find a gym'} onAction={() => navigate('/dashboard/gyms')} />
      </div>
      {tab === 'membership' && <MembershipPlans />}
    </div>
  );
}
