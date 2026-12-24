import { Link } from 'react-router';
import { Lock } from 'lucide-react';

/** Shown where the gym's Kavach plan does not include a feature. */
export default function PlanLock({ feature, note }: { feature: string; note?: string }) {
  return (
    <div role="status" className="flex flex-wrap items-center gap-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
      <Lock className="h-6 w-6 shrink-0 text-[var(--color-primary)]" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="font-bold dark:text-white">Your plan does not include {feature}</p>
        <p className="mt-1 text-sm text-[var(--color-muted)]">{note ?? 'Move to a plan that includes it and it opens straight away.'}</p>
      </div>
      <Link to="/subscription" className="btn-primary">See plans</Link>
    </div>
  );
}
