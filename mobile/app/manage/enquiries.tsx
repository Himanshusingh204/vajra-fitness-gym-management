import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getEnquiries } from '@/api/gym';
import { updateEnquiry } from '@/api/manage';
import { Button } from '@/components/Button';
import { Card, StatusPill } from '@/components/Card';
import { Chips } from '@/components/Chips';
import { ContactButtons } from '@/components/ContactButtons';
import { Field } from '@/components/Field';
import { QueryList } from '@/components/QueryList';
import { FormError } from '@/components/States';
import { Text } from '@/components/Text';
import { useWorkGym } from '@/hooks/useWorkGym';
import { formatDate, isOpenEnquiry } from '@/lib/format';
import { space } from '@/theme';

const group = (status: string) => (isOpenEnquiry(status) ? 'Open' : status === 'CONVERTED' ? 'Joined' : 'Closed');

export default function Enquiries() {
  const gymId = useWorkGym()!;
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<string | undefined>('Open');
  const enquiries = useQuery({ queryKey: ['gym', gymId, 'enquiries'], queryFn: () => getEnquiries(gymId), enabled: !!gymId });
  const update = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'CONVERTED' | 'CLOSED' | 'PENDING' }) => updateEnquiry(id, status),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['gym', gymId, 'enquiries'] }),
  });
  const q = search.trim().toLowerCase();
  const items = enquiries.data?.filter((e) => (!filter || group(e.status) === filter) && `${e.name} ${e.phone}`.toLowerCase().includes(q));
  const busy = (id: string, status: string) => update.isPending && update.variables.id === id && update.variables.status === status;

  return (
    <QueryList
      edges={['bottom']}
      query={enquiries}
      items={items}
      keyExtractor={(e) => e.id}
      header={
        <>
          <Field label="Search" placeholder="Name or phone" value={search} onChangeText={setSearch} autoCorrect={false} />
          <Chips label="Show" options={['Open', 'Joined', 'Closed']} value={filter} onChange={setFilter} all="All" />
          <FormError error={update.error} />
        </>
      }
      renderItem={(e) => (
        <Card>
          <View style={styles.between}>
            <Text variant="label" style={styles.fill}>{e.name}</Text>
            <StatusPill status={group(e.status)} tone={isOpenEnquiry(e.status) ? 'warning' : e.status === 'CONVERTED' ? 'success' : 'neutral'} />
          </View>
          <Text muted>{e.phone}, {formatDate(e.date)}</Text>
          {e.notes ? <Text variant="small">{e.notes}</Text> : null}
          <ContactButtons phone={e.phone} text={`Hi ${e.name}, thanks for asking about our gym. When would you like to visit?`} />
          <View style={styles.row}>
            {isOpenEnquiry(e.status) ? (
              <>
                <Button compact label="Joined" onPress={() => update.mutate({ id: e.id, status: 'CONVERTED' })} loading={busy(e.id, 'CONVERTED')} />
                <Button compact variant="ghost" label="Close" onPress={() => update.mutate({ id: e.id, status: 'CLOSED' })} loading={busy(e.id, 'CLOSED')} />
              </>
            ) : (
              <Button compact variant="ghost" label="Open again" onPress={() => update.mutate({ id: e.id, status: 'PENDING' })} loading={busy(e.id, 'PENDING')} />
            )}
          </View>
        </Card>
      )}
      empty={{ title: 'No enquiries here', body: 'People who ask about your gym on its page appear here.' }}
    />
  );
}

const styles = StyleSheet.create({
  between: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  fill: { flex: 1 },
  row: { flexDirection: 'row', gap: space.sm },
});
