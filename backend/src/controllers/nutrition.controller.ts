import { Response } from 'express';
import { AuthRequest } from '../middlewares/auth.middleware';
import { prisma } from '../utils/prisma';
import { canAccessGym } from '../utils/tenant';
import { createNotification } from '../services/notification.service';

export const getMyNutrition = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const plans = await prisma.nutritionPlan.findMany({
      where: { userId },
      include: { assignedBy: { select: { username: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json(plans);
  } catch {
    res.status(500).json({ error: 'Failed to fetch nutrition plans' });
  }
};

export const createNutritionPlan = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const { title, calories, meals } = req.body;
    const plan = await prisma.nutritionPlan.create({
      data: { userId, title, calories: calories || null, meals: meals || '[]' },
    });
    res.status(201).json(plan);
  } catch {
    res.status(500).json({ error: 'Failed to create nutrition plan' });
  }
};

export const updateNutritionPlan = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const id = req.params.id as string;
    // A plan written by the trainer is theirs to change.
    const plan = await prisma.nutritionPlan.findFirst({ where: { id, userId, assignedById: null } });
    if (!plan) return res.status(404).json({ error: 'Nutrition plan not found' });

    const { title, calories, meals } = req.body;
    const updated = await prisma.nutritionPlan.update({
      where: { id },
      data: { title, calories: calories ?? plan.calories, meals: meals ?? plan.meals },
    });
    res.json(updated);
  } catch {
    res.status(500).json({ error: 'Failed to update nutrition plan' });
  }
};

export const deleteNutritionPlan = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const id = req.params.id as string;
    const plan = await prisma.nutritionPlan.findFirst({ where: { id, userId } });
    if (!plan) return res.status(404).json({ error: 'Nutrition plan not found' });
    await prisma.nutritionPlan.delete({ where: { id } });
    res.json({ message: 'Nutrition plan deleted' });
  } catch {
    res.status(500).json({ error: 'Failed to delete nutrition plan' });
  }
};

// ---- Written by a trainer or the gym for a member ----

const dietInclude = { user: { select: { username: true } }, assignedBy: { select: { username: true } } } as const;

export const getGymDiets = async (req: AuthRequest, res: Response) => {
  const gymId = req.params.gymId as string;
  if (!(await canAccessGym(req.user, gymId, ['TRAINER']))) return res.status(403).json({ error: 'Unauthorized' });
  res.json(await prisma.nutritionPlan.findMany({ where: { gymId }, include: dietInclude, orderBy: { createdAt: 'desc' }, take: 200 }));
};

export const assignDiet = async (req: AuthRequest, res: Response) => {
  const member = await prisma.memberDetails.findUnique({ where: { id: req.params.memberId as string }, include: { gym: { select: { name: true } } } });
  if (!member || !(await canAccessGym(req.user, member.gymId, ['TRAINER']))) return res.status(404).json({ error: 'Member not found' });

  const { title, calories, meals } = req.body;
  const plan = await prisma.nutritionPlan.create({
    data: { userId: member.userId, gymId: member.gymId, assignedById: req.user!.userId, title, calories: calories ?? null, meals },
    include: dietInclude,
  });
  await createNotification({
    userId: member.userId,
    type: 'INFO',
    title: 'New diet plan',
    message: `${member.gym.name} gave you a diet plan: ${title}.`,
    link: '/dashboard/nutrition',
  });
  res.status(201).json(plan);
};

export const deleteDiet = async (req: AuthRequest, res: Response) => {
  const plan = await prisma.nutritionPlan.findUnique({ where: { id: req.params.id as string }, select: { id: true, gymId: true } });
  if (!plan?.gymId || !(await canAccessGym(req.user, plan.gymId, ['TRAINER']))) return res.status(404).json({ error: 'Diet plan not found' });
  await prisma.nutritionPlan.delete({ where: { id: plan.id } });
  res.json({ message: 'Diet plan deleted' });
};
