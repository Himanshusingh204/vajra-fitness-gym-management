import { useQuery } from '@tanstack/react-query';
import { getMyPlan } from '../api/more';
import { isLocked } from '../lib/planFeatures';

export function usePlan() {
  const plan = useQuery({ queryKey: ['gym', 'plan'], queryFn: getMyPlan });
  return { isPending: plan.isPending, isLocked: (feature: string | undefined) => isLocked(plan.data, feature) };
}
