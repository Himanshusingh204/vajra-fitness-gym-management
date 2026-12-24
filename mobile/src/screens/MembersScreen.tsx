import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { getGymMembers } from '../api/gym';
import { Button } from '../components/Button';
import { ListRow, StatusPill } from '../components/Card';
import { Chips, countBy } from '../components/Chips';
import { Field } from '../components/Field';
import { QueryList } from '../components/QueryList';
import { useWorkGym } from '../hooks/useWorkGym';
import { statusLabel } from '../lib/format';
import { useUser } from '../providers/AuthProvider';

export default function MembersScreen() {
  const gymId = useWorkGym();
  const user = useUser();
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<string>();
  const members = useQuery({ queryKey: ['gym', gymId, 'members'], queryFn: () => getGymMembers(gymId!), enabled: !!gymId });

  // Only the gym owner may open a member's detail; staff get names only from the API.
  const canOpen = user.role === 'GYM_ADMIN';
  const q = search.trim().toLowerCase();
  const counts = countBy(members.data, (m) => m.status);
  const items = members.data?.filter((m) =>
    (!status || m.status === status) && `${m.user.username} ${m.user.email ?? ''} ${m.user.phone ?? ''}`.toLowerCase().includes(q),
  );

  return (
    <QueryList
      title="Members"
      subtitle={members.data ? `${members.data.length} total` : undefined}
      query={members}
      items={items}
      keyExtractor={(m) => m.id}
      header={
        <>
          {canOpen ? <Button label="Add a member" icon="person-add-outline" onPress={() => router.push('/manage/add-member')} /> : null}
          <Field label="Search" placeholder={canOpen ? 'Name, email or phone' : 'Name'} value={search} onChangeText={setSearch} autoCorrect={false} />
          <Chips label="Status" options={[...counts.keys()]} value={status} onChange={setStatus} all={`All ${members.data?.length ?? 0}`} text={(s) => `${statusLabel(s)} ${counts.get(s)}`} />
        </>
      }
      renderItem={(m) => (
        <ListRow
          avatar={m.user.username}
          title={m.user.username}
          subtitle={[m.membershipPlan?.name, m.user.phone].filter(Boolean).join(', ') || undefined}
          right={<StatusPill status={m.status} />}
          onPress={canOpen ? () => router.push({ pathname: '/members/[id]', params: { id: m.id } }) : undefined}
        />
      )}
      empty={{ title: 'No members found' }}
    />
  );
}
