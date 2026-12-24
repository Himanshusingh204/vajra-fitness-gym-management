import type { ImageSourcePropType } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import * as Linking from 'expo-linking';
import { PressScale } from '@/components/Motion';
import { PhotoHero, photos } from '@/components/PhotoHero';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { SITE_URL } from '@/api/session';
import { onPhoto } from '@/theme';

// The partner flow (gym details, GST, plan) stays on the website.
const partnerSignupUrl = `${SITE_URL}/register/partner`;

type RoleCardProps = { photo: ImageSourcePropType; title: string; copy: string; hint?: string; onPress: () => void };

function RoleCard({ photo, title, copy, hint, onPress }: RoleCardProps) {
  return (
    <PressScale onPress={onPress} accessibilityRole="button" accessibilityLabel={`${title}. ${copy}`} accessibilityHint={hint}>
      <PhotoHero photo={photo} headline={title} style={{ minHeight: 158 }}>
        <Text color={onPhoto.soft}>{copy}</Text>
      </PhotoHero>
    </PressScale>
  );
}

export default function RegisterChooser() {
  const router = useRouter();
  const go = (href: Href) => () => router.push(href);

  return (
    <Screen title="Create an account" subtitle="Who are you joining as?" edges={['bottom']}>
      <RoleCard photo={photos.member} title="Member" copy="Join a gym, see your plan, workouts, attendance and fees." onPress={go('/register-member')} />
      <RoleCard photo={photos.trainer} title="Trainer" copy="Apply to train at a gym. The gym approves your account." onPress={go('/register-trainer')} />
      <RoleCard
        photo={photos.gym}
        title="Gym owner"
        copy="Add your gym details and start the free trial on the website."
        hint="Opens the website in your browser"
        onPress={() => Linking.openURL(partnerSignupUrl)}
      />
    </Screen>
  );
}
