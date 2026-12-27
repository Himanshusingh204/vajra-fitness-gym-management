import api from '../services/api';

export interface TrackerDay {
  date: string;
  steps: number;
  waterMl: number;
  sleepMinutes: number;
  activeMinutes: number;
}

export const getMyDays = async () => (await api.get<{ days: TrackerDay[] }>('/tracker')).data;

export const saveMyDay = async (day: Partial<TrackerDay> & { date: string }) =>
  (await api.put<TrackerDay>('/tracker', day)).data;
