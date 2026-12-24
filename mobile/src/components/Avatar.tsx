import { StyleSheet, View } from 'react-native';
import { useTheme } from '../providers/ThemeProvider';
import { initials } from '../lib/format';
import { fonts } from '../theme';
import { Text } from './Text';

export function Avatar({ name, size = 42 }: { name: string; size?: number }) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.accent }]}
    >
      <Text maxFontSizeMultiplier={1} color={colors.onAccent} style={{ fontFamily: fonts.bold, fontSize: size * 0.36, lineHeight: size * 0.48 }}>
        {initials(name)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({ circle: { alignItems: 'center', justifyContent: 'center' } });
