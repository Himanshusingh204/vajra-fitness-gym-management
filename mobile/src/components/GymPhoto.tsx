import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SITE_URL } from '../api/session';
import { useTheme } from '../providers/ThemeProvider';
import { radius } from '../theme';

// Gyms without a photo, or with one that fails to load, get a plain placeholder.
export function GymPhoto({ uri, height = 150 }: { uri?: string | null; height?: number }) {
  const { colors } = useTheme();
  const [failed, setFailed] = useState(false);
  const source = uri?.startsWith('/') ? `${SITE_URL}${uri}` : uri;

  if (!source || failed) {
    return (
      <View style={[styles.photo, styles.empty, { height, backgroundColor: colors.surfaceMuted }]}>
        <Ionicons name="barbell-outline" size={36} color={colors.textMuted} />
      </View>
    );
  }
  return <Image source={{ uri: source }} onError={() => setFailed(true)} accessibilityIgnoresInvertColors style={[styles.photo, { height }]} />;
}

const styles = StyleSheet.create({
  photo: { width: '100%', borderRadius: radius.control },
  empty: { alignItems: 'center', justifyContent: 'center' },
});
