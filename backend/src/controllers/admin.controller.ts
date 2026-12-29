import { Request, Response } from 'express';
import { AuthRequest } from '../middlewares/auth.middleware';
import { logAudit } from '../utils/audit';
import { prisma } from '../utils/prisma';
import { ticketReplyEmail } from '../utils/email';
import { enqueueJob } from '../jobs/queue';
import { DEFAULT_COMMISSION_BPS } from '../services/commission';
import { createNotification } from '../services/notification.service';
import { decideRequest, ApprovalError, registrationKey } from '../services/approval.service';
import { clearSubscriptionCache } from '../middlewares/subscription.middleware';
import { redis, isRedisAvailable } from '../utils/redis';
import { APP_TIMEZONE, startOfMonthIn, endOfMonthIn } from '../utils/time';

const PLATFORM_ANALYTICS_CACHE_KEY = 'platform-analytics';
const PLATFORM_ANALYTICS_CACHE_TTL_SECONDS = 30;

// Defense-in-depth: every cross-tenant handler must verify the caller is a
// Super Admin inside the controller, even when the route guard already enforces
// it. This keeps tenant data safe if a handler is ever re-mounted elsewhere.
const requireSuperAdmin = (req: AuthRequest, res: Response): boolean => {
  if (req.user?.role !== 'SUPER_ADMIN') {
    res.status(403).json({ error: 'Forbidden: Super Admin access required' });
    return false;
  }
  return true;
};

export const getGyms = async (req: AuthRequest, res: Response) => {
  if (!requireSuperAdmin(req, res)) return;
  try {
    const gyms = await prisma.gym.findMany({
      include: {
        owner: { select: { username: true, email: true, phone: true } }
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json(gyms);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch gyms' });
  }
};

// Approve a gym registration
export const approveGym = async (req: AuthRequest, res: Response) => {
  if (!requireSuperAdmin(req, res)) return;
  try {
    const gymId = req.params.gymId as string;

    // A gym with an open application is approved through it, so the request
    // closes and the owner gets the same notice as from the approvals inbox.
    const open = await prisma.approvalRequest.findUnique({ where: { openKey: registrationKey(gymId) } });
    if (open) {
      const request = await decideRequest(open.id, 'APPROVED', req.user!.userId);
      await logAudit({
        action: 'APPROVAL_APPROVED',
        entity: 'ApprovalRequest',
        entityId: request.id,
        details: JSON.stringify({ ref: request.ref, gymId }),
        userId: req.user!.userId,
      });
      return res.json({ message: 'Gym approved successfully', gym: await prisma.gym.findUnique({ where: { id: gymId } }) });
    }

    const gym = await prisma.gym.update({
      where: { id: gymId },
      data: { isApproved: true, status: 'APPROVED' },
      include: { owner: { select: { id: true, username: true } } },
    });

    // Re-activate the owner so they can access their dashboard again.
    await prisma.user.update({ where: { id: gym.owner.id }, data: { isActive: true } });

    await createNotification({
      userId: gym.owner.id,
      type: 'SUCCESS',
      title: 'Your gym is approved',
      message: `${gym.name} is now live on the Kavach Fitness platform.`,
      link: '/admin/gym',
    });

    await logAudit({
      action: 'GYM_APPROVED',
      entity: 'Gym',
      entityId: gymId,
      details: JSON.stringify({ name: gym.name }),
      userId: req.user?.userId ?? null,
    });

    res.json({ message: 'Gym approved successfully', gym });
  } catch (error) {
    if (error instanceof ApprovalError) return res.status(error.status).json({ error: error.message, code: error.code });
    res.status(500).json({ error: 'Failed to approve gym' });
  }
};

// Suspend a gym
export const suspendGym = async (req: AuthRequest, res: Response) => {
  if (!requireSuperAdmin(req, res)) return;
  try {
    const gymId = req.params.gymId as string;

    const gym = await prisma.gym.update({
      where: { id: gymId },
      data: { isApproved: false, status: 'SUSPENDED' },
      include: { owner: { select: { id: true, username: true } } },
    });

    // Revoke access immediately: deactivate the owner and invalidate all of
    // their active sessions (tokenVersion bump) so a live JWT stops working.
    await prisma.user.update({
      where: { id: gym.owner.id },
      data: { isActive: false, tokenVersion: { increment: 1 } },
    });

    await createNotification({
      userId: gym.owner.id,
      type: 'ERROR',
      title: 'Your gym has been suspended',
      message: `${gym.name} was suspended by the platform. Contact support to resolve this.`,
      link: '/contact',
    });

    await logAudit({
      action: 'GYM_SUSPENDED',
      entity: 'Gym',
      entityId: gymId,
      details: JSON.stringify({ name: gym.name }),
      userId: req.user?.userId ?? null,
    });

    res.json({ message: 'Gym suspended successfully', gym });
  } catch (error) {
    res.status(500).json({ error: 'Failed to suspend gym' });
  }
};

export const getPlatformAnalytics = async (req: AuthRequest, res: Response) => {
  if (!requireSuperAdmin(req, res)) return;
  try {
    if (isRedisAvailable() && redis) {
      try {
        const cached = await redis.get(PLATFORM_ANALYTICS_CACHE_KEY);
        if (cached) {
          res.json(JSON.parse(cached));
          return;
        }
      } catch {
        // Redis read failed — fall through to a live query.
      }
    }

    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    
    // Basic counts + SaaS data — independent reads, run concurrently instead
    // of one round trip at a time (mirrors the gymAnalytics fix).
    const [
      totalGyms,
      activeGyms,
      totalMembers,
      totalStaff,
      totalTrainers,
      revenueResult,
      pendingMembers,
      allSubscriptions,
    ] = await Promise.all([
      prisma.gym.count(),
      prisma.gym.count({ where: { status: 'APPROVED' } }),
      prisma.memberDetails.count(),
      prisma.staffDetails.count(),
      prisma.staffDetails.count({ where: { role: 'TRAINER' } }),
      prisma.fee.aggregate({ _sum: { amount: true }, where: { status: 'PAID' } }),
      prisma.memberDetails.count({ where: { status: 'PENDING' } }),
      prisma.gymSubscription.findMany({
        include: { plan: true, gym: true },
        orderBy: { createdAt: 'desc' },
      }),
    ]);
    const pendingGyms = totalGyms - activeGyms;
    const platformRevenue = revenueResult._sum.amount ?? 0;

    // ============ SAAS METRICS ============

    // Active subscriptions
    const activeSubscriptions = allSubscriptions.filter(s => 
      s.status === 'ACTIVE' && 
      new Date(s.startDate) <= now && 
      new Date(s.endDate) >= now
    );
    
    // Trial subscriptions
    const trialSubscriptions = allSubscriptions.filter(s => s.status === 'TRIAL');
    
    // Past due subscriptions
    const pastDueSubscriptions = allSubscriptions.filter(s => s.status === 'PAST_DUE');
    
    // Expired subscriptions
    const expiredSubscriptions = allSubscriptions.filter(s => s.status === 'EXPIRED' || s.status === 'CANCELLED');
    
    // MRR - Monthly Recurring Revenue from active subscriptions
    const mrr = activeSubscriptions.reduce((sum, sub) => {
      let monthlyAmount = sub.amount.toNumber();
      if (sub.billingCycle === 'QUARTERLY') monthlyAmount = sub.amount.toNumber() / 3;
      else if (sub.billingCycle === 'HALF_YEARLY') monthlyAmount = sub.amount.toNumber() / 6;
      else if (sub.billingCycle === 'YEARLY') monthlyAmount = sub.amount.toNumber() / 12;
      return sum + monthlyAmount;
    }, 0);
    
    // ARR - Annual Recurring Revenue
    const arr = mrr * 12;
    
    // Revenue by plan
    const revenueByPlan = activeSubscriptions.reduce((acc, sub) => {
      const planName = sub.plan?.name || 'Unknown';
      let monthlyAmount = sub.amount.toNumber();
      if (sub.billingCycle === 'QUARTERLY') monthlyAmount = sub.amount.toNumber() / 3;
      else if (sub.billingCycle === 'HALF_YEARLY') monthlyAmount = sub.amount.toNumber() / 6;
      else if (sub.billingCycle === 'YEARLY') monthlyAmount = sub.amount.toNumber() / 12;
      acc[planName] = (acc[planName] || 0) + monthlyAmount;
      return acc;
    }, {} as Record<string, number>);
    
    // Churn calculation
    const subscriptions30DaysAgo = allSubscriptions.filter(s => 
      new Date(s.startDate) <= thirtyDaysAgo && 
      new Date(s.endDate) >= thirtyDaysAgo
    );
    const previousCount = subscriptions30DaysAgo.length;
    const currentCount = activeSubscriptions.length;
    const churnedCount = Math.max(0, previousCount - currentCount);
    const churnRate = previousCount > 0 ? (churnedCount / previousCount) * 100 : 0;
    
    // New subscriptions this month
    const newSubscriptionsThisMonth = allSubscriptions.filter(s => 
      s.createdAt >= startOfMonthIn(now)
    ).length;
    
    // Trial to paid conversion — cohort is every subscription that STARTED a
    // trial in the last 30 days (trialEndsAt implies it went through TRIAL at
    // some point), regardless of what status it's in today. Conversions are
    // the subset of that same cohort now ACTIVE. Using two differently-scoped
    // filters here previously produced a rate that wasn't a real percentage
    // of any single group.
    const trialCohort = allSubscriptions.filter(s =>
      s.trialEndsAt && new Date(s.createdAt) >= thirtyDaysAgo
    );
    const trialsLast30Days = trialCohort.length;
    const convertedFromTrial = trialCohort.filter(s => s.status === 'ACTIVE').length;
    const trialConversionRate = trialsLast30Days > 0 ? (convertedFromTrial / trialsLast30Days) * 100 : 0;
    
    // Failed payments, monthly revenue trend, active member count, and top
    // gyms are all independent of each other and of the SaaS math above —
    // run them concurrently rather than one round trip at a time.
    const [failedPayments, monthlyRevenueTrend, activeMembers, topGyms] = await Promise.all([
      // Failed payments this month
      prisma.paymentOrder.count({
        where: {
          status: 'FAILED',
          createdAt: { gte: startOfMonthIn(now) }
        }
      }),

      // Monthly platform revenue trend (last 6 months).
      // This is SaaS subscription revenue only — gym-collected member fees belong to
      // the gyms, not the platform, and mixing them in here would contradict the
      // MRR/ARR figures above (which correctly count subscriptions only).
      Promise.all(Array.from({ length: 6 }, async (_, index) => {
        const i = 5 - index;
        const startOfMonth = startOfMonthIn(now, i);
        const endOfMonth = endOfMonthIn(now, i);

        const monthSubscriptions = await prisma.gymSubscription.findMany({
          where: {
            createdAt: { gte: startOfMonth, lte: endOfMonth },
            status: { in: ['ACTIVE', 'PAST_DUE', 'EXPIRED', 'CANCELLED'] }
          },
          include: { plan: true }
        });

        // Normalize to a monthly figure the same way MRR/ARR above do — a raw
        // sum of sub.amount would spike 12x in whatever month a yearly plan
        // was sold, contradicting the MRR chart shown right next to this one.
        const subscriptionRevenue = monthSubscriptions.reduce((sum, sub) => {
          let monthlyAmount = sub.amount.toNumber();
          if (sub.billingCycle === 'QUARTERLY') monthlyAmount /= 3;
          else if (sub.billingCycle === 'HALF_YEARLY') monthlyAmount /= 6;
          else if (sub.billingCycle === 'YEARLY') monthlyAmount /= 12;
          return sum + monthlyAmount;
        }, 0);

        return {
          month: startOfMonth.toLocaleDateString('en-IN', { month: 'short', year: '2-digit', timeZone: APP_TIMEZONE }),
          total: subscriptionRevenue,
        };
      })),

      // Active members across all gyms
      prisma.memberDetails.count({ where: { status: 'ACTIVE' } }),

      // Top performing gyms by member count
      prisma.gym.findMany({
        where: { status: 'APPROVED' },
        include: {
          _count: { select: { members: true } },
          subscriptions: {
            where: { status: 'ACTIVE' },
            include: { plan: true },
            take: 1,
            orderBy: { createdAt: 'desc' }
          }
        },
        orderBy: { members: { _count: 'desc' } },
        take: 10
      }),
    ]);

    // ARPU - Average Revenue Per User (gym)
    const arpu = activeGyms > 0 ? mrr / activeGyms : 0;

    // CLTV - Customer Lifetime Value (simplified: ARPU / monthly churn rate).
    // Zero churn means an undefined (not zero) lifetime — null lets the UI
    // show "no churn yet" instead of a misleading ₹0.
    const monthlyChurnRate = churnRate / 100;
    const cltv = monthlyChurnRate > 0 ? arpu / monthlyChurnRate : null;

    // Gyms by status
    const gymsByStatus = {
      active: activeGyms,
      pending: pendingGyms,
      trial: trialSubscriptions.length,
      past_due: pastDueSubscriptions.length,
      expired: expiredSubscriptions.length,
    };

    const payload = {
      // Basic metrics
      totalGyms,
      activeGyms,
      pendingGyms,
      totalMembers,
      pendingMembers,
      totalStaff,
      totalTrainers,
      activeMembers,
      platformRevenue,

      // SaaS metrics
      mrr: Math.round(mrr * 100) / 100,
      arr: Math.round(arr * 100) / 100,
      arpu: Math.round(arpu * 100) / 100,
      cltv: cltv === null ? null : Math.round(cltv * 100) / 100,
      churnRate: Math.round(churnRate * 100) / 100,
      churnedCount,
      newSubscriptionsThisMonth,
      trialConversionRate: Math.round(trialConversionRate * 100) / 100,
      failedPayments,

      // Breakdowns
      revenueByPlan,
      gymsByStatus,
      monthlyRevenueTrend,
      topGyms: topGyms.map(g => ({
        id: g.id,
        name: g.name,
        city: g.city,
        memberCount: g._count.members,
        plan: g.subscriptions[0]?.plan?.name || 'None',
        subscriptionStatus: g.subscriptions[0]?.status || 'NONE'
      }))
    };

    if (isRedisAvailable() && redis) {
      redis.set(PLATFORM_ANALYTICS_CACHE_KEY, JSON.stringify(payload), 'EX', PLATFORM_ANALYTICS_CACHE_TTL_SECONDS).catch(() => {
        // Cache write is best-effort — never fail the request over it.
      });
    }

    res.json(payload);
  } catch (error) {
    console.error('Get platform analytics error:', error);
    res.status(500).json({ error: 'Failed to fetch analytics' });
  }
};

// Head counts for the admin home: total, joined in the last 30 days, and the
// 30 days before that so the dashboard can show a change.
export const getPlatformOverview = async (req: AuthRequest, res: Response) => {
  if (!requireSuperAdmin(req, res)) return;
  try {
    const DAY = 24 * 60 * 60 * 1000;
    const now = Date.now();
    const recent = { gte: new Date(now - 30 * DAY) };
    const before = { gte: new Date(now - 60 * DAY), lt: new Date(now - 30 * DAY) };

    const countUsers = (role: string) =>
      Promise.all([
        prisma.user.count({ where: { role } }),
        prisma.user.count({ where: { role, createdAt: recent } }),
        prisma.user.count({ where: { role, createdAt: before } }),
      ]);
    const [users, trainers, owners, gyms] = await Promise.all([
      countUsers('MEMBER'),
      countUsers('TRAINER'),
      countUsers('GYM_ADMIN'),
      Promise.all([
        prisma.gym.count(),
        prisma.gym.count({ where: { createdAt: recent } }),
        prisma.gym.count({ where: { createdAt: before } }),
      ]),
    ]);

    const shape = ([total, last30, prev30]: number[]) => ({ total, last30, prev30 });
    res.json({
      members: shape(users),
      trainers: shape(trainers),
      owners: shape(owners),
      gyms: shape(gyms),
    });
  } catch {
    res.status(500).json({ error: 'Failed to load overview' });
  }
};

// List all platform users
export const getUsers = async (req: AuthRequest, res: Response) => {
  if (!requireSuperAdmin(req, res)) return;
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        username: true,
        email: true,
        phone: true,
        role: true,
        isActive: true,
        createdAt: true,
        memberProfiles: { select: { status: true, gym: { select: { name: true } } }, orderBy: { joiningDate: 'desc' } },
        ownedGyms: { select: { name: true, isApproved: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    // memberDetails keeps the old one-gym shape (newest gym) for the admin table.
    res.json(users.map(({ memberProfiles, ...u }) => ({ ...u, memberDetails: memberProfiles[0] ?? null, memberProfiles })));
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch users' });
  }
};

// Suspend or activate a user account (Super Admin only)
export const setUserActive = async (req: AuthRequest, res: Response) => {
  if (!requireSuperAdmin(req, res)) return;
  try {
    const id = req.params.id as string;
    const { isActive } = req.body;

    if (typeof isActive !== 'boolean') {
      return res.status(400).json({ error: 'isActive must be a boolean' });
    }

    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (user.role === 'SUPER_ADMIN') {
      return res.status(400).json({ error: 'Cannot suspend a Super Admin account' });
    }
    if (user.id === req.user?.userId) {
      return res.status(400).json({ error: 'Cannot change your own account status' });
    }

    const updated = await prisma.user.update({
      where: { id },
      data: { isActive },
      select: { id: true, username: true, email: true, role: true, isActive: true },
    });

    await logAudit({
      action: isActive ? 'USER_ACTIVATED' : 'USER_SUSPENDED',
      entity: 'User',
      entityId: id,
      details: JSON.stringify({ username: user.username, email: user.email }),
      userId: req.user?.userId ?? null,
    });

    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update user status' });
  }
};

// Delete a user account (Super Admin only) — for removing fake/test/duplicate
// accounts. An account with money records (orders, fees, payslips) is kept for
// the books and only deactivated, with its sessions revoked. GYM_ADMIN accounts that still own a gym
// can't be deleted here: the owner→gym foreign key isn't cascading, and
// gym deletion already has its own dedicated flow (deleteGym) that handles
// the owner-account nuance correctly — route them there instead of
// duplicating that logic.
export const deleteUserAccount = async (req: AuthRequest, res: Response) => {
  if (!requireSuperAdmin(req, res)) return;
  try {
    const id = req.params.id as string;

    const user = await prisma.user.findUnique({
      where: { id },
      include: { ownedGyms: { select: { id: true } } },
    });
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (user.role === 'SUPER_ADMIN') {
      return res.status(400).json({ error: 'Cannot delete a Super Admin account' });
    }
    if (user.id === req.user?.userId) {
      return res.status(400).json({ error: 'Cannot delete your own account' });
    }
    if (user.ownedGyms.length > 0) {
      return res.status(400).json({ error: 'This user owns a gym — delete the gym instead, which handles the owner account correctly.' });
    }

    const [orders, fees, payslips] = await Promise.all([
      prisma.order.count({ where: { memberUserId: id } }),
      prisma.fee.count({ where: { member: { userId: id } } }),
      prisma.payslip.count({ where: { userId: id } }),
    ]);
    const keep = orders + fees + payslips > 0;
    if (keep) {
      await prisma.user.update({ where: { id }, data: { isActive: false, tokenVersion: { increment: 1 } } });
    } else {
      await prisma.user.delete({ where: { id } });
    }

    await logAudit({
      action: keep ? 'USER_DEACTIVATED' : 'USER_DELETED',
      entity: 'User',
      entityId: id,
      details: JSON.stringify({ username: user.username, email: user.email, role: user.role }),
      userId: req.user?.userId ?? null,
    });

    res.json({ message: keep ? 'User has payment records, so the account was deactivated instead' : 'User deleted' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete user' });
  }
};

// ---------------- CMS: FAQs ----------------
const auditAdmin = (req: AuthRequest, action: string, entity: string, entityId: string) =>
  logAudit({ action, entity, entityId, userId: req.user?.userId ?? null });

// Features switched on for one gym, on top of its plan.
export const setGymFeatures = async (req: AuthRequest, res: Response) => {
  if (!requireSuperAdmin(req, res)) return;
  const gymId = req.params.gymId as string;
  const { features } = req.body as { features: string[] };
  const gym = await prisma.gym.update({ where: { id: gymId }, data: { extraFeatures: features }, select: { id: true, extraFeatures: true } });
  clearSubscriptionCache(gymId);
  await logAudit({ action: 'GYM_FEATURES_UPDATED', entity: 'Gym', entityId: gymId, details: JSON.stringify({ features }), userId: req.user?.userId ?? null });
  res.json(gym);
};

export const getFaqs = async (_req: Request, res: Response) => {
  try {
    const faqs = await prisma.fAQ.findMany({ orderBy: { order: 'asc' } });
    res.json(faqs);
  } catch {
    res.status(500).json({ error: 'Failed to fetch FAQs' });
  }
};

export const createFaq = async (req: AuthRequest, res: Response) => {
  try {
    const { question, answer, category, isActive, order } = req.body;
    const faq = await prisma.fAQ.create({
      data: {
        question,
        answer,
        category: category ?? null,
        isActive: isActive ?? true,
        order: order ?? 0,
      },
    });
    await auditAdmin(req, 'FAQ_CREATED', 'FAQ', faq.id);
    res.status(201).json(faq);
  } catch {
    res.status(500).json({ error: 'Failed to create FAQ' });
  }
};

export const updateFaq = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string;
    const { question, answer, category, isActive, order } = req.body;
    const faq = await prisma.fAQ.update({
      where: { id },
      data: { question, answer, category, isActive, order },
    });
    await auditAdmin(req, 'FAQ_UPDATED', 'FAQ', id);
    res.json(faq);
  } catch {
    res.status(500).json({ error: 'Failed to update FAQ' });
  }
};

export const deleteFaq = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string;
    await prisma.fAQ.delete({ where: { id } });
    await auditAdmin(req, 'FAQ_DELETED', 'FAQ', id);
    res.json({ message: 'FAQ deleted' });
  } catch {
    res.status(500).json({ error: 'Failed to delete FAQ' });
  }
};

// ---------------- CMS: Testimonials ----------------
export const getTestimonials = async (_req: Request, res: Response) => {
  try {
    const testimonials = await prisma.testimonial.findMany({ orderBy: { createdAt: 'desc' } });
    res.json(testimonials);
  } catch {
    res.status(500).json({ error: 'Failed to fetch testimonials' });
  }
};

export const createTestimonial = async (req: AuthRequest, res: Response) => {
  try {
    const { name, role, content, imageUrl, gymName, rating, featured, isActive } = req.body;
    const testimonial = await prisma.testimonial.create({
      data: {
        name,
        role,
        content,
        imageUrl: imageUrl ?? null,
        gymName: gymName ?? null,
        rating: rating ?? 5,
        featured: featured ?? false,
        isActive: isActive ?? true,
      },
    });
    await auditAdmin(req, 'TESTIMONIAL_CREATED', 'Testimonial', testimonial.id);
    res.status(201).json(testimonial);
  } catch {
    res.status(500).json({ error: 'Failed to create testimonial' });
  }
};

export const updateTestimonial = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string;
    const { name, role, content, imageUrl, gymName, rating, featured, isActive } = req.body;
    const testimonial = await prisma.testimonial.update({
      where: { id },
      data: { name, role, content, imageUrl, gymName, rating, featured, isActive },
    });
    await auditAdmin(req, 'TESTIMONIAL_UPDATED', 'Testimonial', id);
    res.json(testimonial);
  } catch {
    res.status(500).json({ error: 'Failed to update testimonial' });
  }
};

export const deleteTestimonial = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string;
    await prisma.testimonial.delete({ where: { id } });
    await auditAdmin(req, 'TESTIMONIAL_DELETED', 'Testimonial', id);
    res.json({ message: 'Testimonial deleted' });
  } catch {
    res.status(500).json({ error: 'Failed to delete testimonial' });
  }
};

// ---------------- CMS: Site Content ----------------
export const getSiteContent = async (req: AuthRequest, res: Response) => {
  if (!requireSuperAdmin(req, res)) return;
  try {
    const entries = await prisma.siteContent.findMany({ orderBy: { key: 'asc' } });
    res.json(entries);
  } catch {
    res.status(500).json({ error: 'Failed to fetch site content' });
  }
};

export const createSiteContent = async (req: AuthRequest, res: Response) => {
  if (!requireSuperAdmin(req, res)) return;
  try {
    const { key, value, section, isActive } = req.body;
    const entry = await prisma.siteContent.create({
      data: {
        key,
        value: value ?? '',
        section: section ?? null,
        isActive: isActive ?? true,
        updatedBy: req.user?.userId ?? null,
      },
    });
    await auditAdmin(req, 'SITE_CONTENT_CREATED', 'SiteContent', entry.id);
    res.status(201).json(entry);
  } catch {
    res.status(500).json({ error: 'Failed to create site content' });
  }
};

export const updateSiteContent = async (req: AuthRequest, res: Response) => {
  if (!requireSuperAdmin(req, res)) return;
  try {
    const id = req.params.id as string;
    const { key, value, section, isActive } = req.body;
    const entry = await prisma.siteContent.update({
      where: { id },
      data: { key, value, section, isActive, updatedBy: req.user?.userId ?? null },
    });
    await auditAdmin(req, 'SITE_CONTENT_UPDATED', 'SiteContent', id);
    res.json(entry);
  } catch {
    res.status(500).json({ error: 'Failed to update site content' });
  }
};

export const deleteSiteContent = async (req: AuthRequest, res: Response) => {
  if (!requireSuperAdmin(req, res)) return;
  try {
    const id = req.params.id as string;
    await prisma.siteContent.delete({ where: { id } });
    await auditAdmin(req, 'SITE_CONTENT_DELETED', 'SiteContent', id);
    res.json({ message: 'Site content deleted' });
  } catch {
    res.status(500).json({ error: 'Failed to delete site content' });
  }
};

// ---------------- Support tickets (admin view) ----------------
export const getSupportTickets = async (_req: Request, res: Response) => {
  try {
    const tickets = await prisma.supportTicket.findMany({
      include: {
        user: { select: { username: true, email: true, role: true } },
        messages: { select: { id: true, body: true, fromTeam: true, createdAt: true }, orderBy: { createdAt: 'asc' } },
      },
      orderBy: { createdAt: 'desc' },
      take: 500,
    });
    res.json(tickets);
  } catch {
    res.status(500).json({ error: 'Failed to fetch support tickets' });
  }
};

export const updateSupportTicket = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string;
    const { status, priority } = req.body;
    const ticket = await prisma.supportTicket.update({
      where: { id },
      data: { status, priority },
    });
    await auditAdmin(req, 'SUPPORT_TICKET_UPDATED', 'SupportTicket', id);
    res.json(ticket);
  } catch {
    res.status(500).json({ error: 'Failed to update ticket' });
  }
};

// ---------------- Audit logs ----------------
export const getAuditLogs = async (req: AuthRequest, res: Response) => {
  if (!requireSuperAdmin(req, res)) return;
  try {
    const logs = await prisma.auditLog.findMany({
      include: { user: { select: { username: true, email: true } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    res.json(logs);
  } catch {
    res.status(500).json({ error: 'Failed to fetch audit logs' });
  }
};

// ---------------- Super Admin: gym profile editing ----------------
// Lets a Super Admin correct a gym's details (address, GST, images, facilities)
// directly, without needing the gym owner.
// Permanently delete a gym and all of its tenant-scoped data (members, staff,
// trainers, fees, bookings, subscriptions, etc. all cascade at the DB level).
// A gym with money records is suspended instead, so the books stay intact.
// The owner's account is preserved unless this was their only live gym, in
// which case it is deactivated the same way suspendGym does.
export const deleteGym = async (req: AuthRequest, res: Response) => {
  if (!requireSuperAdmin(req, res)) return;
  try {
    const gymId = req.params.gymId as string;

    const gym = await prisma.gym.findUnique({
      where: { id: gymId },
      include: {
        owner: { select: { id: true, username: true, email: true } },
        _count: {
          select: { members: true, staff: true, trainers: true, subscriptions: true, orders: true, ledgerEntries: true, fees: true, sales: true, invoices: true, payrollRecords: true },
        },
      },
    });
    if (!gym) return res.status(404).json({ error: 'Gym not found' });

    const { orders, ledgerEntries, fees, sales, invoices, payrollRecords } = gym._count;
    const keep = orders + ledgerEntries + fees + sales + invoices + payrollRecords > 0;
    if (keep) {
      await prisma.gym.update({ where: { id: gymId }, data: { isApproved: false, status: 'SUSPENDED' } });
    } else {
      await prisma.gym.delete({ where: { id: gymId } });
    }

    const remainingGyms = await prisma.gym.count({ where: { ownerId: gym.owner.id, status: { not: 'SUSPENDED' } } });
    if (remainingGyms === 0) {
      await prisma.user.update({
        where: { id: gym.owner.id },
        data: { isActive: false, tokenVersion: { increment: 1 } },
      });
    }

    await logAudit({
      action: keep ? 'GYM_SUSPENDED' : 'GYM_DELETED',
      entity: 'Gym',
      entityId: gymId,
      details: JSON.stringify({
        name: gym.name,
        city: gym.city,
        ownerEmail: gym.owner.email,
        memberCount: gym._count.members,
        staffCount: gym._count.staff,
        trainerCount: gym._count.trainers,
      }),
      userId: req.user?.userId ?? null,
    });

    res.json({
      message: keep
        ? 'Gym has payment records, so it was suspended and hidden instead of deleted'
        : 'Gym and all associated data deleted permanently',
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete gym' });
  }
};

export const updateGymProfile = async (req: AuthRequest, res: Response) => {
  if (!requireSuperAdmin(req, res)) return;
  try {
    const gymId = req.params.gymId as string;
    const { name, address, city, state, location, gstNumber, logoUrl, imageUrl, facilities } = req.body;

    const existing = await prisma.gym.findUnique({ where: { id: gymId } });
    if (!existing) return res.status(404).json({ error: 'Gym not found' });

    const gym = await prisma.gym.update({
      where: { id: gymId },
      data: {
        ...(name !== undefined ? { name } : {}),
        ...(address !== undefined ? { address } : {}),
        ...(city !== undefined ? { city } : {}),
        ...(state !== undefined ? { state } : {}),
        ...(location !== undefined ? { location } : {}),
        ...(gstNumber !== undefined ? { gstNumber } : {}),
        ...(logoUrl !== undefined ? { logoUrl } : {}),
        ...(imageUrl !== undefined ? { imageUrl } : {}),
        ...(facilities !== undefined ? { facilities } : {}),
      },
    });

    await logAudit({
      action: 'GYM_UPDATED',
      entity: 'Gym',
      entityId: gymId,
      details: JSON.stringify({ name: gym.name }),
      userId: req.user?.userId ?? null,
    });

    res.json(gym);
  } catch {
    res.status(500).json({ error: 'Failed to update gym' });
  }
};

// ---------------- Super Admin: payments across all gyms ----------------
// Global fee ledger so the platform can see (and issue receipts for) every
// payment on the system.
export const getAllFees = async (req: AuthRequest, res: Response) => {
  if (!requireSuperAdmin(req, res)) return;
  try {
    const { status, gymId } = req.query as { status?: string; gymId?: string };
    const fees = await prisma.fee.findMany({
      where: {
        ...(status ? { status } : {}),
        ...(gymId ? { gymId } : {}),
      },
      include: {
        member: { include: { user: { select: { username: true, email: true } } } },
        gym: { select: { id: true, name: true, gstNumber: true } },
      },
      orderBy: { dueDate: 'desc' },
      take: 500,
    });
    res.json(fees);
  } catch {
    res.status(500).json({ error: 'Failed to fetch fees' });
  }
};

// Super Admin: view platform contact-form messages.
export const getPlatformMessages = async (req: AuthRequest, res: Response) => {
  if (!requireSuperAdmin(req, res)) return;
  try {
    const messages = await prisma.platformMessage.findMany({
      orderBy: { createdAt: 'desc' },
      take: 500,
    });
    res.json(messages);
  } catch {
    res.status(500).json({ error: 'Failed to fetch messages' });
  }
};

// Super Admin: mark a platform message as read / archived.
export const updatePlatformMessage = async (req: AuthRequest, res: Response) => {
  if (!requireSuperAdmin(req, res)) return;
  try {
    const id = req.params.id as string;
    const { status } = req.body as { status?: string };
    if (!status || !['NEW', 'READ', 'ARCHIVED'].includes(status)) {
      return res.status(400).json({ error: 'Invalid message status' });
    }

    const message = await prisma.platformMessage.findUnique({ where: { id } });
    if (!message) return res.status(404).json({ error: 'Message not found' });

    const updated = await prisma.platformMessage.update({ where: { id }, data: { status } });
    await auditAdmin(req, 'PLATFORM_MESSAGE_UPDATED', 'PlatformMessage', id);
    res.json(updated);
  } catch {
    res.status(500).json({ error: 'Failed to update message' });
  }
};

export const getApprovals = async (req: AuthRequest, res: Response) => {
  const status = typeof req.query.status === 'string' ? req.query.status : 'PENDING_REVIEW';
  const requests = await prisma.approvalRequest.findMany({
    where: { status },
    orderBy: { submittedAt: 'asc' },
    take: 100,
    include: {
      gym: { select: { name: true, city: true } },
      requester: { select: { username: true, email: true } },
      documents: { select: { document: { select: { id: true, kind: true, mime: true, sizeBytes: true } } } },
    },
  });
  res.json(requests);
};

export const decideApproval = async (req: AuthRequest, res: Response) => {
  try {
    const request = await decideRequest(req.params.id as string, req.body.decision, req.user!.userId, req.body.note);
    await logAudit({
      action: `APPROVAL_${request.status}`,
      entity: 'ApprovalRequest',
      entityId: request.id,
      details: JSON.stringify({ ref: request.ref, note: req.body.note ?? null }),
      userId: req.user!.userId,
      ipAddress: req.ip ?? null,
    });
    res.json(request);
  } catch (err) {
    if (err instanceof ApprovalError) return res.status(err.status).json({ error: err.message, code: err.code });
    throw err;
  }
};

export const replyToSupportTicket = async (req: AuthRequest, res: Response) => {
  if (!requireSuperAdmin(req, res)) return;
  const id = req.params.id as string;
  const body = req.body.body as string;
  const ticket = await prisma.supportTicket.findUnique({ where: { id }, include: { user: { select: { id: true, email: true } } } });
  if (!ticket) return res.status(404).json({ error: 'Ticket not found' });
  const [message] = await prisma.$transaction([
    prisma.ticketMessage.create({ data: { ticketId: id, userId: req.user!.userId, body, fromTeam: true }, select: { id: true, body: true, fromTeam: true, createdAt: true } }),
    prisma.supportTicket.update({ where: { id }, data: { status: 'IN_PROGRESS' } }),
  ]);
  await createNotification({ userId: ticket.user.id, type: 'INFO', title: 'Support replied', message: `Re: ${ticket.subject}. ${body.slice(0, 140)}`, link: '/help' });
  await enqueueJob('EMAIL', { to: ticket.user.email, ...ticketReplyEmail(ticket.subject, body) });
  await auditAdmin(req, 'SUPPORT_TICKET_REPLIED', 'SupportTicket', id);
  res.status(201).json(message);
};

// ---------------- Bookings across every gym ----------------
export const getAllBookings = async (req: AuthRequest, res: Response) => {
  if (!requireSuperAdmin(req, res)) return;
  const gymId = typeof req.query.gymId === 'string' && req.query.gymId ? req.query.gymId : undefined;
  const [sessions, classes] = await Promise.all([
    prisma.booking.findMany({
      where: gymId ? { gymId } : {},
      select: { id: true, date: true, time: true, status: true, createdAt: true, user: { select: { username: true } }, trainer: { select: { username: true } }, gym: { select: { id: true, name: true } } },
      orderBy: [{ date: 'desc' }, { time: 'desc' }],
      take: 500,
    }),
    prisma.classBooking.findMany({
      where: gymId ? { gymClass: { gymId } } : {},
      select: { id: true, status: true, createdAt: true, member: { select: { user: { select: { username: true } } } }, gymClass: { select: { name: true, dayOfWeek: true, startTime: true, gym: { select: { id: true, name: true } } } } },
      orderBy: { createdAt: 'desc' },
      take: 500,
    }),
  ]);
  res.json([
    ...sessions.map((b) => ({ id: b.id, kind: 'SESSION', member: b.user.username, what: `With ${b.trainer.username}`, when: `${b.date} ${b.time}`, status: b.status, gym: b.gym, createdAt: b.createdAt })),
    ...classes.map((b) => ({
      id: b.id,
      kind: 'CLASS',
      member: b.member.user.username,
      what: b.gymClass.name,
      when: [b.gymClass.dayOfWeek, b.gymClass.startTime].filter(Boolean).join(' '),
      status: b.status,
      gym: b.gymClass.gym,
      createdAt: b.createdAt,
    })),
  ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()));
};

// ---------------- Commission on plans sold online ----------------
export const getCommission = async (req: AuthRequest, res: Response) => {
  if (!requireSuperAdmin(req, res)) return;
  const rules = await prisma.commissionRule.findMany({ include: { gym: { select: { id: true, name: true } } }, orderBy: { createdAt: 'asc' } });
  const standard = rules.find((r) => r.gymId === null);
  res.json({
    defaultPercent: (standard?.percentBps ?? DEFAULT_COMMISSION_BPS) / 100,
    gyms: rules.flatMap((r) => (r.gym ? [{ gymId: r.gym.id, name: r.gym.name, percent: r.percentBps / 100 }] : [])),
  });
};

// Applies to orders placed from now on; an order keeps the rate it was made with.
export const setCommission = async (req: AuthRequest, res: Response) => {
  if (!requireSuperAdmin(req, res)) return;
  const { gymId, percent } = req.body as { gymId: string | null; percent: number };
  const percentBps = Math.round(percent * 100);
  if (gymId) {
    if (!(await prisma.gym.count({ where: { id: gymId } }))) return res.status(404).json({ error: 'Gym not found' });
    await prisma.commissionRule.upsert({ where: { gymId }, create: { gymId, percentBps }, update: { percentBps } });
  } else {
    // NULLs are never equal to the unique index, so the standard row is found by hand.
    const { count } = await prisma.commissionRule.updateMany({ where: { gymId: null }, data: { percentBps } });
    if (!count) await prisma.commissionRule.create({ data: { gymId: null, percentBps } });
  }
  await auditAdmin(req, 'COMMISSION_CHANGED', 'CommissionRule', gymId ?? 'standard');
  return getCommission(req, res);
};

export const removeGymCommission = async (req: AuthRequest, res: Response) => {
  if (!requireSuperAdmin(req, res)) return;
  const gymId = req.params.gymId as string;
  await prisma.commissionRule.deleteMany({ where: { gymId } });
  await auditAdmin(req, 'COMMISSION_RESET', 'CommissionRule', gymId);
  return getCommission(req, res);
};
