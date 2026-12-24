import api from '../services/api';

export type ReminderAudience = 'ALL' | 'EXPIRING' | 'FEES_DUE' | 'SELECTED';

export interface Reminder {
  id: string;
  title: string;
  message: string;
  audience: ReminderAudience;
  sendEmail: boolean;
  sendWhatsApp: boolean;
  sendAt: string;
  sentAt: string | null;
  status: 'SCHEDULED' | 'SENT' | 'CANCELLED';
  recipientCount: number;
}

export interface NewReminder {
  title: string;
  message: string;
  audience: ReminderAudience;
  memberIds?: string[];
  sendEmail: boolean;
  sendWhatsApp: boolean;
  sendAt?: string;
}

export const getReminders = async (gymId: string): Promise<{ reminders: Reminder[]; audiences: Record<Exclude<ReminderAudience, 'SELECTED'>, number>; whatsapp: boolean }> =>
  (await api.get(`/reminders/gym/${gymId}`)).data;

export const createReminder = async (gymId: string, data: NewReminder): Promise<Reminder> =>
  (await api.post(`/reminders/gym/${gymId}`, data)).data;

export const cancelReminder = async (id: string) => (await api.delete(`/reminders/${id}`)).data;
