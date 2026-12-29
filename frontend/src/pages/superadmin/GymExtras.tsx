import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../services/api';
import { errorText } from '../../utils/errorText';
import { PLAN_FEATURES } from '../../utils/planFeatures';

type Props = { gym: { id: string; name: string; extraFeatures: string[] }; planFeatures: string };

const parse = (raw: string): string[] => {
  try {
    return JSON.parse(raw) as string[];
  } catch {
    return [];
  }
};

/** Opens single features for one gym, on top of its plan. */
export default function GymExtras({ gym, planFeatures }: Props) {
  const queryClient = useQueryClient();
  const included = parse(planFeatures);
  const [chosen, setChosen] = useState(gym.extraFeatures);
  const save = useMutation({
    mutationFn: () => api.put(`/admin/gyms/${gym.id}/features`, { features: chosen }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['saas-subscriptions'] }),
  });

  return (
    <details className="mt-2 text-left">
      <summary className="cursor-pointer text-xs font-semibold text-[var(--color-primary)]">Extra features{gym.extraFeatures.length ? ` (${gym.extraFeatures.length})` : ''}</summary>
      <fieldset className="mt-2 space-y-1.5 rounded-lg border border-[var(--color-border)] p-3">
        <legend className="sr-only">Extra features for {gym.name}</legend>
        {Object.entries(PLAN_FEATURES).map(([code, label]) => {
          const inPlan = included.includes(code);
          return (
            <label key={code} className="flex items-center gap-2 text-xs">
              <input type="checkbox" className="check" disabled={inPlan} checked={inPlan || chosen.includes(code)}
                onChange={(e) => setChosen(e.target.checked ? [...chosen, code] : chosen.filter((c) => c !== code))} />
              {label}{inPlan && <span className="text-[var(--color-muted)]">(in plan)</span>}
            </label>
          );
        })}
        <button type="button" onClick={() => save.mutate()} disabled={save.isPending} className="btn-primary mt-2 px-3 py-1.5 text-xs">{save.isPending ? 'Saving…' : 'Save'}</button>
        <p role="status" className="text-xs text-[var(--color-muted)]">{save.isSuccess ? 'Saved. The gym has them within a minute.' : ''}</p>
        {save.isError && <p role="alert" className="text-xs text-red-600">{errorText(save.error)}</p>}
      </fieldset>
    </details>
  );
}
