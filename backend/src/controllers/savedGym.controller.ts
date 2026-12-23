import { Response } from 'express';
import { AuthRequest } from '../middlewares/auth.middleware';
import { prisma } from '../utils/prisma';

export const listSavedGyms = async (req: AuthRequest, res: Response) => {
  const rows = await prisma.savedGym.findMany({
    where: { userId: req.user!.userId, gym: { status: 'APPROVED' } },
    orderBy: { createdAt: 'desc' },
    select: { gym: { select: { id: true, name: true, city: true, state: true, imageUrl: true } } },
  });
  res.json(rows.map((r) => r.gym));
};

export const saveGym = async (req: AuthRequest, res: Response) => {
  const gymId = req.params.gymId as string;
  const userId = req.user!.userId;
  const gym = await prisma.gym.findFirst({ where: { id: gymId, status: 'APPROVED' }, select: { id: true } });
  if (!gym) return res.status(404).json({ error: 'Gym not found' });
  await prisma.savedGym.createMany({ data: [{ userId, gymId }], skipDuplicates: true });
  res.json({ saved: true });
};

export const unsaveGym = async (req: AuthRequest, res: Response) => {
  await prisma.savedGym.deleteMany({ where: { userId: req.user!.userId, gymId: req.params.gymId as string } });
  res.json({ saved: false });
};
