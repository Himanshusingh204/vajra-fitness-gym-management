import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { setPlanStop, type SubscriptionSummary } from '../../api/saas.api';
import { errorText } from '../../utils/errorText';

/** Lets the owner stop the Kavach plan at its end date, and undo it before then. */
export default function StopPlan({ subscription }: { subscription: SubscriptionSummary }) {
  const qc = useQueryClient();
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState('');
  const change = useMutation({
    mutationFn: (stop: boolean) => setPlanStop(stop, reason.trim() || undefined),
    onSuccess: () => {
      setAsking(false);
      setReason('');
      qc.invalidateQueries({ queryKey: ['my-gym-subscription'] });
      qc.invalidateQueries({ queryKey: ['my-subscription'] });
    },
  });
  if (!['ACTIVE', 'TRIAL'].includes(subscription.status)) return null;
  const end = subscription.endDate ? new Date(subscription.endDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : 'the end date';

  return (
    <div className="mt-5 border-t border-[var(--color-border)] pt-5">
      {subscription.cancelAtPeriodEnd ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p role="status" className="text-sm text-[var(--color-charcoal)]">You cancelled this plan. Everything works until {end}, then your console becomes view-only.</p>
          <button type="button" className="btn-primary min-h-11" disabled={change.isPending} onClick={() => change.mutate(false)}>Keep my plan</button>
        </div>
      ) : asking ? (
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); change.mutate(true); }}>
          <p className="text-sm text-[var(--color-charcoal)]">You keep full access until {end} and are not charged again. Your data stays.</p>
          <label className="block text-sm font-semibold">Why are you leaving? (optional)
            <input className="input-field mt-1.5" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="btn-outline min-h-11 text-red-600!" disabled={change.isPending}>{change.isPending ? 'Cancelling…' : 'Cancel plan'}</button>
            <button type="button" className="btn-outline min-h-11" onClick={() => setAsking(false)}>Go back</button>
          </div>
        </form>
      ) : (
        <button type="button" className="text-sm font-semibold text-[var(--color-muted)] hover:text-red-600 hover:underline" onClick={() => setAsking(true)}>Cancel plan</button>
      )}
      {change.isError && <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">{errorText(change.error)}</p>}
    </div>
  );
}
