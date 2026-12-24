import { useEffect, useRef } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getMeLive } from '../api/auth';
import { getGymAttendance, getGymFees, getGymMembers } from '../api/gym';
import { useWorkGym } from '../hooks/useWorkGym';
import { isOffline, useConnection } from '../lib/connection';
import { formatDate, formatTime, localDateKey } from '../lib/format';
import { flushOutbox, useOutbox } from '../lib/offline';
import { useUser } from '../providers/AuthProvider';
import { useTheme } from '../providers/ThemeProvider';
import { space } from '../theme';
import { Button } from './Button';
import { Text } from './Text';

const RETRY_MS = 15_000;
const changes = (n: number) => `${n} ${n === 1 ? 'change' : 'changes'}`;

/** Says when there is no internet, keeps trying, and sends what was kept once it is back. */
export function OfflineBar() {
  const { offline, lastOnline } = useConnection();
  const items = useOutbox();
  const { role } = useUser();
  const gymId = useWorkGym();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const router = useRouter();
  const refused = items.filter((i) => i.error).length;
  const waiting = items.length - refused;

  const trying = offline || waiting > 0;
  useEffect(() => {
    if (!trying) return;
    const attempt = async () => {
      try {
        if (isOffline()) await getMeLive();
        if (await flushOutbox()) queryClient.invalidateQueries();
      } catch {
        // Still offline; the timer tries again.
      }
    };
    attempt();
    const timer = setInterval(attempt, RETRY_MS);
    if (Platform.OS === 'web') window.addEventListener('online', attempt);
    return () => {
      clearInterval(timer);
      if (Platform.OS === 'web') window.removeEventListener('online', attempt);
    };
  }, [trying, queryClient]);

  const wasOffline = useRef(offline);
  useEffect(() => {
    // Send what was kept first, so the refreshed screens include it.
    if (wasOffline.current && !offline) flushOutbox().finally(() => queryClient.invalidateQueries());
    wasOffline.current = offline;
  }, [offline, queryClient]);

  // The front desk's lists, so check-in works offline even if nobody opened it today.
  useEffect(() => {
    if (offline || !gymId || (role !== 'GYM_ADMIN' && role !== 'STAFF')) return;
    const today = localDateKey();
    queryClient.prefetchQuery({ queryKey: ['gym', gymId, 'members'], queryFn: () => getGymMembers(gymId) });
    queryClient.prefetchQuery({ queryKey: ['gym', gymId, 'attendance', today], queryFn: () => getGymAttendance(gymId, today) });
    if (role === 'GYM_ADMIN') queryClient.prefetchQuery({ queryKey: ['gym', gymId, 'fees'], queryFn: () => getGymFees(gymId) });
  }, [offline, gymId, role, queryClient]);

  if (!offline && !refused) return null;
  const at = lastOnline && (localDateKey(new Date(lastOnline)) === localDateKey() ? formatTime(new Date(lastOnline)) : formatDate(new Date(lastOnline)));
  const text = offline
    ? [`No internet. Showing what was saved${at ? ` (${at})` : ''}.`, waiting ? `${changes(waiting)} will be sent when it's back, so stay signed in.` : ''].filter(Boolean).join(' ')
    : `${changes(refused)} couldn't be saved.`;
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.bar, { paddingTop: insets.top + space.xs, backgroundColor: offline ? colors.warningSoft : colors.dangerSoft }]}
    >
      <Ionicons name={offline ? 'cloud-offline-outline' : 'alert-circle-outline'} size={18} color={offline ? colors.warning : colors.danger} />
      <Text variant="small" color={offline ? colors.warning : colors.danger} style={styles.text}>
        {text}
      </Text>
      {items.length > 0 && <Button compact variant="ghost" label="View" onPress={() => router.push('/outbox')} />}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingBottom: space.xs, minHeight: 44 },
  text: { flex: 1 },
});
