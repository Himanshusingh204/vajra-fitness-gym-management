import { useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useTheme } from '../providers/ThemeProvider';
import { minTouch, radius, space } from '../theme';
import { tapFeedback } from './Motion';
import { Text } from './Text';

type Props<T extends string> = {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
};

export function Segmented<T extends string>({ label, value, options, onChange }: Props<T>) {
  const { colors, reduceMotion } = useTheme();
  const [width, setWidth] = useState(0);
  const slot = (width - 6 + 3) / options.length;
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  const x = useRef(new Animated.Value(0)).current;
  const placed = useRef(false);
  useEffect(() => {
    if (!width) return;
    // The first placement and reduced motion jump; after that the thumb slides.
    if (!placed.current || reduceMotion) x.setValue(index * slot);
    else Animated.spring(x, { toValue: index * slot, speed: 22, bounciness: 5, useNativeDriver: Platform.OS !== 'web' }).start();
    placed.current = true;
  }, [index, slot, width, reduceMotion, x]);
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[styles.wrap, { backgroundColor: colors.surfaceMuted }]}
    >
      {width > 0 && (
        <Animated.View
          style={[styles.thumb, { width: slot - 3, backgroundColor: colors.surface, borderColor: colors.border, transform: [{ translateX: x }] }]}
        />
      )}
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => {
              tapFeedback();
              onChange(opt.value);
            }}
            accessibilityRole="radio"
            accessibilityLabel={opt.label}
            accessibilityState={{ selected, checked: selected }}
            style={styles.option}
          >
            <Text variant="label" color={selected ? colors.accent : colors.textMuted} numberOfLines={1}>
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', borderRadius: radius.control, padding: 3, gap: 3 },
  thumb: { position: 'absolute', top: 3, bottom: 3, left: 3, borderRadius: radius.control - 3, borderWidth: 1 },
  option: {
    flex: 1,
    minHeight: minTouch,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.control - 3,
    paddingHorizontal: space.sm,
  },
});
