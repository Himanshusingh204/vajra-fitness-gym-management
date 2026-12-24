import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../providers/ThemeProvider';
import { minTouch, radius, space, type Tone } from '../theme';
import { statusLabel, statusTone } from '../lib/format';
import { Avatar } from './Avatar';
import { PressScale, useCountUp } from './Motion';
import { Text } from './Text';

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }, style]}>{children}</View>
  );
}

export function StatusPill({ status, tone }: { status: string; tone?: Tone }) {
  const { colors } = useTheme();
  const t = tone ?? statusTone(status);
  const fg = t === 'neutral' ? colors.textMuted : t === 'accent' ? colors.accent : colors[t];
  const bg = t === 'neutral' ? colors.surfaceMuted : t === 'accent' ? colors.accentSoft : colors[`${t}Soft`];
  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      <Text variant="small" color={fg} style={styles.pillText}>
        {statusLabel(status)}
      </Text>
    </View>
  );
}

type StatProps = { label: string; value: string | number; tone?: Tone; icon?: keyof typeof Ionicons.glyphMap; format?: (n: number) => string };

export function Stat({ label, value, tone, icon, format = (n) => n.toLocaleString('en-IN') }: StatProps) {
  const { colors } = useTheme();
  const counted = useCountUp(typeof value === 'number' ? value : 0);
  const shown = (n: number) => (typeof value === 'number' ? format(n) : value);
  const color = !tone || tone === 'neutral' ? colors.text : tone === 'accent' ? colors.accent : colors[tone];
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${typeof value === 'number' ? shown(value) : value}`}
      style={[styles.card, styles.stat, { backgroundColor: colors.surface, borderColor: colors.border }]}
    >
      {icon && (
        <View style={[styles.badge, { backgroundColor: colors.accentSoft }]}>
          <Ionicons name={icon} size={18} color={colors.accent} />
        </View>
      )}
      <Text variant="title" color={color}>
        {shown(counted)}
      </Text>
      <Text variant="small" muted>
        {label}
      </Text>
    </View>
  );
}

type RowProps = {
  title: string;
  subtitle?: string;
  subtitleLines?: number;
  right?: ReactNode;
  onPress?: () => void;
  accessibilityHint?: string;
  // A person's initials, or an icon, in front of the text.
  avatar?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  photo?: ReactNode;
};

export function ListRow({ photo, title, subtitle, subtitleLines = 2, right, onPress, accessibilityHint, avatar, icon }: RowProps) {
  const { colors } = useTheme();
  const body = (
    <>
      {photo}
      {avatar ? <Avatar name={avatar} /> : null}
      {icon && (
        <View style={[styles.badge, { backgroundColor: colors.accentSoft }]}>
          <Ionicons name={icon} size={18} color={colors.accent} />
        </View>
      )}
      <View style={styles.rowText}>
        <Text variant="label" numberOfLines={2}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="small" muted numberOfLines={subtitleLines}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
      {onPress && <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />}
    </>
  );
  const rowStyle = [styles.row, { backgroundColor: colors.surface, borderColor: colors.border }];
  if (!onPress) return <View style={rowStyle}>{body}</View>;
  return (
    <PressScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
      accessibilityHint={accessibilityHint}
      style={rowStyle}
    >
      {body}
    </PressScale>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, borderWidth: 1, padding: space.lg, gap: space.sm },
  pill: { borderRadius: radius.pill, paddingHorizontal: space.sm + 2, paddingVertical: 3, alignSelf: 'flex-start' },
  pillText: { fontFamily: 'Outfit_500Medium' },
  stat: { flex: 1, minWidth: 140, gap: space.xs },
  badge: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: minTouch + 12,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderRadius: radius.card,
    borderWidth: 1,
  },
  rowText: { flex: 1, gap: 2 },
});
