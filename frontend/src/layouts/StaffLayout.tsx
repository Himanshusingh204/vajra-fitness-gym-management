import { useQuery } from '@tanstack/react-query';
import { CalendarDays, UserCircle, UserPlus, Users } from 'lucide-react';
import DashboardShell from '../components/shell/DashboardShell';
import { useAuthStore } from '../store/useAuthStore';
import { getMe } from '../api/auth.api';

export default function StaffLayout() {
  const username = useAuthStore((s) => s.user?.username);
  const { data: me } = useQuery({ queryKey: ['me'], queryFn: getMe });
  const gymName = me?.staffDetails?.gym?.name;

  return (
    <DashboardShell
      title="Staff Portal"
      subtitle={gymName ? `${username} · ${gymName}` : username}
      tabBar={['/staff', '/staff/attendance', '/staff/members', '/staff/account']}
      groups={[
        { label: 'Front desk', links: [
          { to: '/staff', id: 'checkin', label: 'Check-in', icon: UserPlus },
          { to: '/staff/attendance', id: 'attendance', label: "Today's attendance", icon: CalendarDays },
          { to: '/staff/members', id: 'members', label: 'Member lookup', icon: Users },
        ] },
        { label: 'You', links: [
          { to: '/staff/account', id: 'account', label: 'Account', icon: UserCircle },
        ] },
      ]}
    />
  );
}
