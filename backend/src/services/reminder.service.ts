import { Prisma } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { gymReminderEmail } from '../utils/email';
import { DAY_MS, EXPIRING_SOON_DAYS } from './membership.service';
import { whatsappEnabled } from '../utils/whatsapp';
import { sendPush } from './push.service';

export const REMINDER_AUDIENCES = ['ALL', 'EXPIRING', 'FEES_DUE', 'SELECTED'] as const;

export const audienceWhere = (gymId: string, audience: string, memberIds: string[]): Prisma.MemberDetailsWhereInput => {
  const base = { gymId, user: { isActive: true } };
  switch (audience) {
    case 'ALL':
      return { ...base, status: 'ACTIVE' };
    case 'EXPIRING':
      return {
        ...base,
        memberships: { some: { status: 'ACTIVE', endDate: { gte: new Date(), lte: new Date(Date.now() + EXPIRING_SOON_DAYS * DAY_MS) } } },
      };
    case 'FEES_DUE':
      return { ...base, fees: { some: { status: { in: ['PENDING', 'OVERDUE'] } } } };
    default:
      return { ...base, id: { in: memberIds } };
  }
};

// Safe to call twice: only the call that moves the row out of SCHEDULED sends anything.
export const deliverReminder = async (reminderId: string) => {
  const reminder = await prisma.gymReminder.findUnique({ where: { id: reminderId }, include: { gym: { select: { name: true } } } });
  if (!reminder || reminder.status !== 'SCHEDULED') return 0;

  const members = await prisma.memberDetails.findMany({
    where: audienceWhere(reminder.gymId, reminder.audience, reminder.memberIds),
    select: { user: { select: { id: true, email: true, phone: true } } },
  });

  const sent = await prisma.$transaction(async (tx) => {
    const claimed = await tx.gymReminder.updateMany({
      where: { id: reminderId, status: 'SCHEDULED' },
      data: { status: 'SENT', sentAt: new Date(), recipientCount: members.length },
    });
    if (claimed.count === 0) return false;
    await tx.notification.createMany({
      data: members.map(({ user }) => ({
        userId: user.id,
        type: 'INFO',
        title: reminder.title,
        message: reminder.message,
        link: '/notifications',
      })),
    });
    if (reminder.sendEmail) {
      const mail = gymReminderEmail(reminder.gym.name, reminder.title, reminder.message);
      await tx.job.createMany({ data: members.map(({ user }) => ({ type: 'EMAIL', payload: { to: user.email, ...mail } })) });
    }
    if (reminder.sendWhatsApp && whatsappEnabled()) {
      await tx.job.createMany({
        data: members.flatMap(({ user }) => (user.phone ? [{ type: 'WHATSAPP', payload: { to: user.phone, parts: [reminder.gym.name, reminder.title, reminder.message] } }] : [])),
      });
    }
    return true;
  });
  if (!sent) return 0;

  await sendPush(members.map((m) => m.user.id), { title: reminder.title, body: reminder.message, link: '/notifications' });
  return members.length;
};
