import { useQuery } from '@tanstack/react-query';
import { CalendarCheck, CalendarDays, ClipboardList, Dumbbell, Salad, TrendingUp, UserCircle, Users, Wallet } from 'lucide-react';
import DashboardShell from '../components/shell/DashboardShell';
import { useAuthStore } from '../store/useAuthStore';
import { getMe } from '../api/auth.api';

export default function TrainerLayout() {
  const username = useAuthStore((s) => s.user?.username);
  const { data: me } = useQuery({ queryKey: ['me'], queryFn: getMe });
  const gymName = me?.trainerDetails?.gym?.name;

  return (
    <DashboardShell
      title="Trainer Portal"
      subtitle={gymName ? `${username} · ${gymName}` : username}
      tabBar={['/trainer', '/trainer/clients', '/trainer/schedule', '/trainer/earnings']}
      groups={[
        { label: 'Today', links: [
          { to: '/trainer', id: 'overview', label: 'Overview', icon: ClipboardList },
          { to: '/trainer/schedule', id: 'schedule', label: 'Schedule', icon: CalendarDays },
          { to: '/trainer/bookings', id: 'bookings', label: 'Session bookings', icon: CalendarCheck },
        ] },
        { label: 'Clients', links: [
          { to: '/trainer/clients', id: 'clients', label: 'Clients', icon: Users },
          { to: '/trainer/workouts', id: 'workouts', label: 'Workout slips', icon: Dumbbell },
          { to: '/trainer/diets', id: 'diets', label: 'Diet plans', icon: Salad },
          { to: '/trainer/progress', id: 'progress', label: 'Member progress', icon: TrendingUp },
        ] },
        { label: 'Money', links: [
          { to: '/trainer/earnings', id: 'earnings', label: 'Earnings', icon: Wallet },
        ] },
        { label: 'You', links: [
          { to: '/trainer/account', id: 'account', label: 'Account', icon: UserCircle },
        ] },
      ]}
    />
  );
}
