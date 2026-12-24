import { Response } from 'express';
import { AuthRequest } from '../middlewares/auth.middleware';
import { prisma } from '../utils/prisma';
import { logAudit } from '../utils/audit';
import { createNotification } from '../services/notification.service';
import { formatDay } from '../utils/time';
import { canAccessGym, findMemberProfile, requestedGymId } from '../utils/tenant';
import {
  createMembership,
  freezeMembership,
  renewMembership,
  unfreezeMembership,
  syncExpiredMemberships,
  withDerivedStatus,
} from '../services/membership.service';

// Ensure expired memberships are flagged before listing.
const syncThen = async () => {
  await syncExpiredMemberships().catch(() => {});
};

// List memberships for a gym (Gym Admin / Super Admin)
export const getMemberships = async (req: AuthRequest, res: Response) => {
  try {
    const gymId = req.params.gymId as string;
    const { status, memberId } = req.query as { status?: string; memberId?: string };

    const gym = await prisma.gym.findUnique({ where: { id: gymId }, select: { id: true } });
    if (!gym) return res.status(404).json({ error: 'Gym not found' });
    if (!(await canAccessGym(req.user, gymId))) return res.status(403).json({ error: 'Unauthorized' });

    await syncThen();

    const where: any = { gymId };
    if (status) where.status = status;
    if (memberId) where.memberId = memberId;

    const memberships = await prisma.membership.findMany({
      where,
      include: {
        member: { include: { user: { select: { id: true, username: true, email: true, phone: true } } } },
        plan: { select: { id: true, name: true, duration: true, price: true } },
      },
      orderBy: { endDate: 'desc' },
      take: 1000,
    });

    res.json(memberships.map(withDerivedStatus));
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch memberships' });
  }
};

// List a member's own memberships (member self-service)
export const getMyMemberships = async (req: AuthRequest, res: Response) => {
  const userId = req.user?.userId;
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });

  try {
    await syncThen();
    const member = await findMemberProfile(userId, requestedGymId(req));
    if (!member) return res.status(404).json({ error: 'Member profile not found' });

    const memberships = await prisma.membership.findMany({
      where: { memberId: member.id },
      include: { plan: { select: { id: true, name: true, duration: true, price: true } } },
      orderBy: { endDate: 'desc' },
      take: 1000,
    });

    res.json(memberships.map(withDerivedStatus));
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch memberships' });
  }
};

// Create a new membership (Gym Admin / Super Admin)
export const createMembershipHandler = async (req: AuthRequest, res: Response) => {
  try {
    const gymId = req.params.gymId as string;
    const gym = await prisma.gym.findUnique({ where: { id: gymId }, select: { id: true } });
    if (!gym) return res.status(404).json({ error: 'Gym not found' });
    if (!(await canAccessGym(req.user, gymId))) return res.status(403).json({ error: 'Unauthorized' });

    const membership = await createMembership({ ...req.body, gymId });

    await logAudit({
      action: 'MEMBERSHIP_CREATED',
      entity: 'Membership',
      entityId: membership.id,
      details: JSON.stringify({ memberId: req.body.memberId, planId: req.body.planId }),
      userId: req.user?.userId ?? null,
    });

    res.status(201).json(membership);
  } catch (error: any) {
    const message = error?.message || '';
    if (message.includes('NOT_FOUND')) {
      return res.status(404).json({ error: message.replace('_NOT_FOUND', ' not found') });
    }
    if (message.includes('INVALID') || message.includes('MISMATCH')) {
      return res.status(400).json({ error: 'Invalid request data' });
    }
    res.status(500).json({ error: 'Failed to create membership' });
  }
};

// Renew an existing membership (Gym Admin / Super Admin)
export const renewMembershipHandler = async (req: AuthRequest, res: Response) => {
  try {
    const gymId = req.params.gymId as string;
    const gym = await prisma.gym.findUnique({ where: { id: gymId }, select: { id: true } });
    if (!gym) return res.status(404).json({ error: 'Gym not found' });
    if (!(await canAccessGym(req.user, gymId))) return res.status(403).json({ error: 'Unauthorized' });

    const membership = await renewMembership({ ...req.body, gymId });

    await logAudit({
      action: 'MEMBERSHIP_RENEWED',
      entity: 'Membership',
      entityId: membership.id,
      details: JSON.stringify({ previousId: req.body.membershipId }),
      userId: req.user?.userId ?? null,
    });

    res.status(201).json(membership);
  } catch (error: any) {
    const message = error?.message || '';
    if (message.includes('NOT_FOUND')) {
      return res.status(404).json({ error: message.replace('_NOT_FOUND', ' not found') });
    }
    if (message === 'MEMBERSHIP_FROZEN') return res.status(400).json({ error: 'Resume this membership before renewing it' });
    res.status(500).json({ error: 'Failed to renew membership' });
  }
};

// Fetch a single membership with derived status
export const getMembership = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string;
    const membership = await prisma.membership.findUnique({
      where: { id },
      include: {
        member: { include: { user: { select: { id: true, username: true, email: true, phone: true } } } },
        plan: { select: { id: true, name: true, duration: true, price: true } },
        renewals: { orderBy: { createdAt: 'desc' } },
        previousMembership: true,
      },
    });
    if (!membership) return res.status(404).json({ error: 'Membership not found' });

    const isSelf = membership.member.userId === req.user?.userId;
    if (!isSelf && !(await canAccessGym(req.user, membership.gymId))) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    res.json(withDerivedStatus(membership));
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch membership' });
  }
};

const pauseErrors: Record<string, string> = {
  MEMBERSHIP_NOT_RUNNING: 'Only a membership that is running can be frozen',
  MEMBERSHIP_NOT_FROZEN: 'This membership is not frozen',
};

const setFrozen = (freeze: boolean) => async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;
  const found = await prisma.membership.findUnique({ where: { id }, select: { gymId: true } });
  if (!found || !(await canAccessGym(req.user, found.gymId))) return res.status(404).json({ error: 'Membership not found' });
  try {
    const membership = freeze ? await freezeMembership(id, req.body?.reason || null) : await unfreezeMembership(id);
    await createNotification({
      userId: membership.member.userId,
      type: 'INFO',
      title: freeze ? 'Membership paused' : 'Membership resumed',
      message: freeze
        ? 'Your membership is paused. The days you have left are added back when your gym resumes it.'
        : `Welcome back. Your membership now runs until ${formatDay(membership.endDate)}.`,
      link: '/dashboard',
    });
    await logAudit({ action: freeze ? 'MEMBERSHIP_FROZEN' : 'MEMBERSHIP_UNFROZEN', entity: 'Membership', entityId: id, userId: req.user?.userId ?? null });
    res.json(membership);
  } catch (error: any) {
    const known = pauseErrors[error?.message ?? ''];
    if (!known) throw error;
    res.status(409).json({ error: known });
  }
};

export const freezeMembershipHandler = setFrozen(true);
export const unfreezeMembershipHandler = setFrozen(false);
