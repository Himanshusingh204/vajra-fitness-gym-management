import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getTeam } from '@/api/more';
import { Card, ListRow } from '@/components/Card';
import { Chips } from '@/components/Chips';
import { ContactButtons } from '@/components/ContactButtons';
import { QueryList } from '@/components/QueryList';
import { Text } from '@/components/Text';
import { useWorkGym } from '@/hooks/useWorkGym';

export default function Team() {
  const gymId = useWorkGym()!;
  const team = useQuery({ queryKey: ['gym', gymId, 'team'], queryFn: () => getTeam(gymId), enabled: !!gymId });
  const [kind, setKind] = useState<string>();
  const people = team.data && [
    ...team.data.trainers.map((t) => ({ ...t, kind: 'Trainers', job: t.specialization ? `Trainer, ${t.specialization}` : 'Trainer' })),
    ...team.data.staff.map((s) => ({ ...s, kind: 'Front desk', job: s.role || 'Staff' })),
  ];
  const items = people?.filter((p) => !kind || p.kind === kind);
  return (
    <QueryList
      edges={['bottom']}
      query={team}
      items={items}
      keyExtractor={(p) => p.id}
      header={<Chips label="Show" options={['Trainers', 'Front desk']} value={kind} onChange={setKind} all="Everyone" />}
      renderItem={(p) =>
        p.user.phone ? (
          <Card>
            <Text variant="label">{p.user.username}</Text>
            <Text variant="small" muted>{p.job}, {p.user.phone}</Text>
            <ContactButtons phone={p.user.phone} text={`Hi ${p.user.username}`} />
          </Card>
        ) : (
          <ListRow avatar={p.user.username} title={p.user.username} subtitle={p.job} />
        )
      }
      empty={{ title: 'No team members yet', body: 'Add trainers and staff on the website.' }}
    />
  );
}
