import { Response } from 'express';
import { AuthRequest } from '../middlewares/auth.middleware';
import { prisma } from '../utils/prisma';
import { dayKeyIn } from '../utils/time';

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
