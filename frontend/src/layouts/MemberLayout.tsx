import { useEffect } from 'react';
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import {
  Activity, Bell, Building2, CalendarDays, CreditCard, Dumbbell, Footprints, MapPin, Salad, TrendingUp,
  UserCircle, Users, ChartNoAxesCombined, ClipboardCheck } from 'lucide-react';
import DashboardShell from '../components/shell/DashboardShell';
import { getMyGyms } from '../api/member.api';
import { useAuthStore } from '../store/useAuthStore';
import { useGymStore } from '../store/useGymStore';

// Every member query is about one gym, so drop what we have rather than show the old gym's data.
const pickGym = (queryClient: QueryClient, gymId: string | null) => {
  useGymStore.getState().setGymId(gymId);
  queryClient.resetQueries({ predicate: (q) => q.queryKey[0] !== 'myGyms' });
};

function GymSwitcher() {
  const queryClient = useQueryClient();
  const gymId = useGymStore((s) => s.gymId);
  const { data: gyms = [] } = useQuery({ queryKey: ['myGyms'], queryFn: getMyGyms, staleTime: 60_000 });

  // A gym saved in this browser that the account no longer belongs to (or another account's pick).
  const stale = !!gymId && gyms.length > 0 && !gyms.some((g) => g.gymId === gymId);
  useEffect(() => {
    if (stale) pickGym(queryClient, null);
  }, [stale, queryClient]);

  if (gyms.length < 2) return null;

  return (
    <select
      aria-label="Gym"
      value={stale ? gyms[0].gymId : gymId ?? gyms[0].gymId}
      onChange={(e) => pickGym(queryClient, e.target.value)}
      className="input-field min-h-11 truncate py-2 font-semibold"
    >
      {gyms.map((g) => (
        <option key={g.gymId} value={g.gymId}>
          {g.gym.name}{g.status === 'ACTIVE' ? '' : ` (${g.status.toLowerCase()})`}
        </option>
      ))}
    </select>
  );
}

export default function MemberLayout() {
  const user = useAuthStore((s) => s.user);
  const { data: gyms } = useQuery({ queryKey: ['myGyms'], queryFn: getMyGyms, staleTime: 60_000 });
  // Gym pages are empty until the member has joined one, so they stay out of the menu.
  const hidden = gyms?.length === 0;

  return (
    <DashboardShell
      title={user?.username ?? 'Member'}
      subtitle={user?.email}
      switcher={<GymSwitcher />}
      tabBar={hidden ? ['/dashboard', '/dashboard/gyms', '/dashboard/progress', '/profile'] : ['/dashboard', '/dashboard/membership', '/bookings', '/profile']}
      groups={[
        { label: 'You', links: [
          { to: '/dashboard', id: 'overview', label: 'Home', icon: Activity },
          { to: '/dashboard/gyms', id: 'gyms', label: 'Find gyms', icon: MapPin },
          // Opened from the bell in the top bar.
          { to: '/notifications', id: 'notifications', label: 'Alerts', icon: Bell, hidden: true },
          { to: '/profile', id: 'settings', label: 'Profile', icon: UserCircle },
        ] },
        { label: 'My gym', links: [
          { to: '/dashboard/membership', id: 'membership', label: 'Membership', icon: Building2, hidden },
          { to: '/dashboard/payments', id: 'fees', label: 'Payments', icon: CreditCard, hidden },
          { to: '/dashboard/attendance', id: 'attendance', label: 'Attendance', icon: ClipboardCheck, hidden },
          { to: '/dashboard/classes', id: 'classes', label: 'Classes', icon: CalendarDays, hidden },
          { to: '/bookings', id: 'pt', label: 'Personal training', icon: Users, hidden },
        ] },
        { label: 'Training', links: [
          { to: '/dashboard/workouts', id: 'workouts', label: 'Workouts', icon: Dumbbell, hidden },
          { to: '/dashboard/tracker', id: 'tracker', label: 'Daily tracker', icon: Footprints },
          { to: '/dashboard/analytics', id: 'analytics', label: 'My analytics', icon: ChartNoAxesCombined },
          { to: '/dashboard/progress', id: 'progress', label: 'Progress', icon: TrendingUp },
          { to: '/dashboard/nutrition', id: 'nutrition', label: 'Nutrition', icon: Salad },
        ] },
      ]}
    />
  );
}
