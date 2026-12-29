import { Droplets, Dumbbell, Footprints, Moon, type LucideIcon } from 'lucide-react';
import type { TrackerDay } from '../../api/tracker.api';

export type MetricKey = Exclude<keyof TrackerDay, 'date'>;
export type Metric = {
  key: MetricKey; label: string; icon: LucideIcon; color: string; goal: number; max: number;
  /** Stored units in one shown unit: sleep is kept in minutes and shown in hours. */
  per: number; unit: string; adds: [number, string][];
};

// Keep goals, limits and steps the same as mobile/app/tracker.tsx, and goals the same as GOALS in
// backend/src/controllers/tracker.controller.ts.
export const METRICS: Metric[] = [
  { key: 'steps', label: 'Steps', icon: Footprints, color: 'var(--metric-steps)', goal: 8000, max: 100_000, per: 1, unit: 'steps', adds: [[1000, '1,000'], [2500, '2,500']] },
  { key: 'waterMl', label: 'Water', icon: Droplets, color: 'var(--metric-water)', goal: 2500, max: 20_000, per: 1, unit: 'ml', adds: [[250, '250 ml'], [500, '500 ml']] },
  { key: 'sleepMinutes', label: 'Sleep', icon: Moon, color: 'var(--metric-sleep)', goal: 480, max: 1440, per: 60, unit: 'hours', adds: [[30, '30 min'], [60, '1 hour']] },
  { key: 'activeMinutes', label: 'Workout', icon: Dumbbell, color: 'var(--metric-workout)', goal: 30, max: 1440, per: 1, unit: 'min', adds: [[15, '15 min'], [30, '30 min']] },
];

export const shown = (m: Metric, value: number) => Math.round((value / m.per) * 10) / 10;

// The gym's calendar day, which is what the server checks against.
export const todayKey = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
