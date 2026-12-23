import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addProgress, getMyProgress } from '@/api/more';
import { Button } from '@/components/Button';
import { Card, ListRow, Stat } from '@/components/Card';
import { Field } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { ErrorState, FormError, Loading } from '@/components/States';
import { Text } from '@/components/Text';
import { formatDate } from '@/lib/format';
import { space } from '@/theme';

const EMPTY = { weight: '', height: '', bodyFat: '' };

export default function Progress() {
  const queryClient = useQueryClient();
  const progress = useQuery({ queryKey: ['member', 'progress'], queryFn: getMyProgress });
  const [form, setForm] = useState(EMPTY);
  const save = useMutation({
    mutationFn: () =>
      addProgress({
        weight: Number(form.weight),
        ...(form.height ? { height: Number(form.height) } : {}),
        ...(form.bodyFat ? { bodyFat: Number(form.bodyFat) } : {}),
      }),
    onSuccess: () => {
      setForm(EMPTY);
      queryClient.invalidateQueries({ queryKey: ['member', 'progress'] });
    },
  });
  const valid = [form.weight, form.height || '1', form.bodyFat || '1'].every((v) => Number(v) > 0);
  const change = progress.data?.weightChange;

  return (
    <Screen edges={['bottom']} refreshing={progress.isRefetching} onRefresh={() => progress.refetch()}>
      {progress.isPending ? (
        <Loading />
      ) : progress.isError ? (
        <ErrorState error={progress.error} onRetry={() => progress.refetch()} />
      ) : (
        <View style={styles.stats}>
          <Stat label="Weight" value={progress.data.latest ? `${progress.data.latest.weight} kg` : '-'} tone="accent" />
          <Stat label="BMI" value={progress.data.bmi ?? '-'} />
          <Stat label="Change" value={change == null ? '-' : `${change > 0 ? '+' : ''}${change} kg`} />
        </View>
      )}

      <Card>
        <Text variant="heading">Add today's entry</Text>
        <FormError error={save.error} />
        <Field label="Weight (kg)" keyboardType="decimal-pad" value={form.weight} onChangeText={(weight) => setForm({ ...form, weight })} />
        <View style={styles.row}>
          <View style={styles.flex}>
            <Field label="Height (cm)" keyboardType="decimal-pad" value={form.height} onChangeText={(height) => setForm({ ...form, height })} />
          </View>
          <View style={styles.flex}>
            <Field label="Body fat (%)" keyboardType="decimal-pad" value={form.bodyFat} onChangeText={(bodyFat) => setForm({ ...form, bodyFat })} />
          </View>
        </View>
        <Button label="Save entry" onPress={() => save.mutate()} disabled={!valid} loading={save.isPending} />
      </Card>

      {!!progress.data?.logs.length && (
        <View style={styles.list}>
          <Text variant="heading">History</Text>
          {[...progress.data.logs]
            .sort((a, b) => b.date.localeCompare(a.date))
            .slice(0, 30)
            .map((l) => (
              <ListRow key={l.id} title={`${l.weight} kg`} subtitle={[formatDate(l.date), l.bodyFat ? `${l.bodyFat}% body fat` : null].filter(Boolean).join(', ')} />
            ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  row: { flexDirection: 'row', gap: space.md },
  flex: { flex: 1 },
  list: { gap: space.sm },
});
