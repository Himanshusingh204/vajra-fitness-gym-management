import { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, Platform, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { friendlyMessage } from '../api/errors';
import { useTheme } from '../providers/ThemeProvider';
import { maxContentWidth, radius, space } from '../theme';
import { Button } from './Button';
import { Text } from './Text';

export function Loading({ label = 'Loading' }: { label?: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.center} accessible accessibilityRole="progressbar" accessibilityLabel={label}>
      <ActivityIndicator color={colors.accent} size="large" />
    </View>
  );
}

// Grey rows in the shape of the list that is on its way.
export function SkeletonRows() {
  const { colors, reduceMotion } = useTheme();
  const pulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (reduceMotion) return;
    const step = (toValue: number) => Animated.timing(pulse, { toValue, duration: 650, useNativeDriver: Platform.OS !== 'web' });
    const loop = Animated.loop(Animated.sequence([step(0.45), step(1)]));
    loop.start();
    return () => loop.stop();
  }, [pulse, reduceMotion]);
  return (
    <Animated.View style={[styles.skeleton, { opacity: pulse }]} accessible accessibilityRole="progressbar" accessibilityLabel="Loading">
      {[0, 1, 2, 3, 4].map((i) => (
        <View key={i} style={[styles.bone, { backgroundColor: colors.surfaceMuted }]} />
      ))}
    </Animated.View>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.center}>
      <Ionicons name="cloud-offline-outline" size={32} color={colors.textMuted} />
      <Text style={styles.text} accessibilityRole="alert">
        {friendlyMessage(error)}
      </Text>
      {onRetry && <Button label="Try again" variant="secondary" onPress={onRetry} compact />}
    </View>
  );
}

type EmptyProps = {
  title: string;
  body?: string;
  icon?: keyof typeof Ionicons.glyphMap;
};

export function EmptyState({ title, body, icon = 'file-tray-outline' }: EmptyProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.center}>
      <View style={[styles.badge, { backgroundColor: colors.accentSoft }]}>
        <Ionicons name={icon} size={30} color={colors.accent} />
      </View>
      <Text variant="label" style={styles.text}>
        {title}
      </Text>
      {body ? (
        <Text muted style={styles.text}>
          {body}
        </Text>
      ) : null}
    </View>
  );
}

// Inline message for form and mutation errors.
export function FormError({ error }: { error: unknown }) {
  const { colors } = useTheme();
  if (!error) return null;
  return (
    <View style={[styles.banner, { backgroundColor: colors.dangerSoft }]} accessibilityRole="alert" accessibilityLiveRegion="assertive">
      <Text color={colors.danger}>{typeof error === 'string' ? error : friendlyMessage(error)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center', gap: space.md, paddingVertical: space.xxl, paddingHorizontal: space.lg },
  badge: { width: 68, height: 68, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  skeleton: { gap: space.sm, width: '100%', maxWidth: maxContentWidth, alignSelf: 'center' },
  bone: { height: 72, borderRadius: radius.card },
  text: { textAlign: 'center' },
  banner: { borderRadius: 10, padding: space.md },
});
