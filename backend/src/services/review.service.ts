import { prisma } from '../utils/prisma';
import { dropCached } from '../utils/cache';
import { logger } from '../utils/logger';

export const gymRatings = async (gymIds: string[]) => {
  // Ratings are an extra on the gym pages: if they can't be read, the pages still load without them.
  const rows = await prisma.gymReview
    .groupBy({ by: ['gymId'], where: { gymId: { in: gymIds } }, _avg: { rating: true }, _count: true })
    .catch((err) => {
      logger.errorWith('could not read gym ratings', err);
      return [];
    });
  const found = new Map(rows.map((r) => [r.gymId, { ratingAvg: Math.round((r._avg.rating ?? 0) * 10) / 10, ratingCount: r._count }]));
  return new Map(gymIds.map((id) => [id, found.get(id) ?? { ratingAvg: 0, ratingCount: 0 }]));
};

export const withRatings = async <T extends { id: string }>(gyms: T[]) => {
  const ratings = await gymRatings(gyms.map((g) => g.id));
  return gyms.map((g) => ({ ...g, ...ratings.get(g.id)! }));
};

// Only people who have trained at the gym may review it. A pending or refused request does not count.
export const canReviewGym = async (userId: string, gymId: string) =>
  (await prisma.memberDetails.count({
    where: {
      userId,
      gymId,
      OR: [{ status: 'ACTIVE' }, { attendances: { some: {} } }, { memberships: { some: { status: { in: ['ACTIVE', 'EXPIRED'] } } } }],
    },
  })) > 0;

export const dropGymPage = async (gymId: string) => {
  const gym = await prisma.gym.findUnique({ where: { id: gymId }, select: { subdomain: true } });
  await dropCached(`public-gym:${gymId}`, ...(gym?.subdomain ? [`public-gym:site:${gym.subdomain}`] : []));
};
