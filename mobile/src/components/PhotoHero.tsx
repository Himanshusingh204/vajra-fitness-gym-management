import type { ReactNode } from 'react';
import { Image, StyleSheet, View, type ImageSourcePropType, type StyleProp, type ViewStyle } from 'react-native';
import { onPhoto, radius, space } from '../theme';
import { Text } from './Text';

export const photos = {
  member: require('../../assets/photos/member.webp') as ImageSourcePropType,
  trainer: require('../../assets/photos/trainer.webp') as ImageSourcePropType,
  gym: require('../../assets/photos/gym.webp') as ImageSourcePropType,
};

type Props = {
  photo: ImageSourcePropType;
  eyebrow?: string;
  headline?: string;
  // Burgundy instead of black over the photo.
  brand?: boolean;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

// The photo panel from the website: picture, dark layer, small tag and a big headline.
export function PhotoHero({ photo, eyebrow, headline, brand, children, style }: Props) {
  return (
    <View style={[styles.panel, style]}>
      <Image source={photo} style={[StyleSheet.absoluteFill, styles.photo]} resizeMode="cover" accessible={false} accessibilityIgnoresInvertColors />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: brand ? onPhoto.brand : onPhoto.shade }]} />
      <View style={[StyleSheet.absoluteFill, { backgroundImage: 'linear-gradient(to top, rgba(0,0,0,0.6), rgba(0,0,0,0))' }]} />
      {eyebrow ? (
        <View style={styles.eyebrow}>
          <View style={styles.rule} />
          <Text variant="small" color={onPhoto.soft} style={styles.eyebrowText}>
            {eyebrow}
          </Text>
        </View>
      ) : null}
      {headline ? (
        <Text variant="display" color={onPhoto.text}>
          {headline}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { borderRadius: radius.hero, overflow: 'hidden', padding: space.xl - 4, gap: space.sm, justifyContent: 'flex-end', backgroundColor: '#141618' },
  photo: { width: '100%', height: '100%' },
  eyebrow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  rule: { width: 28, height: 2, backgroundColor: '#f87171' },
  eyebrowText: { fontFamily: 'Outfit_600SemiBold', fontSize: 12, letterSpacing: 2, textTransform: 'uppercase' },
});
