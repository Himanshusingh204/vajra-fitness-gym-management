import { StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { getEnquiries, getGymAttendance, getGymFees, getGymStats } from '@/api/gym';
import { ActionGrid } from '@/components/ActionGrid';
import { BellButton } from '@/components/BellButton';
import { Card, ListRow, Stat, StatusPill } from '@/components/Card';
import { Rise, useCountUp } from '@/components/Motion';
import { PhotoHero, photos } from '@/components/PhotoHero';
import { Screen } from '@/components/Screen';
import { EmptyState, ErrorState, Loading } from '@/components/States';
import { Text } from '@/components/Text';
import { useWorkGym } from '@/hooks/useWorkGym';
import { formatDate, formatMoney, formatTime, isOverdue, localDateKey } from '@/lib/format';
import { useUser } from '@/providers/AuthProvider';
import { onPhoto, space } from '@/theme';

function Collected({ amount }: { amount: number }) {
  const shown = useCountUp(amount);
  return (
    <PhotoHero photo={photos.gym} brand eyebrow="Collected this month" style={styles.hero}>
      <Text variant="title" color={onPhoto.text} style={styles.amount} accessibilityLabel={formatMoney(amount)}>
        {formatMoney(shown)}
      </Text>
    </PhotoHero>
  );
}

export default function PartnerToday() {
  const gymId = useWorkGym();
  const user = useUser();
  const today = localDateKey();
  const on = !!gymId;
  const stats = useQuery({ queryKey: ['gym', gymId, 'stats'], queryFn: () => getGymStats(gymId!), enabled: on });
  const attendance = useQuery({ queryKey: ['gym', gymId, 'attendance', today], queryFn: () => getGymAttendance(gymId!, today), enabled: on });
  const enquiries = useQuery({ queryKey: ['gym', gymId, 'enquiries'], queryFn: () => getEnquiries(gymId!), enabled: on });
  const fees = useQuery({ queryKey: ['gym', gymId, 'fees'], queryFn: () => getGymFees(gymId!), enabled: on });

  const all = [stats, attendance, enquiries, fees];
  const refresh = () => all.forEach((q) => q.refetch());
  const gymName = user.ownedGyms[0]?.name;

  if (!gymId) {
    return (
      <Screen title="Today">
        <EmptyState title="No gym yet" body="Finish setting up your gym on the website." />
      </Screen>
    );
  }

  const newEnquiries = (enquiries.data ?? []).filter((e) => e.status === 'NEW').slice(0, 5);
  const overdue = (fees.data ?? []).filter((f) => isOverdue(f)).slice(0, 5);
  const checkIns = (attendance.data?.records ?? []).slice(0, 8);

  return (
    <Screen title="Today" subtitle={gymName} action={<BellButton />} refreshing={all.some((q) => q.isRefetching)} onRefresh={refresh}>
      {stats.isPending ? (
        <Loading />
      ) : stats.isError ? (
        <ErrorState error={stats.error} onRetry={refresh} />
      ) : (
        <Rise>
          <Collected amount={Number(stats.data.revenueThisMonth)} />
          <View style={styles.stats}>
            <Stat label="Check-ins today" value={stats.data.attendanceToday} icon="enter-outline" tone="accent" />
            <Stat label="Active members" value={stats.data.activeMembers} icon="people-outline" />
            <Stat label="Pending approvals" value={stats.data.pendingMembers} icon="hourglass-outline" tone={stats.data.pendingMembers ? 'warning' : undefined} />
            <Stat label="Unpaid fees" value={stats.data.pendingFees} icon="cash-outline" tone={stats.data.pendingFees ? 'danger' : undefined} />
          </View>
        </Rise>
      )}

      <ActionGrid
        actions={[
          { label: 'Reminders', icon: 'megaphone-outline', href: '/manage/reminders' },
          { label: 'Bookings', icon: 'calendar-outline', href: '/manage/bookings' },
          { label: 'Plans', icon: 'pricetags-outline', href: '/manage/plans' },
          { label: 'Team', icon: 'people-outline', href: '/manage/team' },
          { label: 'Expenses', icon: 'wallet-outline', href: '/manage/expenses' },
          { label: 'Reports', icon: 'document-text-outline', href: '/manage/reports' },
        ]}
      />

      <Section title="Recent check-ins" query={attendance} empty="No one has checked in yet today.">
        {checkIns.map((r) => (
          <ListRow key={r.id} avatar={r.member?.user.username ?? r.staff?.user.username ?? 'Member'} title={r.member?.user.username ?? r.staff?.user.username ?? 'Member'} subtitle={formatTime(r.checkIn)} />
        ))}
      </Section>

      <Section title="New enquiries" query={enquiries} empty="No new enquiries.">
        {newEnquiries.map((e) => (
          <ListRow key={e.id} avatar={e.name} title={e.name} subtitle={`${e.phone}, ${formatDate(e.date)}`} />
        ))}
      </Section>

      <Section title="Overdue fees" query={fees} empty="Nothing overdue.">
        {overdue.map((f) => (
          <ListRow
            key={f.id}
            avatar={f.member?.user.username ?? 'Member'}
            title={f.member?.user.username ?? 'Member'}
            subtitle={`${formatMoney(f.amount)}, due ${formatDate(f.dueDate)}`}
            right={<StatusPill status="OVERDUE" />}
          />
        ))}
      </Section>
    </Screen>
  );
}

type SectionProps = {
  title: string;
  empty: string;
  query: { isPending: boolean; isError: boolean; error: unknown; refetch: () => unknown };
  children: React.ReactNode[];
};

function Section({ title, empty, query, children }: SectionProps) {
  return (
    <View style={styles.section}>
      <Text variant="heading">{title}</Text>
      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : children.length ? (
        children
      ) : (
        <Card>
          <Text muted>{empty}</Text>
        </Card>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  section: { gap: space.sm },
  hero: { minHeight: 150 },
  amount: { fontSize: 42, lineHeight: 50 },
});
