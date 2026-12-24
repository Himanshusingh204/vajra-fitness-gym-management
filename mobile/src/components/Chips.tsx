import { ScrollView, StyleSheet, View } from 'react-native';
import { useTheme } from '../providers/ThemeProvider';
import { minTouch, radius, space } from '../theme';
import { PressScale } from './Motion';
import { Text } from './Text';

type Props = {
  label: string;
  options: readonly string[];
  value?: string;
  onChange: (value?: string) => void;
  // How an option reads on its chip, when it isn't the value itself.
  text?: (option: string) => string;
  // Adds a first chip that clears the choice.
  all?: string;
  // One option is always chosen.
  required?: boolean;
};

export function Chips({ label, options, value, onChange, text = (o) => o, all, required }: Props) {
  const { colors } = useTheme();
  if (!options.length) return null;
  const chip = (key: string, shown: string, selected: boolean, onPress: () => void) => (
    <PressScale
      key={key}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={shown}
      accessibilityState={{ selected }}
      style={[styles.chip, { backgroundColor: selected ? colors.accent : colors.surface, borderColor: selected ? colors.accent : colors.border }]}
    >
      <Text variant="label" color={selected ? colors.onAccent : colors.text}>
        {shown}
      </Text>
    </PressScale>
  );
  return (
    <View style={styles.group}>
      <Text variant="label">{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
        {all ? chip('all', all, value === undefined, () => onChange(undefined)) : null}
        {options.map((o) => chip(o, text(o), o === value, () => onChange(o === value && !required ? undefined : o)))}
      </ScrollView>
    </View>
  );
}

/** Chips for the statuses a list really has, each with its count. */
export const countBy = <T,>(items: readonly T[] | undefined, of: (item: T) => string) => {
  const counts = new Map<string, number>();
  for (const item of items ?? []) counts.set(of(item), (counts.get(of(item)) ?? 0) + 1);
  return counts;
};

const styles = StyleSheet.create({
  group: { gap: space.xs },
  chips: { gap: space.sm },
  chip: { minHeight: minTouch, justifyContent: 'center', paddingHorizontal: space.lg, borderRadius: radius.pill, borderWidth: 1 },
});
