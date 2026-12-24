import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import type { PublicGym } from '../api/types';
import { formatMoney } from '../lib/format';
import { useTheme } from '../providers/ThemeProvider';
import { radius, space } from '../theme';
import { GymPhoto } from './GymPhoto';
import { PressScale } from './Motion';
import { SaveGymButton } from './SaveGymButton';
import { Text } from './Text';

export function Tags({ items, max = items.length }: { items: string[]; max?: number }) {
  const { colors } = useTheme();
  const more = items.length - max;
  return (
    <View style={styles.tags}>
      {[...items.slice(0, max), ...(more > 0 ? [`+${more} more`] : [])].map((t) => (
        <View key={t} style={[styles.tag, { backgroundColor: colors.surfaceMuted }]}>
          <Text variant="small">{t}</Text>
        </View>
      ))}
    </View>
  );
}

export function Rating({ gym }: { gym: PublicGym }) {
  if (!gym.ratingCount) return null;
  return (
    <View style={styles.line} accessible accessibilityLabel={`Rated ${gym.ratingAvg} out of 5 from ${gym.ratingCount} reviews`}>
      <Ionicons name="star" size={15} color="#e0a100" />
      <Text variant="label">{gym.ratingAvg?.toFixed(1)}</Text>
      <Text variant="small" muted>
        ({gym.ratingCount})
      </Text>
    </View>
  );
}

export function GymCard({ gym }: { gym: PublicGym }) {
  const { colors } = useTheme();
  const router = useRouter();
  const cheapest = gym.membershipPlans?.[0];
  const place = [gym.city, gym.state].filter(Boolean).join(', ');
  const price = cheapest ? `From ${formatMoney(cheapest.price)}` : 'No plans listed';

  return (
    <View>
      <PressScale
        onPress={() => router.push({ pathname: '/gyms/[id]', params: { id: gym.id } })}
        accessibilityRole="button"
        accessibilityLabel={`${gym.name}, ${place}, ${price}`}
        style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
      >
        <GymPhoto uri={gym.imageUrl} name={gym.name} height={190} square />
        <View style={[styles.accent, { backgroundColor: gym.brandColor || '#800020' }]} />
        <View style={styles.body}>
          <View style={styles.top}>
            <Text variant="heading" style={styles.name} numberOfLines={2}>
              {gym.name}
            </Text>
            <Rating gym={gym} />
          </View>
          <View style={styles.line}>
            <Ionicons name="location-outline" size={16} color={colors.accent} />
            <Text variant="small" muted style={styles.name} numberOfLines={1}>
              {place}
            </Text>
          </View>
          {gym.facilities?.length ? <Tags items={gym.facilities} max={3} /> : null}
          <View style={styles.top}>
            <Text variant="label" color={cheapest ? colors.accent : colors.textMuted}>
              {price}
            </Text>
            <View style={styles.line}>
              <Text variant="label">View gym</Text>
              <Ionicons name="arrow-forward" size={16} color={colors.text} />
            </View>
          </View>
        </View>
      </PressScale>
      <SaveGymButton gymId={gym.id} name={gym.name} style={styles.save} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.hero, borderWidth: 1, overflow: 'hidden' },
  accent: { height: 4 },
  body: { padding: space.lg, gap: space.md },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  name: { flex: 1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs + 2 },
  tag: { borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: space.xs },
  save: { position: 'absolute', top: space.md, right: space.md },
});
