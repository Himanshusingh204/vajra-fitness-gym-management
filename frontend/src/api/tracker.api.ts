import api from '../services/api';

export interface TrackerDay {
  date: string;
  steps: number;
  waterMl: number;
  sleepMinutes: number;
  activeMinutes: number;
}

export const getMyDays = async (days = 7) => (await api.get<{ days: TrackerDay[] }>('/tracker', { params: { days } })).data;

export interface TrackerSummary {
  days: number;
  daysLogged: number;
  streak: number;
  visits: number;
  metrics: Record<Exclude<keyof TrackerDay, 'date'>, { goal: number; average: number; best: number; goalDays: number; previousAverage: number }>;
}

export const getMySummary = async (days: number) => (await api.get<TrackerSummary>('/tracker/summary', { params: { days } })).data;

export const saveMyDay = async (day: Partial<TrackerDay> & { date: string }) =>
  (await api.put<TrackerDay>('/tracker', day)).data;
