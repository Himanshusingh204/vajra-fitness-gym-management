import { useQuery } from '@tanstack/react-query';
import { getPlans } from '@/api/more';
import { ListRow, StatusPill } from '@/components/Card';
import { QueryList } from '@/components/QueryList';
import { useWorkGym } from '@/hooks/useWorkGym';
import { formatMoney } from '@/lib/format';

export default function Plans() {
  const gymId = useWorkGym()!;
  const plans = useQuery({ queryKey: ['gym', gymId, 'plans'], queryFn: () => getPlans(gymId), enabled: !!gymId });
  return (
    <QueryList
      edges={['bottom']}
      query={plans}
      items={plans.data}
      keyExtractor={(p) => p.id}
      renderItem={(p) => (
        <ListRow title={p.name} subtitle={`${formatMoney(p.price)} for ${p.duration} days`} right={<StatusPill status={p.isActive ? 'ACTIVE' : 'INACTIVE'} />} />
      )}
      empty={{ title: 'No plans yet', body: 'Add your membership plans on the website.' }}
    />
  );
}
