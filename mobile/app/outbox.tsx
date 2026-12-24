import { StyleSheet, View } from 'react-native';
import { Redirect } from 'expo-router';
import { Button } from '@/components/Button';
import { Card, StatusPill } from '@/components/Card';
import { Screen } from '@/components/Screen';
import { EmptyState } from '@/components/States';
import { Text } from '@/components/Text';
import { formatDate, formatTime } from '@/lib/format';
import { outbox, useOutbox } from '@/lib/offline';
import { useAuth } from '@/providers/AuthProvider';
import { useTheme } from '@/providers/ThemeProvider';
import { space } from '@/theme';

export default function Outbox() {
  const { status } = useAuth();
  const { colors } = useTheme();
  const items = useOutbox();
  if (status !== 'signedIn') return <Redirect href="/" />;

  return (
    <Screen edges={['bottom']}>
      {items.length === 0 ? (
        <EmptyState icon="cloud-done-outline" title="Everything is sent" body="Check-ins and expenses you add without internet wait here." />
      ) : (
        items.map((item) => (
          <Card key={item.id}>
            <View style={styles.row}>
              <Text variant="label" style={styles.fill}>{item.label}</Text>
              <StatusPill status={item.error ? 'Not saved' : 'Waiting'} tone={item.error ? 'danger' : 'warning'} />
            </View>
            <Text variant="small" muted>{formatDate(item.at)}, {formatTime(item.at)}</Text>
            {item.error ? <Text color={colors.danger}>{item.error}</Text> : null}
            <View style={styles.row}>
              {item.error ? <Button compact variant="secondary" label="Try again" onPress={() => outbox.retry(item.id)} /> : null}
              <Button compact variant="danger" label="Remove" onPress={() => outbox.remove(item.id)} />
            </View>
          </Card>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  fill: { flex: 1 },
});
