import { StyleSheet, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useWide } from '../hooks/useWide';
import { useTheme } from '../providers/ThemeProvider';
import { radius, space } from '../theme';
import { PressScale } from './Motion';
import { Text } from './Text';

export type Action = { label: string; icon: keyof typeof Ionicons.glyphMap; href: Href };

export function ActionGrid({ actions }: { actions: Action[] }) {
  const { colors } = useTheme();
  const router = useRouter();
  // The sidebar already lists these.
  if (useWide()) return null;
  return (
    <View style={styles.grid}>
      {actions.map((a) => (
        <PressScale
          key={a.label}
          onPress={() => router.push(a.href)}
          accessibilityRole="button"
          accessibilityLabel={a.label}
          style={[
            styles.tile,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={[styles.icon, { backgroundColor: colors.accentSoft }]}>
            <Ionicons name={a.icon} size={22} color={colors.accent} />
          </View>
          <Text variant="small" style={styles.label} numberOfLines={2}>
            {a.label}
          </Text>
        </PressScale>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: {
    flexGrow: 1,
    flexBasis: '30%',
    minHeight: 96,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    padding: space.sm,
    borderRadius: radius.card,
    borderWidth: 1,
  },
  icon: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  label: { textAlign: 'center' },
});
