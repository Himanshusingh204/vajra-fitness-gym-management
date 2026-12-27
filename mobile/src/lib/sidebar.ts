import type { Ionicons } from '@expo/vector-icons';
import type { Href } from 'expo-router';
import type { Role } from '../api/types';

export type SideLink = { label: string; icon: keyof typeof Ionicons.glyphMap; href: Href & string };

const WORK: Partial<Record<Role, SideLink[]>> = {
  MEMBER: [
    { label: 'Home', icon: 'home-outline', href: '/member' },
    { label: 'Workouts', icon: 'barbell-outline', href: '/member/workouts' },
    { label: 'Attendance', icon: 'calendar-outline', href: '/member/attendance' },
    { label: 'Group classes', icon: 'people-outline', href: '/classes' },
    { label: 'Personal training', icon: 'body-outline', href: '/book-trainer' },
    { label: 'Daily tracker', icon: 'footsteps-outline', href: '/tracker' },
    { label: 'My progress', icon: 'trending-up-outline', href: '/progress' },
    { label: 'Nutrition', icon: 'nutrition-outline', href: '/nutrition' },
    { label: 'Payments', icon: 'card-outline', href: '/member/payments' },
    { label: 'Find gyms', icon: 'search-outline', href: '/member/gyms' },
  ],
  GYM_ADMIN: [
    { label: 'Today', icon: 'today-outline', href: '/partner' },
    { label: 'Check-in', icon: 'checkmark-circle-outline', href: '/partner/check-in' },
    { label: 'Members', icon: 'people-outline', href: '/partner/members' },
    { label: 'Fees', icon: 'cash-outline', href: '/partner/fees' },
    { label: 'Enquiries', icon: 'chatbubbles-outline', href: '/manage/enquiries' },
    { label: 'Bookings', icon: 'calendar-outline', href: '/manage/bookings' },
    { label: 'Reminders', icon: 'megaphone-outline', href: '/manage/reminders' },
    { label: 'Profit & loss', icon: 'trending-up-outline', href: '/manage/business' },
    { label: 'Expenses', icon: 'wallet-outline', href: '/manage/expenses' },
    { label: 'Shop', icon: 'cart-outline', href: '/manage/shop' },
    { label: 'Supplier orders', icon: 'cube-outline', href: '/manage/purchases' },
    { label: 'Reports', icon: 'document-text-outline', href: '/manage/reports' },
    { label: 'Plans', icon: 'pricetags-outline', href: '/manage/plans' },
    { label: 'Team', icon: 'id-card-outline', href: '/manage/team' },
  ],
  TRAINER: [
    { label: 'Clients', icon: 'people-outline', href: '/trainer' },
    { label: 'Bookings', icon: 'calendar-outline', href: '/trainer/bookings' },
    { label: 'Workouts', icon: 'barbell-outline', href: '/trainer/workouts' },
  ],
  STAFF: [
    { label: 'Check-in', icon: 'checkmark-circle-outline', href: '/staff' },
    { label: 'Members', icon: 'people-outline', href: '/staff/members' },
  ],
};

const HOME: Partial<Record<Role, string>> = { MEMBER: '/member', GYM_ADMIN: '/partner', TRAINER: '/trainer', STAFF: '/staff' };

export const sideLinks = (role: Role, onDesktop: boolean): SideLink[] => {
  const work = WORK[role];
  if (!work) return [];
  return [
    ...work,
    ...(onDesktop ? [{ label: 'My tasks', icon: 'checkbox-outline', href: '/tasks' } as SideLink] : []),
    { label: 'Notifications', icon: 'notifications-outline', href: '/notifications' },
    { label: 'Profile', icon: 'person-circle-outline', href: `${HOME[role]}/profile` as SideLink['href'] },
  ];
};

// Where the tray's "Quick check-in" and its shortcut go.
export const quickPath = (role: Role): string => (role === 'GYM_ADMIN' ? '/partner/check-in' : (HOME[role] ?? '/'));
