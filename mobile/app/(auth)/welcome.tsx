import { Image, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Button } from '@/components/Button';
import { Rise } from '@/components/Motion';
import { PhotoHero, photos } from '@/components/PhotoHero';
import { Text } from '@/components/Text';
import { maxContentWidth, onPhoto, space } from '@/theme';

export default function Welcome() {
  const router = useRouter();

  return (
    <PhotoHero photo={photos.member} style={styles.page}>
      <StatusBar style="light" />
      <SafeAreaView edges={['top', 'bottom']} style={styles.content}>
        <Rise style={styles.brand}>
          <Image source={require('../../assets/splash-icon.png')} style={styles.logo} accessible={false} accessibilityIgnoresInvertColors />
          <Text variant="heading" color={onPhoto.text}>
            Kavach Fitness
          </Text>
        </Rise>
        <View style={styles.fill} />
        <Rise index={2} style={styles.copy}>
          <Text variant="display" color={onPhoto.text} style={styles.headline}>
            Stronger people. Happier lives.
          </Text>
          <Text color={onPhoto.soft}>Your membership, check-ins and workouts in one place. Use the same account as on the website.</Text>
        </Rise>
        <Rise index={4} style={styles.copy}>
          <Button label="Sign in" icon="log-in-outline" onPress={() => router.push('/login')} />
          <Button label="Create an account" variant="secondary" onPress={() => router.push('/register')} />
        </Rise>
      </SafeAreaView>
    </PhotoHero>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, borderRadius: 0 },
  content: { flex: 1, width: '100%', maxWidth: maxContentWidth, alignSelf: 'center', gap: space.xl },
  fill: { flex: 1 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  logo: { width: 48, height: 48 },
  headline: { fontSize: 60, lineHeight: 57 },
  copy: { gap: space.md },
});
