import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { checkInMyself, checkOutMyself, joinGym, searchGyms } from '@/api/gym';
import { ActionGrid } from '@/components/ActionGrid';
import { BellButton } from '@/components/BellButton';
import { Button } from '@/components/Button';
import { Card, ListRow, StatusPill } from '@/components/Card';
import { GymCard } from '@/components/GymCard';
import { GymPicker } from '@/components/GymPicker';
import { Rise } from '@/components/Motion';
import { PhotoHero, photos } from '@/components/PhotoHero';
import { Screen } from '@/components/Screen';
import { Segmented } from '@/components/Segmented';
import { ErrorState, FormError, Loading } from '@/components/States';
import { Text } from '@/components/Text';
import { WorkoutCard } from '@/components/WorkoutCard';
import { useMemberProfile, useMyAttendance, useMyFees, useMyGyms, useMyMemberships, useMyWorkouts, useSwitchGym } from '@/hooks/useMemberData';
import { daysLeftLabel, daysUntil, formatDate, formatMoney, isOverdue, localDateKey, nextDueFee } from '@/lib/format';
import { useUser } from '@/providers/AuthProvider';
import { useTheme } from '@/providers/ThemeProvider';
import { onPhoto, radius, space } from '@/theme';

function JoinGym() {
  const router = useRouter();
  const nearby = useQuery({ queryKey: ['gym-search', 'home'], queryFn: () => searchGyms({ sort: 'relevance', page: 1 }) });
  const queryClient = useQueryClient();
  const [gymId, setGymId] = useState<string | null>(null);
  const join = useMutation({
    mutationFn: () => joinGym(gymId!),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['member'] }),
  });

  return (
    <>
      <PhotoHero photo={photos.gym} eyebrow="Get started" headline="Find your gym" style={styles.hero}>
        <Text color={onPhoto.soft}>Compare gyms, prices and facilities, then send a request.</Text>
        <Button label="Browse gyms" icon="search-outline" onPress={() => router.push('/member/gyms')} />
      </PhotoHero>
      <Card>
        <Text variant="heading">Join a gym</Text>
        <Text muted>Pick your gym and send a membership request. The gym approves it and sets up your plan.</Text>
        <FormError error={join.error} />
        <GymPicker value={gymId} onChange={setGymId} />
        <Button label="Send request" onPress={() => join.mutate()} disabled={!gymId} loading={join.isPending} />
      </Card>
      {nearby.data?.items.length ? <Text variant="heading">Popular gyms</Text> : null}
      {nearby.data?.items.slice(0, 3).map((g) => <GymCard key={g.id} gym={g} />)}
    </>
  );
}

// shortcut: a segmented control gets cramped past three gyms; move to a picker sheet if members often have more.
function GymSwitch({ current }: { current: string }) {
  const gyms = useMyGyms();
  const switchGym = useSwitchGym();
  if (!gyms.data || gyms.data.length < 2) return null;

  return (
    <Segmented
      label="Gym"
      value={current}
      options={gyms.data.map((g) => ({ value: g.gymId, label: g.gym.name }))}
      onChange={switchGym}
    />
  );
}

// How much of the membership is used up, from 0 to 1.
const usedShare = (m: { startDate: string; endDate: string }) => {
  const start = new Date(m.startDate).getTime();
  const length = new Date(m.endDate).getTime() - start;
  return length > 0 ? Math.min(Math.max((Date.now() - start) / length, 0), 1) : 1;
};

function CheckIn() {
  const queryClient = useQueryClient();
  const attendance = useMyAttendance(true);
  const checkIn = useMutation({
    mutationFn: checkInMyself,
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['member', 'attendance'] }),
  });
  const checkOut = useMutation({
    mutationFn: checkOutMyself,
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['member', 'attendance'] }),
  });
  const visit = attendance.data?.records[0];
  const here = !!visit && localDateKey(new Date(visit.checkIn)) === localDateKey();
  const inside = here && !visit.checkOut;
  return (
    <>
      <FormError error={checkOut.error ?? (here ? null : checkIn.error)} />
      <Button
        label={inside ? 'Check out' : here ? 'Visit done for today' : 'Check in'}
        icon={inside ? 'exit-outline' : here ? 'checkmark-circle' : 'enter-outline'}
        variant="secondary"
        onPress={() => (inside ? checkOut.mutate() : checkIn.mutate())}
        loading={checkIn.isPending || checkOut.isPending}
        disabled={(here && !inside) || attendance.isPending}
      />
    </>
  );
}

export default function MemberHome() {
  const user = useUser();
  const router = useRouter();
  const { colors } = useTheme();
  const profile = useMemberProfile();
  const memberId = profile.data?.id;
  const memberships = useMyMemberships(!!memberId);
  const fees = useMyFees(memberId);
  const workouts = useMyWorkouts(memberId);

  const refreshing = profile.isRefetching || memberships.isRefetching || fees.isRefetching || workouts.isRefetching;
  const refresh = () => {
    profile.refetch();
    if (memberId) {
      memberships.refetch();
      fees.refetch();
      workouts.refetch();
    }
  };

  const firstName = user.username.split(' ')[0];
  let content;

  if (profile.isPending) content = <Loading />;
  else if (profile.isError) content = <ErrorState error={profile.error} onRetry={refresh} />;
  else if (!profile.data) content = <Rise><JoinGym /></Rise>;
  else {
    const current = memberships.data?.[0];
    const days = current ? daysUntil(current.endDate) : null;
    const fee = nextDueFee(fees.data);
    const todays = workouts.data?.find((s) => !s.validUntil || daysUntil(s.validUntil) >= 0);

    content = (
      <Rise>
        <GymSwitch current={profile.data.gymId} />
        {profile.data.status === 'PENDING' && (
          <Card style={{ backgroundColor: colors.warningSoft, borderColor: colors.warningSoft }}>
            <Text color={colors.warning}>Waiting for {profile.data.gym.name} to approve your membership.</Text>
          </Card>
        )}

        <PhotoHero photo={photos.member} brand style={styles.hero}>
          <View style={styles.between}>
            <Text variant="label" color={onPhoto.soft}>
              {current?.plan?.name ?? profile.data.membershipPlan?.name ?? 'Membership'}
            </Text>
            {current && <StatusPill status={current.lifecycleStatus ?? current.status} />}
          </View>
          {memberships.isPending ? (
            <Loading />
          ) : current ? (
            <>
              <Text variant="display" color={onPhoto.text} style={styles.days}>
                {daysLeftLabel(days ?? 0)}
              </Text>
              <View style={styles.track}>
                <View style={[styles.bar, { width: `${Math.round(usedShare(current) * 100)}%` }]} />
              </View>
              <Text variant="small" color={onPhoto.soft}>
                {formatDate(current.startDate)} to {formatDate(current.endDate)}
              </Text>
              {profile.data.status === 'ACTIVE' && (days ?? -1) >= 0 && <CheckIn />}
            </>
          ) : (
            <Text color={onPhoto.soft}>No membership yet. Your gym sets this up once you are approved.</Text>
          )}
        </PhotoHero>

        <Card>
          <Text variant="label" muted>
            Next fee
          </Text>
          {fees.isPending ? (
            <Loading />
          ) : fee ? (
            <>
              <Text variant="title">{formatMoney(fee.amount)}</Text>
              <View style={styles.between}>
                <Text muted>Due {formatDate(fee.dueDate)}</Text>
                <StatusPill status={isOverdue(fee) ? 'OVERDUE' : fee.status} />
              </View>
            </>
          ) : (
            <Text muted>Nothing due. You are all paid up.</Text>
          )}
        </Card>

        <ActionGrid
          actions={[
            { label: 'Personal training', icon: 'people-outline', href: '/book-trainer' },
            { label: 'Group classes', icon: 'calendar-outline', href: '/classes' },
            { label: 'Daily tracker', icon: 'footsteps-outline', href: '/tracker' },
            { label: 'My progress', icon: 'trending-up-outline', href: '/progress' },
            { label: 'Nutrition', icon: 'nutrition-outline', href: '/nutrition' },
            { label: 'Payments', icon: 'card-outline', href: '/member/payments' },
            { label: 'Find gyms', icon: 'search-outline', href: '/member/gyms' },
          ]}
        />

        <View style={styles.section}>
          <ListRow icon="business-outline" title="My gyms" subtitle="Memberships and receipts for every gym" onPress={() => router.push('/my-gyms')} />
        </View>

        <View style={styles.section}>
          <Text variant="heading">Today's workout</Text>
          {workouts.isPending ? (
            <Loading />
          ) : todays ? (
            <WorkoutCard slip={todays} />
          ) : (
            <Card>
              <Text muted>No active workout plan. Ask your trainer for one.</Text>
            </Card>
          )}
        </View>
      </Rise>
    );
  }

  return (
    <Screen
      title={`Hi, ${firstName}`}
      subtitle={profile.data?.gym.name}
      action={<BellButton />}
      refreshing={refreshing}
      onRefresh={refresh}
    >
      {content}
    </Screen>
  );
}

const styles = StyleSheet.create({
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm, flexWrap: 'wrap' },
  section: { gap: space.sm },
  hero: { minHeight: 190 },
  days: { fontSize: 52, lineHeight: 52 },
  track: { height: 6, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.28)', overflow: 'hidden' },
  bar: { height: 6, borderRadius: radius.pill, backgroundColor: '#ffffff' },
});
