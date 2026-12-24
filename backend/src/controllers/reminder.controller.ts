import { Response } from 'express';
import { AuthRequest } from '../middlewares/auth.middleware';
import { prisma } from '../utils/prisma';
import { logAudit } from '../utils/audit';
import { canAccessGym } from '../utils/tenant';
import { whatsappEnabled } from '../utils/whatsapp';
import { enqueueJob } from '../jobs/queue';
import { audienceWhere, deliverReminder, REMINDER_AUDIENCES } from '../services/reminder.service';

export const listReminders = async (req: AuthRequest, res: Response) => {
  const gymId = req.params.gymId as string;
  if (!(await canAccessGym(req.user, gymId))) return res.status(403).json({ error: 'Unauthorized' });

  const [reminders, ...counts] = await Promise.all([
    prisma.gymReminder.findMany({ where: { gymId }, orderBy: { createdAt: 'desc' }, take: 50 }),
    ...REMINDER_AUDIENCES.filter((a) => a !== 'SELECTED').map(async (audience) => ({
      audience,
      count: await prisma.memberDetails.count({ where: audienceWhere(gymId, audience, []) }),
    })),
  ]);
  res.json({ reminders, audiences: Object.fromEntries(counts.map((c) => [c.audience, c.count])), whatsapp: whatsappEnabled() });
};

export const createReminder = async (req: AuthRequest, res: Response) => {
  const gymId = req.params.gymId as string;
  if (!(await canAccessGym(req.user, gymId))) return res.status(403).json({ error: 'Unauthorized' });

  const { title, message, audience, memberIds, sendEmail, sendWhatsApp, sendAt } = req.body;
  const recipients = await prisma.memberDetails.count({ where: audienceWhere(gymId, audience, memberIds) });
  if (audience === 'SELECTED' && recipients !== new Set(memberIds).size) {
    return res.status(400).json({ error: 'Some of the selected members are not active at this gym' });
  }
  if (!sendAt && recipients === 0) return res.status(400).json({ error: 'No members match this group right now' });

  const reminder = await prisma.gymReminder.create({
    data: { gymId, title, message, audience, memberIds, sendEmail, sendWhatsApp, sendAt: sendAt ? new Date(sendAt) : new Date() },
  });
  if (sendAt) await enqueueJob('REMINDER', { reminderId: reminder.id }, { runAt: reminder.sendAt });
  else await deliverReminder(reminder.id);

  await logAudit({
    action: 'REMINDER_CREATED',
    entity: 'GymReminder',
    entityId: reminder.id,
    details: JSON.stringify({ gymId, audience, recipients, scheduled: !!sendAt }),
    userId: req.user?.userId ?? null,
  });
  res.status(201).json(await prisma.gymReminder.findUnique({ where: { id: reminder.id } }));
};

export const cancelReminder = async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;
  const reminder = await prisma.gymReminder.findUnique({ where: { id }, select: { gymId: true } });
  if (!reminder) return res.status(404).json({ error: 'Reminder not found' });
  if (!(await canAccessGym(req.user, reminder.gymId))) return res.status(403).json({ error: 'Unauthorized' });

  const cancelled = await prisma.gymReminder.updateMany({ where: { id, status: 'SCHEDULED' }, data: { status: 'CANCELLED' } });
  if (cancelled.count === 0) return res.status(409).json({ error: 'This reminder has already been sent or cancelled' });
  res.json({ message: 'Reminder cancelled' });
};
