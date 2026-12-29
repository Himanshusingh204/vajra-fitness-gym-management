import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getMyDays, getMySummary, type TrackerDay } from '@/api/more';
import { Button } from '@/components/Button';
import { Card, ListRow, Stat } from '@/components/Card';
import { Field } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { Segmented } from '@/components/Segmented';
import { ErrorState, FormError, Loading } from '@/components/States';
import { Text } from '@/components/Text';
import { formatDate } from '@/lib/format';
import { newId, outbox, sendOrKeep, useOutbox } from '@/lib/offline';
import { useTheme } from '@/providers/ThemeProvider';
import { radius, space } from '@/theme';

type MetricKey = Exclude<keyof TrackerDay, 'date'>;
type Metric = {
  key: MetricKey;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  goal: number;
  max: number;
  // Stored units in one shown unit: sleep is kept in minutes and shown in hours.
  per: number;
  unit: string;
  adds: [number, string][];
};

// Keep goals, limits and steps the same as frontend/src/pages/member/trackerMetrics.ts, and goals the same as
// GOALS in backend/src/controllers/tracker.controller.ts.
const METRICS: Metric[] = [
  { key: 'steps', label: 'Steps', icon: 'footsteps-outline', goal: 8000, max: 100_000, per: 1, unit: 'steps', adds: [[1000, '1,000'], [2500, '2,500']] },
  { key: 'waterMl', label: 'Water', icon: 'water-outline', goal: 2500, max: 20_000, per: 1, unit: 'ml', adds: [[250, '250 ml'], [500, '500 ml']] },
  { key: 'sleepMinutes', label: 'Sleep', icon: 'moon-outline', goal: 480, max: 1440, per: 60, unit: 'hours', adds: [[30, '30 min'], [60, '1 hour']] },
  { key: 'activeMinutes', label: 'Workout', icon: 'barbell-outline', goal: 30, max: 1440, per: 1, unit: 'min', adds: [[15, '15 min'], [30, '30 min']] },
];

const KEY = ['member', 'tracker'];
const EMPTY = { steps: 0, waterMl: 0, sleepMinutes: 0, activeMinutes: 0 };
const shown = (m: Metric, value: number) => (Math.round((value / m.per) * 10) / 10).toLocaleString('en-IN');

// The gym's calendar day, which is what the server checks against.
const todayKey = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

const waitingFor = (date: string) => outbox.items().filter((i) => i.kind === 'tracker' && !i.error && i.body.date === date);

// Totals saved offline for the same day go along, so an old one can't land after this one.
async function saveDay(day: Partial<TrackerDay> & { date: string }) {
  const waiting = waitingFor(day.date);
  const body = Object.assign({}, ...waiting.map((i) => i.body), day);
  const result = await sendOrKeep({ id: newId(), kind: 'tracker', method: 'put', label: `Daily tracker: ${formatDate(day.date)}`, path: '/tracker', body }, () => ({}));
  for (const item of waiting) await outbox.remove(item.id);
  return result;
}

function MetricCard({ metric: m, value, onSave }: { metric: Metric; value: number; onSave: (value: number) => void }) {
  const { colors } = useTheme();
  const [draft, setDraft] = useState('');
  const percent = Math.min(100, Math.round((value / m.goal) * 100));
  const typed = Math.round(Number(draft) * m.per);
  const valid = draft.trim() !== '' && typed >= 0 && typed <= m.max;

  return (
    <Card>
      <View style={styles.row}>
        <Ionicons name={m.icon} size={22} color={colors.accent} />
        <View style={styles.flex}>
          <Text variant="heading">{m.label}</Text>
        </View>
        <Text variant="small" muted>
          {percent >= 100 ? 'Goal reached' : `${percent}%`}
        </Text>
      </View>
      <Text variant="title">{shown(m, value)}</Text>
      <Text variant="small" muted>
        of {shown(m, m.goal)} {m.unit}
      </Text>
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={`${m.label} goal`}
        accessibilityValue={{ min: 0, max: 100, now: percent }}
        style={[styles.track, { backgroundColor: colors.surfaceMuted }]}
      >
        <View style={[styles.bar, { width: `${percent}%`, backgroundColor: colors.accent }]} />
      </View>
      <View style={styles.row}>
        {m.adds.map(([amount, label]) => (
          <View key={amount} style={styles.flex}>
            <Button
              label={`+ ${label}`}
              variant="secondary"
              accessibilityHint={`Adds to today's ${m.label.toLowerCase()}`}
              disabled={value >= m.max}
              onPress={() => onSave(Math.min(m.max, value + amount))}
            />
          </View>
        ))}
      </View>
      <Field label={`Set today's total (${m.unit})`} keyboardType="decimal-pad" value={draft} onChangeText={setDraft} />
      <Button
        label={`Save ${m.label.toLowerCase()}`}
        disabled={!valid}
        onPress={() => {
          onSave(typed);
          setDraft('');
        }}
      />
    </Card>
  );
}

const PERIODS = [7, 30, 90].map((d) => ({ value: String(d), label: `${d} days` }));

// Worked out on the server, so the website shows the same numbers.
function Numbers() {
  const [days, setDays] = useState('30');
  const summary = useQuery({ queryKey: [...KEY, 'summary', days], queryFn: () => getMySummary(Number(days)), placeholderData: keepPreviousData });
  const data = summary.data;
  return (
    <View style={styles.list}>
      <Text variant="heading">My analytics</Text>
      <Segmented label="Period" value={days} options={PERIODS} onChange={setDays} />
      {summary.isError ? (
        <ErrorState error={summary.error} onRetry={() => summary.refetch()} />
      ) : !data ? (
        <Loading />
      ) : (
        <>
          <View style={styles.stats}>
            <Stat label="Days in a row" value={data.streak} icon="flame-outline" tone="warning" />
            <Stat label="Days logged" value={data.daysLogged} icon="create-outline" />
            <Stat label="Gym visits" value={data.visits} icon="enter-outline" tone="accent" />
          </View>
          {METRICS.map((m) => {
            const { average, best, goalDays, previousAverage } = data.metrics[m.key];
            const change = previousAverage && average ? Math.round(((average - previousAverage) / previousAverage) * 100) : null;
            return (
              <ListRow
                key={m.key}
                icon={m.icon}
                title={`${m.label}: ${shown(m, average)}${m.key === 'steps' ? '' : ` ${m.unit}`} on an average day`}
                subtitle={`Best ${shown(m, best)}, goal reached on ${goalDays} ${goalDays === 1 ? 'day' : 'days'}${change === null ? '' : `, ${change > 0 ? '+' : ''}${change}% on the ${days} days before`}`}
              />
            );
          })}
        </>
      )}
    </View>
  );
}

// Manual entry only: nothing here reads the phone's step counter.
export default function Tracker() {
  const queryClient = useQueryClient();
  const tracker = useQuery({ queryKey: KEY, queryFn: getMyDays });
  const waiting = useOutbox().filter((i) => i.kind === 'tracker' && !i.error);
  const save = useMutation({
    mutationKey: KEY,
    mutationFn: saveDay,
    // One at a time, so quick taps reach the server in order.
    scope: { id: 'tracker' },
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey: KEY }) === 1) return queryClient.invalidateQueries({ queryKey: KEY });
    },
  });

  // Without internet the saved copy is old, so what is still waiting to be sent goes on top.
  const withWaiting = (day: TrackerDay): TrackerDay => Object.assign({}, day, ...waiting.filter((i) => i.body.date === day.date).map((i) => i.body));
  const days = (tracker.data?.days ?? []).map(withWaiting);
  const now = todayKey();
  const today = days.find((d) => d.date === now) ?? withWaiting({ ...EMPTY, date: now });

  const setToday = (key: MetricKey, value: number) => {
    const date = todayKey();
    void queryClient.cancelQueries({ queryKey: KEY });
    queryClient.setQueryData<{ days: TrackerDay[] }>(KEY, (old) =>
      old && {
        days: old.days.some((d) => d.date === date)
          ? old.days.map((d) => (d.date === date ? { ...d, [key]: value } : d))
          : [...old.days.slice(1), { ...EMPTY, date, [key]: value }],
      },
    );
    save.mutate({ date, [key]: value });
  };

  return (
    <Screen edges={['bottom']} refreshing={tracker.isRefetching && !save.isPending} onRefresh={() => tracker.refetch()}>
      {tracker.isPending ? (
        <Loading />
      ) : tracker.isError ? (
        <ErrorState error={tracker.error} onRetry={() => tracker.refetch()} />
      ) : (
        <>
          <FormError error={save.error} />
          {waiting.length > 0 && <Text muted>Saved on this phone. It will be sent when the internet is back.</Text>}
          {METRICS.map((m) => (
            <MetricCard key={m.key} metric={m} value={today[m.key]} onSave={(value) => setToday(m.key, value)} />
          ))}
          <Numbers />
          <View style={styles.list}>
            <Text variant="heading">Last 7 days</Text>
            {[...days].reverse().map((d) => (
              <ListRow key={d.date} title={d.date === now ? 'Today' : formatDate(d.date)} subtitle={METRICS.map((m) => `${m.label} ${shown(m, d[m.key])}${m.key === 'steps' ? '' : ` ${m.unit}`}`).join(', ')} />
            ))}
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  flex: { flex: 1 },
  track: { height: 8, borderRadius: radius.pill, overflow: 'hidden' },
  bar: { height: 8, borderRadius: radius.pill },
  list: { gap: space.sm },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
});
