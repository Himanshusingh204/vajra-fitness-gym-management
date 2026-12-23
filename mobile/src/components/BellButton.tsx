import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { getNotifications } from '../api/more';
import { useTheme } from '../providers/ThemeProvider';
import { minTouch } from '../theme';

export function BellButton() {
  const { colors } = useTheme();
  const router = useRouter();
  const { data } = useQuery({ queryKey: ['notifications'], queryFn: getNotifications, refetchInterval: 60_000 });
  const unread = data?.unreadCount ?? 0;
  return (
    <Pressable
      onPress={() => router.push('/notifications')}
      accessibilityRole="button"
      accessibilityLabel={unread ? `Notifications, ${unread} unread` : 'Notifications'}
      style={styles.button}
    >
      <Ionicons name="notifications-outline" size={24} color={colors.text} />
      {unread > 0 && <View style={[styles.dot, { backgroundColor: colors.accent, borderColor: colors.background }]} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: minTouch, height: minTouch, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', top: 9, right: 9, width: 11, height: 11, borderRadius: 6, borderWidth: 2 },
});
