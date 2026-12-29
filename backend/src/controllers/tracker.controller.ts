import { Response } from 'express';
import { AuthRequest } from '../middlewares/auth.middleware';
import { prisma } from '../utils/prisma';
import { dayKeyIn, startOfDayIn } from '../utils/time';

const DAY_MS = 24 * 60 * 60 * 1000;
const FIELDS = { date: true, steps: true, waterMl: true, sleepMinutes: true, activeMinutes: true } as const;
const EMPTY = { steps: 0, waterMl: 0, sleepMinutes: 0, activeMinutes: 0 };

const dayOf = (date: Date) => date.toISOString().slice(0, 10);

// The last N days, oldest first, with zeros for days nothing was logged.
export const getMyDays = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const count = Number(req.query.days ?? 7);
    const today = Date.parse(dayKeyIn(new Date()));
    const dates = Array.from({ length: count }, (_, i) => new Date(today - (count - 1 - i) * DAY_MS));
    const logs = await prisma.dailyLog.findMany({
      where: { userId, date: { gte: dates[0]!, lte: new Date(today) } },
      select: FIELDS,
    });
    const byDay = new Map(logs.map((l) => [dayOf(l.date), l]));
    res.json({ days: dates.map((d) => ({ ...EMPTY, ...byDay.get(dayOf(d)), date: dayOf(d) })) });
  } catch {
    res.status(500).json({ error: 'Failed to fetch your tracker' });
  }
};

// Daily goals. Keep the same as frontend/src/pages/member/Tracker.tsx and mobile/app/tracker.tsx.
const GOALS = { steps: 8000, waterMl: 2500, sleepMinutes: 480, activeMinutes: 30 };
type Metric = keyof typeof GOALS;
type Logged = Record<Metric, number> & { date: Date };

const METRICS = Object.keys(GOALS) as Metric[];

// The average counts only days with something logged, so a forgotten day does not pull it down.
const summarise = (logs: Logged[], metric: Metric) => {
  const values = logs.map((l) => l[metric]).filter((v) => v > 0);
  return {
    average: values.length ? Math.round(values.reduce((sum, v) => sum + v, 0) / values.length) : 0,
    best: Math.max(0, ...values),
    goalDays: values.filter((v) => v >= GOALS[metric]).length,
  };
};

// The member's numbers for the last N days next to the N days before. Worked out here so web, phone and desktop agree.
export const getMySummary = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const count = Number(req.query.days ?? 30);
    const today = Date.parse(dayKeyIn(new Date()));
    const from = today - (count - 1) * DAY_MS;
    const [logs, visits] = await Promise.all([
      prisma.dailyLog.findMany({ where: { userId, date: { gte: new Date(from - count * DAY_MS), lte: new Date(today) } }, select: FIELDS }),
      prisma.attendance.count({ where: { member: { userId }, checkIn: { gte: startOfDayIn(new Date(Date.now() - (count - 1) * DAY_MS)) } } }),
    ]);
    const used = logs.filter((l) => METRICS.some((m) => l[m] > 0));
    const current = used.filter((l) => l.date.getTime() >= from);
    const previous = used.filter((l) => l.date.getTime() < from);

    // Days in a row with something logged. Today still counts as open until it is over.
    const logged = new Set(used.map((l) => l.date.getTime()));
    let streak = 0;
    for (let day = logged.has(today) ? today : today - DAY_MS; logged.has(day); day -= DAY_MS) streak += 1;

    res.json({
      days: count,
      daysLogged: current.length,
      streak,
      visits,
      metrics: Object.fromEntries(METRICS.map((m) => [m, { goal: GOALS[m], ...summarise(current, m), previousAverage: summarise(previous, m).average }])),
    });
  } catch {
    res.status(500).json({ error: 'Failed to fetch your numbers' });
  }
};

export const saveMyDay = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const { date: day, ...values } = req.body;
    const date = new Date(day);
    const log = await prisma.dailyLog.upsert({
      where: { userId_date: { userId, date } },
      create: { userId, date, ...values },
      update: values,
      select: FIELDS,
    });
    res.json({ ...log, date: day });
  } catch {
    res.status(500).json({ error: 'Failed to save your day' });
  }
};
