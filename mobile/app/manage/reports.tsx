import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Screen } from '@/components/Screen';
import { Segmented } from '@/components/Segmented';
import { FormError } from '@/components/States';
import { Text } from '@/components/Text';
import { usePlan } from '@/hooks/usePlan';
import { useWorkGym } from '@/hooks/useWorkGym';
import { localDateKey } from '@/lib/format';
import { REPORT_FEATURE } from '@/lib/planFeatures';
import { saveFile } from '@/lib/saveFile';
import { space } from '@/theme';

// `dated` reports follow the period above; the others show today's position.
const REPORTS = [
  { kind: 'payments', title: 'Fees and payments', dated: true },
  { kind: 'memberships', title: 'Memberships sold', dated: true },
  { kind: 'attendance', title: 'Attendance', dated: true },
  { kind: 'bookings', title: 'Personal training', dated: true },
  { kind: 'enquiries', title: 'Enquiries', dated: true },
  { kind: 'expenses', title: 'Expenses', dated: true },
  { kind: 'payroll', title: 'Payroll', dated: true },
  { kind: 'sales', title: 'Shop sales', dated: true },
  { kind: 'members', title: 'Members', dated: false },
  { kind: 'stock', title: 'Shop stock', dated: false },
  { kind: 'equipment', title: 'Equipment', dated: false },
];

type Period = 'month' | 'last' | 'all';

const range = (period: Period) => {
  if (period === 'all') return '';
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth() - (period === 'last' ? 1 : 0), 1);
  const last = period === 'last' ? new Date(now.getFullYear(), now.getMonth(), 0) : now;
  return `?from=${localDateKey(first)}&to=${localDateKey(last)}`;
};

export default function Reports() {
  const gymId = useWorkGym();
  const { isLocked } = usePlan();
  const [period, setPeriod] = useState<Period>('month');
  const save = useMutation({
    mutationFn: async ({ kind, type, dated }: { kind: string; type: 'pdf' | 'csv'; dated: boolean }) => {
      const done = await saveFile(`/exports/gym/${gymId}/${kind}.${type}${dated ? range(period) : ''}`, `${kind}-${localDateKey()}`, type);
      if (!done) throw new Error('Files can be saved from the phone or Windows app.');
    },
  });

  return (
    <Screen edges={['bottom']} subtitle="PDF pages are ready to print. CSV opens in Excel." title="Save a report">
      <Segmented<Period>
        label="Period"
        value={period}
        onChange={setPeriod}
        options={[
          { value: 'month', label: 'This month' },
          { value: 'last', label: 'Last month' },
          { value: 'all', label: 'Everything' },
        ]}
      />
      <FormError error={save.error} />
      <View style={styles.grid}>
        {REPORTS.filter(({ kind }) => !isLocked(REPORT_FEATURE[kind])).map(({ kind, title, dated }) => (
          <Card key={kind} style={styles.card}>
            <Text variant="label">{title}</Text>
            <Text variant="small" muted>
              {dated ? 'For the period above' : 'As of today'}
            </Text>
            <View style={styles.row}>
              {(['pdf', 'csv'] as const).map((type) => (
                <View key={type} style={styles.flex}>
                  <Button
                    compact
                    variant="secondary"
                    label={type.toUpperCase()}
                    accessibilityHint={`Saves ${title}`}
                    onPress={() => save.mutate({ kind, type, dated })}
                    loading={save.isPending && save.variables.kind === kind && save.variables.type === type}
                    disabled={save.isPending || !gymId}
                  />
                </View>
              ))}
            </View>
          </Card>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  card: { flexGrow: 1, flexBasis: 240 },
  row: { flexDirection: 'row', gap: space.sm },
  flex: { flex: 1 },
});
