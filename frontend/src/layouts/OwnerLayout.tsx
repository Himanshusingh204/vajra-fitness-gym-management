import { useQuery } from '@tanstack/react-query';
import {
  Banknote, BarChart3, Bell, BellRing, Building2, CalendarCheck, CalendarDays, ClipboardCheck, ClipboardList,
  CreditCard, Diamond, Dumbbell, Gift, HandCoins, IdCard, LifeBuoy, Medal, Megaphone, Package, PieChart, Scale, Settings,
  Sparkles, Star, Store, UserCircle, UserCog, Users, Wallet, Wrench,
} from 'lucide-react';
import DashboardShell, { type ShellGroup } from '../components/shell/DashboardShell';
import PlanLock from '../components/PlanLock';
import ShellBanner from '../components/shell/ShellBanner';
import { getMyGymSubscription } from '../api/saas.api';
import { useAuthStore } from '../store/useAuthStore';
import api from '../services/api';
import { PAGE_FEATURE } from '../utils/planFeatures';

export default function OwnerLayout() {
  const email = useAuthStore((s) => s.user?.email);
  // Same keys as the console pages, so these share one request with them.
  const { data: branch, isLoading } = useQuery({
    queryKey: ['my-branch'],
    queryFn: () => api.get('/gym/my-branch').then((r) => r.data),
    refetchInterval: 60000,
  });
  const { data: stats } = useQuery<{ pendingMembers: number }>({
    queryKey: ['gym-stats', branch?.id],
    queryFn: () => api.get(`/gym/${branch?.id}/stats`).then((r) => r.data),
    enabled: !!branch?.id,
    refetchInterval: 30000,
  });
  const { data: subscription, isError: planError } = useQuery({ queryKey: ['my-gym-subscription'], queryFn: getMyGymSubscription });

  // Without any plan the console is view only and nothing is locked, same as the server.
  const lockOf = (id: string) => {
    const feature = PAGE_FEATURE[id];
    if (!feature || planError) return undefined;
    if (!subscription) return 'checking';
    return subscription.hasSubscription && !subscription.features.includes(feature) ? 'yes' : undefined;
  };

  const banner =
    branch?.status === 'DRAFT' ? (
      <ShellBanner to="/partner/apply/owner" action="Finish application">Your gym is not listed yet. Finish the application so our team can review it. You can set up everything else meanwhile.</ShellBanner>
    ) : branch?.status === 'CHANGES_REQUESTED' ? (
      <ShellBanner to="/partner/application" action="See what to fix">Our team found something to fix in your application.</ShellBanner>
    ) : branch?.status === 'PENDING_REVIEW' ? (
      <ShellBanner to="/partner/application" action="See status">Our team is reviewing your gym. Keep setting up your console while you wait.</ShellBanner>
    ) : branch?.status === 'REJECTED' ? (
      <ShellBanner to="/partner/application" action="See why">Your gym application was not approved.</ShellBanner>
    ) : subscription?.isReadonly ? (
      <ShellBanner to="/subscription" action="Choose a plan">Your plan has ended. Everything is still here to view, and you can edit your gym profile and answer enquiries. Renew to change the rest.</ShellBanner>
    ) : undefined;

  return (
    <DashboardShell
      banner={banner}
      searchGymId={branch?.id}
      title={isLoading ? 'Loading…' : branch?.name || 'Gym console'}
      subtitle={email}
      tabBar={['/owner', '/owner/members', '/owner/bookings', '/owner/attendance']}
      lockedPage={(label) => <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6"><PlanLock feature={label.toLowerCase()} note="Upgrade to unlock it. Anything you saved here before is kept." /></div>}
      groups={([
        { label: 'Daily', links: [
          { to: '/owner', id: 'overview', label: 'Overview', icon: Building2 },
          { to: '/owner/members', id: 'members', label: 'Members', icon: Users, badge: stats?.pendingMembers },
          { to: '/owner/attendance', id: 'attendance', label: 'Attendance', icon: ClipboardCheck },
          { to: '/owner/fees', id: 'fees', label: 'Fees', icon: CreditCard },
          { to: '/owner/classes', id: 'classes', label: 'Classes & schedule', icon: CalendarDays },
          { to: '/owner/bookings', id: 'bookings', label: 'Bookings', icon: CalendarCheck },
          { to: '/owner/enquiries', id: 'enquiries', label: 'Enquiries', icon: ClipboardList },
          { to: '/owner/reminders', id: 'reminders', label: 'Reminders', icon: BellRing },
          // Opened from the bell in the top bar.
          { to: '/owner/notifications', id: 'notifications', label: 'Notifications', icon: Bell, hidden: true },
        ] },
        { label: 'Your gym', links: [
          ...(branch && branch.status !== 'APPROVED' ? [{ to: '/partner/application', id: 'application', label: 'Gym application', icon: ClipboardCheck }] : []),
          { to: '/owner/profile', id: 'profile', label: 'Gym profile', icon: Store },
          { to: '/owner/plans', id: 'plans', label: 'Plans & pricing', icon: Diamond },
          { to: '/owner/trainers', id: 'trainers', label: 'Trainers', icon: Medal },
          { to: '/owner/staff', id: 'staff', label: 'Staff', icon: UserCog },
        ] },
        { label: 'Reports & money', folded: true, links: [
          { to: '/owner/business', id: 'business', label: 'Profit & loss', icon: Scale },
          { to: '/owner/analytics', id: 'analytics', label: 'Analytics', icon: PieChart },
          { to: '/owner/reports', id: 'reports', label: 'Reports', icon: BarChart3 },
          { to: '/owner/memberships', id: 'memberships', label: 'Memberships', icon: IdCard },
          { to: '/owner/earnings', id: 'earnings', label: 'Earnings', icon: HandCoins },
          { to: '/owner/expenses', id: 'expenses', label: 'Expenses', icon: Wallet },
          { to: '/owner/payroll', id: 'payroll', label: 'Payroll', icon: Banknote },
        ] },
        { label: 'More tools', folded: true, links: [
          { to: '/owner/workouts', id: 'workouts', label: 'Workouts', icon: Dumbbell },
          { to: '/owner/equipment', id: 'equipment', label: 'Equipment', icon: Wrench },
          { to: '/owner/inventory', id: 'inventory', label: 'Inventory & POS', icon: Package },
          { to: '/owner/notices', id: 'notices', label: 'Notices', icon: Megaphone },
          { to: '/owner/reviews', id: 'reviews', label: 'Reviews', icon: Star },
          { to: '/owner/referrals', id: 'referrals', label: 'Referrals', icon: Gift },
        ] },
        { label: 'Settings', folded: true, links: [
          { to: '/owner/settings', id: 'branch', label: 'Gym settings', icon: Settings },
          { to: '/owner/subscription', id: 'subscription', label: 'Kavach subscription', icon: Sparkles },
          { to: '/owner/account', id: 'account', label: 'Account', icon: UserCircle },
          { to: '/owner/support', id: 'support', label: 'Support', icon: LifeBuoy },
        ] },
      ] satisfies ShellGroup[] as ShellGroup[]).map((g) => ({ ...g, links: g.links.map((l) => ({ ...l, locked: lockOf(l.id) })) }))}
    />
  );
}
