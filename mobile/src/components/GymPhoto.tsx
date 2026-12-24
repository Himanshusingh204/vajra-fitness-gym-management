import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { SITE_URL } from '../api/session';
import { useTheme } from '../providers/ThemeProvider';
import { radius, space } from '../theme';
import { Text } from './Text';

// Gyms without a photo, or with one that fails to load, show their name set large, as on the website.
export function GymPhoto({ uri, name, height = 150, square }: { uri?: string | null; name: string; height?: number; square?: boolean }) {
  const { colors } = useTheme();
  const [failed, setFailed] = useState(false);
  const source = uri?.startsWith('/') ? `${SITE_URL}${uri}` : uri;
  const shape = { height, borderRadius: square ? 0 : radius.hero };

  if (!source || failed) {
    return (
      <View style={[styles.photo, styles.empty, shape, { backgroundColor: colors.accentSoft }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Text variant="display" numberOfLines={2}>
          {name}
        </Text>
      </View>
    );
  }
  return <Image source={{ uri: source }} onError={() => setFailed(true)} accessibilityIgnoresInvertColors style={[styles.photo, shape]} />;
}

const styles = StyleSheet.create({
  photo: { width: '100%' },
  empty: { justifyContent: 'flex-end', padding: space.lg },
});
