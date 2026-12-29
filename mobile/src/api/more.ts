import { api } from './session';
import type { Booking, BookingStatus, MembershipPlan, Money } from './types';

export type AppNotification = {
  id: string;
  type: 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR';
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
};
export const getNotifications = () =>
  api.get<{ notifications: AppNotification[]; unreadCount: number }>('/notifications', { limit: 50 });
export const markRead = (id: string) => api.put(`/notifications/${id}/read`);
export const markAllRead = () => api.put('/notifications/read-all');
export const savePushToken = (token: string, platform: 'ios' | 'android') => api.post('/notifications/push-token', { token, platform });
export const removePushToken = (token: string) => api.del('/notifications/push-token', { token });

export const deleteAccount = (password: string) =>
  api.post<{ status: 'DELETED' | 'REQUESTED'; message: string }>('/auth/delete-account', { password });

// Member
export type GymClass = {
  id: string;
  name: string;
  description?: string | null;
  capacity: number;
  duration: number;
  dayOfWeek?: string | null;
  startTime?: string | null;
  location?: string | null;
  imageUrl?: string | null;
  isActive: boolean;
  trainer?: { user: { username: string } } | null;
};
export const getClasses = (gymId: string) => api.get<GymClass[]>(`/classes/gym/${gymId}`);
export const bookClass = (id: string) => api.post(`/classes/${id}/book`);

export type ClassBooking = { id: string; classId: string; status: 'BOOKED' | 'WAITLISTED' };
export const getMyClassBookings = () => api.get<ClassBooking[]>('/classes/my-bookings');
export const cancelClassBooking = (id: string) => api.del(`/classes/bookings/${id}`);

export const getSavedGyms = () => api.get<{ id: string }[]>('/saved-gyms');
export const setGymSaved = (id: string, saved: boolean) => (saved ? api.put(`/saved-gyms/${id}`) : api.del(`/saved-gyms/${id}`));

export type Trainer = { id: string; specialization: string | null; user: { id: string; username: string } };
export type MyBooking = Omit<Booking, 'user'> & { trainer: { username: string } };
export const getTrainers = (gymId: string) => api.get<Trainer[]>('/bookings/trainers', { gymId });
export const getSlots = (trainerId: string, date: string) =>
  api.get<{ time: string; available: boolean }[]>('/bookings/slots', { trainerId, date });
export const createBooking = (body: { trainerId: string; date: string; time: string }) => api.post('/bookings', body);
export const getMyBookings = () => api.get<MyBooking[]>('/bookings/my');

export type ProgressLog = { id: string; weight: number; bodyFat?: number | null; bmi?: number | null; date: string };
export type ProgressSummary = { logs: ProgressLog[]; latest: ProgressLog | null; bmi: number | null; weightChange: number | null };
export const getMyProgress = () => api.get<ProgressSummary>('/progress/my');
export const addProgress = (body: { weight: number; height?: number; bodyFat?: number }) => api.post('/progress', body);

export type TrackerDay = { date: string; steps: number; waterMl: number; sleepMinutes: number; activeMinutes: number };
export const getMyDays = () => api.get<{ days: TrackerDay[] }>('/tracker');
export type TrackerSummary = {
  days: number;
  daysLogged: number;
  streak: number;
  visits: number;
  metrics: Record<Exclude<keyof TrackerDay, 'date'>, { goal: number; average: number; best: number; goalDays: number; previousAverage: number }>;
};
export const getMySummary = (days: number) => api.get<TrackerSummary>('/tracker/summary', { days: String(days) });

export type NutritionPlan = { id: string; title: string; calories?: number | null; meals: string; assignedBy?: { username: string } | null };
export const getNutrition = () => api.get<NutritionPlan[]>('/nutrition');

// Gym owner
export const getMyPlan = () => api.get<{ hasSubscription: boolean; features: string[] }>('/saas/my-subscription');
export type ReminderAudience = 'ALL' | 'EXPIRING' | 'FEES_DUE';
export type Reminder = {
  id: string;
  title: string;
  message: string;
  status: 'SCHEDULED' | 'SENT' | 'CANCELLED';
  sendAt: string;
  sentAt: string | null;
  recipientCount: number;
};
export const getReminders = (gymId: string) =>
  api.get<{ reminders: Reminder[]; audiences: Record<ReminderAudience, number> }>(`/reminders/gym/${gymId}`);
export const createReminder = (
  gymId: string,
  body: { title: string; message: string; audience: ReminderAudience; sendEmail: boolean; sendAt?: string },
) => api.post<Reminder>(`/reminders/gym/${gymId}`, body);

export const getPlans = (gymId: string) => api.get<(MembershipPlan & { isActive: boolean })[]>(`/plans/admin/gym/${gymId}`);

type TeamMember = { id: string; role?: string; specialization?: string | null; user: { username: string; phone: string | null } };
export const getTeam = (gymId: string) => api.get<{ trainers: TeamMember[]; staff: TeamMember[] }>(`/staff/gym/${gymId}`);

export type Expense = { id: string; category: string; description: string; amount: Money; date: string };
export const getExpenses = (gymId: string) => api.get<{ expenses: Expense[]; total: number }>(`/expenses/gym/${gymId}`);

export type GymBooking = Booking & { trainer: { username: string } };
export const getGymBookings = (gymId: string) => api.get<GymBooking[]>(`/bookings/gym/${gymId}`);
export type { BookingStatus };
