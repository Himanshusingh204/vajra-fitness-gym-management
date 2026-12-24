import { Linking } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { getTeam } from '@/api/more';
import { ListRow } from '@/components/Card';
import { QueryList } from '@/components/QueryList';
import { useWorkGym } from '@/hooks/useWorkGym';

export default function Team() {
  const gymId = useWorkGym()!;
  const team = useQuery({ queryKey: ['gym', gymId, 'team'], queryFn: () => getTeam(gymId), enabled: !!gymId });
  const items = team.data && [
    ...team.data.trainers.map((t) => ({ ...t, job: t.specialization ? `Trainer, ${t.specialization}` : 'Trainer' })),
    ...team.data.staff.map((s) => ({ ...s, job: s.role || 'Staff' })),
  ];
  return (
    <QueryList
      edges={['bottom']}
      query={team}
      items={items}
      keyExtractor={(p) => p.id}
      renderItem={(p) => (
        <ListRow
          avatar={p.user.username}
          title={p.user.username}
          subtitle={[p.job, p.user.phone].filter(Boolean).join('\n')}
          onPress={p.user.phone ? () => Linking.openURL(`tel:${p.user.phone}`) : undefined}
          accessibilityHint="Calls this person"
        />
      )}
      empty={{ title: 'No team members yet', body: 'Add trainers and staff on the website.' }}
    />
  );
}
