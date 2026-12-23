import { Request, Response } from 'express';
import { AuthRequest } from '../middlewares/auth.middleware';
import { prisma } from '../utils/prisma';
import { logAudit } from '../utils/audit';
import { canAccessGym } from '../utils/tenant';
import { createNotification, notifyGymOwner } from '../services/notification.service';
import { canReviewGym, dropGymPage, gymRatings } from '../services/review.service';
import { reviewPageQuery } from '../utils/validators';

const PAGE_SIZE = 10;

// Reviews are public, so show "Radhika M." and not the full name.
const shortName = (name: string) => {
  const [first = 'Member', ...rest] = name.trim().split(/\s+/);
  const last = rest.at(-1);
  return last ? `${first} ${last[0]!.toUpperCase()}.` : first;
};

export const listReviews = async (req: Request, res: Response) => {
  const gymId = req.params.gymId as string;
  const { page } = reviewPageQuery.parse(req.query);
  const gym = await prisma.gym.findFirst({ where: { id: gymId, status: 'APPROVED' }, select: { id: true } });
  if (!gym) return res.status(404).json({ error: 'Gym not found' });

  const [rows, stars, ratings] = await Promise.all([
    prisma.gymReview.findMany({
      where: { gymId },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: { id: true, rating: true, comment: true, reply: true, repliedAt: true, createdAt: true, user: { select: { username: true } } },
    }),
    prisma.gymReview.groupBy({ by: ['rating'], where: { gymId }, _count: true }),
    gymRatings([gymId]),
  ]);
  res.json({
    items: rows.map(({ user, ...r }) => ({ ...r, name: shortName(user.username) })),
    stars: Object.fromEntries(stars.map((s) => [s.rating, s._count])),
    ...ratings.get(gymId)!,
    page,
    pages: Math.max(1, Math.ceil(ratings.get(gymId)!.ratingCount / PAGE_SIZE)),
  });
};

export const getMyReview = async (req: AuthRequest, res: Response) => {
  const gymId = req.params.gymId as string;
  const userId = req.user!.userId;
  const [review, canReview] = await Promise.all([
    prisma.gymReview.findUnique({ where: { gymId_userId: { gymId, userId } }, select: { id: true, rating: true, comment: true } }),
    canReviewGym(userId, gymId),
  ]);
  res.json({ review, canReview });
};

export const saveReview = async (req: AuthRequest, res: Response) => {
  const gymId = req.params.gymId as string;
  const userId = req.user!.userId;
  if (!(await canReviewGym(userId, gymId))) return res.status(403).json({ error: 'Only members of this gym can review it' });

  const data = { rating: req.body.rating as number, comment: (req.body.comment as string | null | undefined) || null };
  const key = { gymId_userId: { gymId, userId } };
  const existing = await prisma.gymReview.findUnique({ where: key, select: { id: true } });
  const review = await prisma.gymReview.upsert({ where: key, create: { gymId, userId, ...data }, update: data });
  await dropGymPage(gymId);
  if (!existing) {
    await notifyGymOwner({
      gymId,
      type: 'INFO',
      title: 'New review',
      message: `A member gave your gym ${data.rating} out of 5.`,
      link: '/owner/reviews',
    });
  }
  res.status(existing ? 200 : 201).json({ id: review.id, rating: review.rating, comment: review.comment });
};

// The author can take a review down, and so can the platform admin when one breaks the rules. The gym cannot.
export const deleteReview = async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;
  const review = await prisma.gymReview.findUnique({ where: { id } });
  if (!review) return res.status(404).json({ error: 'Review not found' });
  const own = review.userId === req.user!.userId;
  if (!own && req.user!.role !== 'SUPER_ADMIN') return res.status(403).json({ error: 'Unauthorized' });

  await prisma.gymReview.deleteMany({ where: { id } });
  await dropGymPage(review.gymId);
  if (!own) {
    await logAudit({
      action: 'REVIEW_REMOVED',
      entity: 'GymReview',
      entityId: id,
      details: JSON.stringify({ gymId: review.gymId, rating: review.rating }),
      userId: req.user!.userId,
    });
  }
  res.json({ message: 'Review removed' });
};

export const replyToReview = async (req: AuthRequest, res: Response) => {
  const id = req.params.id as string;
  const review = await prisma.gymReview.findUnique({ where: { id }, include: { gym: { select: { name: true } } } });
  if (!review) return res.status(404).json({ error: 'Review not found' });
  if (!(await canAccessGym(req.user, review.gymId))) return res.status(403).json({ error: 'Unauthorized' });

  const reply = (req.body.reply as string) || null;
  await prisma.gymReview.update({ where: { id }, data: { reply, repliedAt: reply ? new Date() : null } });
  if (reply && !review.reply) {
    await createNotification({
      userId: review.userId,
      type: 'INFO',
      title: `${review.gym.name} replied to your review`,
      message: reply.slice(0, 200),
      link: `/gyms/${review.gymId}/reviews`,
    });
  }
  res.json({ message: reply ? 'Reply saved' : 'Reply removed' });
};
