import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../providers/ThemeProvider';
import { space } from '../theme';

const native = Platform.OS !== 'web';

export const tapFeedback = () => {
  if (native) Haptics.selectionAsync().catch(() => {});
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type PressScaleProps = Omit<PressableProps, 'style' | 'children'> & { style?: StyleProp<ViewStyle>; children: ReactNode };

// A pressable that gives under the finger. With reduced motion on, it fades instead.
export function PressScale({ style, children, onPressIn, onPressOut, onPress, ...rest }: PressScaleProps) {
  const { reduceMotion } = useTheme();
  const pressed = useRef(new Animated.Value(0)).current;
  const to = (toValue: number) =>
    Animated.spring(pressed, { toValue, speed: 40, bounciness: toValue ? 0 : 8, useNativeDriver: native }).start();
  const feel = reduceMotion
    ? { opacity: pressed.interpolate({ inputRange: [0, 1], outputRange: [1, 0.7], extrapolate: 'clamp' }) }
    : { transform: [{ scale: pressed.interpolate({ inputRange: [0, 1], outputRange: [1, 0.96] }) }] };

  return (
    <AnimatedPressable
      {...rest}
      onPressIn={(e) => {
        to(1);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        to(0);
        onPressOut?.(e);
      }}
      onPress={(e) => {
        tapFeedback();
        onPress?.(e);
      }}
      style={[style, feel]}
    >
      {children}
    </AnimatedPressable>
  );
}

// Fades and lifts its content in, like Reveal on the website. `index` staggers a group.
export function Rise({ children, index = 0, style }: { children: ReactNode; index?: number; style?: StyleProp<ViewStyle> }) {
  const { reduceMotion } = useTheme();
  const shown = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  useEffect(() => {
    const run = Animated.timing(shown, {
      toValue: 1,
      duration: 420,
      delay: Math.min(index, 8) * 55,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: native,
    });
    run.start();
    return () => run.stop();
  }, [shown, index]);
  const lift = reduceMotion ? 0 : shown.interpolate({ inputRange: [0, 1], outputRange: [16, 0] });
  return <Animated.View style={[{ gap: space.lg, opacity: reduceMotion ? 1 : shown, transform: [{ translateY: lift }] }, style]}>{children}</Animated.View>;
}

// Counts from the last value to the new one.
export function useCountUp(end: number) {
  const { reduceMotion } = useTheme();
  const [value, setValue] = useState(reduceMotion ? end : 0);
  const from = useRef(value);
  useEffect(() => {
    if (reduceMotion) {
      setValue(end);
      return;
    }
    const start = performance.now();
    const begin = from.current;
    let frame = requestAnimationFrame(function tick(now) {
      const t = Math.min(Math.max(now - start, 0) / 900, 1);
      from.current = begin + (end - begin) * (1 - (1 - t) ** 4);
      setValue(t < 1 ? Math.round(from.current) : end);
      if (t < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [end, reduceMotion]);
  return value;
}
