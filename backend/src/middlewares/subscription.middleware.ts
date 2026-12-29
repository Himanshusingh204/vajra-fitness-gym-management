import { Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../utils/prisma';
import { JWT_SECRET } from '../utils/env';
import { AuthRequest } from './auth.middleware';
import { loadSubscriptionInfo, PLAN_FEATURES, PlanFeature, SubscriptionInfo } from '../services/entitlements.service';
import { findMemberProfile, requestedGymId } from '../utils/tenant';

export type { SubscriptionInfo, SubscriptionStatus } from '../services/entitlements.service';

// Centralized subscription access control. Every tenant API request passes
// through this middleware before the router, so it works out the caller and
// their gym itself.

export interface SubscriptionRequest extends AuthRequest {
  callerId?: string;
  callerRole?: string;
  gymId?: string;
  subscription?: SubscriptionInfo | null;
}

// This runs before the routers' own authenticate, so it reads the bearer
// token itself. A missing or bad token is left for the router to reject.
const identifyCaller = async (req: SubscriptionRequest): Promise<{ userId: string; role: string } | null> => {
  if (req.user) return req.user;
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] }) as { userId: string; tokenVersion: number };
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: { id: true, role: true, isActive: true, tokenVersion: true },
    });
    if (!user || !user.isActive || user.tokenVersion !== decoded.tokenVersion) return null;
    return { userId: user.id, role: user.role };
  } catch {
    return null;
  }
};

const resolveOwnGymId = async (user: { userId: string; role: string }, req: SubscriptionRequest): Promise<string | null> => {
  const where = { userId: user.userId };
  switch (user.role) {
    case 'GYM_ADMIN':
      return (await prisma.gym.findFirst({ where: { ownerId: user.userId }, select: { id: true } }))?.id ?? null;
    case 'MEMBER':
      return (await findMemberProfile(user.userId, requestedGymId(req)))?.gymId ?? null;
    case 'TRAINER':
      return (await prisma.trainerDetails.findFirst({ where, select: { gymId: true } }))?.gymId ?? null;
    case 'STAFF':
      return (await prisma.staffDetails.findFirst({ where, select: { gymId: true } }))?.gymId ?? null;
    default:
      return null;
  }
};

// Short-lived in-memory cache so a burst of requests does not hit the DB for
// the same gym every time. Cleared whenever a subscription changes.
const subscriptionCache = new Map<string, { data: SubscriptionInfo | null; expiresAt: number }>();
const CACHE_TTL_MS = 30_000;

const getSubscriptionInfo = async (gymId: string): Promise<SubscriptionInfo | null> => {
  const cached = subscriptionCache.get(gymId);
  if (cached && Date.now() < cached.expiresAt) return cached.data;

  const info = await loadSubscriptionInfo(gymId);
  subscriptionCache.set(gymId, { data: info, expiresAt: Date.now() + CACHE_TTL_MS });
  return info;
};

export const clearSubscriptionCache = (gymId: string) => {
  subscriptionCache.delete(gymId);
};

// Super Admins bypass subscription checks (platform management).
export const requireValidSubscription = async (req: SubscriptionRequest, res: Response, next: NextFunction) => {
  try {
    const caller = await identifyCaller(req);
    if (!caller) return next();
    req.callerId = caller.userId;
    req.callerRole = caller.role;
    if (caller.role === 'SUPER_ADMIN') return next();

    const gymId = await resolveOwnGymId(caller, req);
    if (!gymId) return next();

    req.gymId = gymId;
    const info = await getSubscriptionInfo(gymId);

    if (info && (info.status === 'SUSPENDED' || info.status === 'CANCELLED')) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'SUBSCRIPTION_' + info.status,
          message: `Your subscription is ${info.status.toLowerCase()}. Contact support to restore access.`,
        },
      });
    }

    // null (gym without any plan) is read-only, like an expired plan.
    req.subscription = info;
    next();
  } catch (error) {
    next(error);
  }
};

// Still open without a paid plan, so an owner can keep the public page right and answer leads.
const ALWAYS_WRITABLE = /^\/api\/(gym\/my-branch|enquiries\/[\w-]+)\/?$/;

// Middleware: Block write operations when subscription is expired/suspended.
// Read-only requests (GET/HEAD/OPTIONS) always pass so dashboards stay viewable
// in read-only mode; mutations are blocked until the subscription is renewed.
export const requireWriteAccess = (req: SubscriptionRequest, res: Response, next: NextFunction) => {
  if (req.user?.role === 'SUPER_ADMIN') return next();

  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return next();

  if (ALWAYS_WRITABLE.test(req.originalUrl.split('?')[0] ?? '')) return next();

  const noPlan = !!req.gymId && !req.subscription;
  if (noPlan || req.subscription?.isReadonly) {
    return res.status(403).json({
      success: false,
      error: {
        code: 'SUBSCRIPTION_READONLY',
        message: noPlan
          ? 'Your gym has no active plan. Choose a plan to restore full access.'
          : 'Your subscription has expired. Renew your subscription to restore full access.',
      },
    });
  }

  next();
};

// For a gym with a plan that leaves this feature out. Read-only gyms are handled
// by requireWriteAccess, and can still view what they already have.
export const requireFeature = (feature: PlanFeature) => (req: SubscriptionRequest, res: Response, next: NextFunction) => {
  if (!req.subscription || req.subscription.features.includes(feature)) return next();
  res.status(403).json({
    success: false,
    error: { code: 'FEATURE_NOT_ENTITLED', message: `This gym's plan does not include ${PLAN_FEATURES[feature]}.` },
  });
};

// For a whole group of routes. Members and trainers can still look at what they already have
// (a payslip, a booked class) after the gym moves to a smaller plan.
export const requireFeatureArea = (feature: PlanFeature) => {
  const check = requireFeature(feature);
  return (req: SubscriptionRequest, res: Response, next: NextFunction) =>
    req.method === 'GET' && ['MEMBER', 'TRAINER'].includes(req.callerRole ?? '') ? next() : check(req, res, next);
};
