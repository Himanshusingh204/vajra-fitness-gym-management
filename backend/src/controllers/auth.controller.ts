import { Request, Response } from 'express';
import argon2 from 'argon2';
import { Prisma } from '@prisma/client';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { prisma } from '../utils/prisma';
import { AuthRequest } from '../middlewares/auth.middleware';
import { JWT_SECRET, FRONTEND_URL } from '../utils/env';
import { generateSecureToken, hashToken, TOKEN_TTL } from '../utils/tokens';
import { findMemberProfile, requestedGymId } from '../utils/tenant';
import { findDuplicateGym } from '../utils/duplicateGym';
import { isLocked, registerFailure, clearFailures } from '../utils/bruteForce';
import { createNotification } from '../services/notification.service';
import { generateRefreshToken, rotateRefreshToken, revokeRefreshToken, revokeAllUserTokens } from '../services/refreshToken.service';
import { findOpenEmailChange, submitEmailChange } from '../services/approval.service';
import { startAutomaticTrial } from '../services/subscription.service';
import { deleteFile } from '../services/storage.service';
import { emailEnabled, sendPasswordResetEmail } from '../utils/email';
import { verifyPassword } from '../utils/password';
import { checkSecondStep, markEmailVerified, sendEmailVerification } from '../services/security.service';
import { logger } from '../utils/logger';

// Brute-force lockout (Redis-backed when available, in-memory fallback).
// see utils/bruteForce.ts for the shared cross-instance implementation.
const issueAccessToken = (user: { id: string; role: string; tokenVersion: number }) =>
  jwt.sign({ userId: user.id, role: user.role, tokenVersion: user.tokenVersion }, JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: '15m',
  });

// Without "remember me" the refresh cookie has no maxAge, so the browser drops
// it on close. The sessionOnly marker tells /refresh to keep it that way.
const setRefreshCookie = (res: Response, refreshToken: string, persistent: boolean) => {
  const options = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict' as const };
  res.cookie('refreshToken', refreshToken, persistent ? { ...options, maxAge: 7 * 24 * 60 * 60 * 1000 } : options);
  if (persistent) res.clearCookie('sessionOnly');
  else res.cookie('sessionOnly', '1', options);
};

// The mobile app has no cookie jar, so it identifies itself with this header
// and keeps the refresh token in secure storage instead.
const isMobileClient = (req: Request) => req.get('x-client')?.toLowerCase() === 'mobile';

// Web gets the refresh token as an httpOnly cookie, mobile gets it in the body.
// Spread the result into the JSON response.
const handOverRefreshToken = (req: Request, res: Response, refreshToken: string, persistent = true) => {
  if (isMobileClient(req)) return { refreshToken };
  setRefreshCookie(res, refreshToken, persistent);
  return {};
};

const readRefreshToken = (req: Request): string | undefined => {
  const raw = isMobileClient(req) ? req.body?.refreshToken : req.cookies?.refreshToken;
  return typeof raw === 'string' && raw.length > 0 && raw.length <= 256 ? raw : undefined;
};

// Allowed browser origins for cookie-bearing requests (defense-in-depth for CSRF
// on top of SameSite=Strict). Requests without an Origin/Referer header
// (curl, mobile apps using the Authorization header) are unaffected.
const allowedCookieOrigins = Array.from(
  new Set([
    FRONTEND_URL,
    ...(process.env.CORS_ORIGINS ? process.env.CORS_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean) : []),
    'http://localhost:5173',
    'http://localhost:5174',
    'http://localhost:4173',
    'http://127.0.0.1:5173',
    'http://127.0.0.1:5174',
    'http://127.0.0.1:4173',
  ]),
);

const hasAllowedOrigin = (req: Request): boolean => {
  const origin = req.headers.origin || req.headers.referer;
  if (!origin) return true; // no browser context (curl/mobile) → skip
  const allowedHosts = allowedCookieOrigins
    .map((u) => {
      try {
        return new URL(u).host;
      } catch {
        return null;
      }
    })
    .filter((h): h is string => h !== null);
  try {
    const originUrl = new URL(origin);
    const originHost = originUrl.host;
    const reqHost = req.headers.host;
    // Same-origin deployments (including Vercel) are safe without adding an
    // unbounded hosting-provider wildcard to the cookie allowlist.
    if (originHost === reqHost) return true;
    return allowedHosts.includes(originHost);
  } catch {
    return false;
  }
};

const HANDLE_TAKEN = { error: 'This username is taken', issues: [{ path: 'handle', message: 'This username is taken. Try another.' }] };
const handleTaken = async (handle?: string) =>
  !!handle && !!(await prisma.userProfile.findUnique({ where: { handle }, select: { userId: true } }));

export const registerVendor = async (req: Request, res: Response) => {
  try {
    const { username, handle, email, password, gymName, address, city, state, location, gstNumber, phone } = req.body;

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) return res.status(409).json({ error: 'An account with this email already exists' });
    if (await handleTaken(handle)) return res.status(409).json(HANDLE_TAKEN);

    const duplicate = await findDuplicateGym({ name: gymName, city, phone, gstNumber });
    if (duplicate) return res.status(409).json({ error: duplicate.message });

    const hashedPassword = await argon2.hash(password);

    const vendor = await prisma.user.create({
      data: {
        username,
        email,
        password: hashedPassword,
        role: 'GYM_ADMIN',
        phone,
        ...(handle ? { profile: { create: { handle } } } : {}),
        ownedGyms: {
          create: {
            name: gymName,
            address,
            city,
            state,
            location,
            gstNumber,
            isApproved: false,
            // The owner finishes the application (/partner/apply) and submits it for review.
            status: 'DRAFT',
          },
        },
      },
      include: { ownedGyms: { select: { id: true } } },
    });

    const gym = vendor.ownedGyms[0];
    if (gym) await startAutomaticTrial(gym.id);
    await sendEmailVerification(vendor);

    const refreshRaw = await generateRefreshToken(vendor.id);

    res.status(201).json({
      message: 'Account created. Finish your gym application to send it for review.',
      token: issueAccessToken(vendor),
      ...handOverRefreshToken(req, res, refreshRaw),
      user: { id: vendor.id, username: vendor.username, email: vendor.email, role: vendor.role },
    });
  } catch (error: any) {
    // Two sign-ups with one email at the same moment both pass the check above; the unique index stops the second.
    if (error?.code === 'P2002') return res.status(409).json({ error: 'An account with this email already exists' });
    logger.errorWith('vendor registration failed', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const registerMember = async (req: Request, res: Response) => {
  try {
    const { username, handle, email, password, phone, gymId, planId, preferredPaymentMethod, referralCode } = req.body;

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) return res.status(409).json({ error: 'An account with this email already exists' });
    if (await handleTaken(handle)) return res.status(409).json(HANDLE_TAKEN);

    // Gym selection is optional at signup — a member can create an account
    // and pick a gym later from their dashboard (see enrollMember).
    let gym: Awaited<ReturnType<typeof prisma.gym.findUnique>> = null;
    if (gymId) {
      gym = await prisma.gym.findUnique({ where: { id: gymId } });
      if (!gym) return res.status(404).json({ error: 'Gym not found' });
      if (gym.status !== 'APPROVED') return res.status(403).json({ error: 'Membership registration is closed at this gym' });

      if (planId) {
        const plan = await prisma.membershipPlan.findUnique({ where: { id: planId } });
        if (!plan) return res.status(404).json({ error: 'Membership plan not found' });
        if (plan.gymId !== gym.id) return res.status(400).json({ error: 'Plan does not belong to the selected gym' });
      }
    }

    const hashedPassword = await argon2.hash(password);

    const member = await prisma.user.create({
      data: {
        username,
        email,
        password: hashedPassword,
        role: 'MEMBER',
        phone,
        ...(handle ? { profile: { create: { handle } } } : {}),
        ...(gym
          ? {
              memberProfiles: {
                create: {
                  gymId: gym.id,
                  planId: planId || undefined,
                  status: 'PENDING', // Self-registration requires gym-admin approval
                  preferredPaymentMethod: preferredPaymentMethod || null,
                },
              },
            }
          : {}),
      },
    });

    const refreshRaw = await generateRefreshToken(member.id);
    await sendEmailVerification(member);

    if (gym && referralCode) {
      // The account already exists, so a failed referral credit must not turn into a failed signup.
      try {
        // Only credit a code that belongs to a member of the same gym.
        const referrer = await prisma.memberDetails.findFirst({
          where: { referralCode, gymId: gym.id },
          select: { userId: true },
        });
        if (referrer && referrer.userId !== member.id) {
          await prisma.referral.create({
            data: { gymId: gym.id, referrerUserId: referrer.userId, referredUserId: member.id, referralCode },
          });
        }
      } catch (err) {
        logger.errorWith('referral credit failed', err);
      }
    }

    if (gym) {
      await createNotification({
        userId: gym.ownerId,
        type: 'INFO',
        title: 'New member registration',
        message: `${username} registered to join ${gym.name}. Review their membership request.`,
        link: '/admin/gym',
      });
    }

    res.status(201).json({
      message: gym
        ? 'Member registered successfully, pending gym approval.'
        : 'Account created. Browse gyms any time to send a membership request.',
      token: issueAccessToken(member),
      ...handOverRefreshToken(req, res, refreshRaw),
      user: { id: member.id, username: member.username, email: member.email, role: member.role },
    });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Trainer self-signup. The account works straight away but stays PENDING (no
// access to gym data) until the gym admin approves it from staff management.
export const registerTrainer = async (req: Request, res: Response) => {
  try {
    const { username, handle, email, password, phone, gymId, specialization, experienceYears, city, bio } = req.body;

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) return res.status(409).json({ error: 'An account with this email already exists' });
    if (await handleTaken(handle)) return res.status(409).json(HANDLE_TAKEN);

    const gym = await prisma.gym.findUnique({ where: { id: gymId }, select: { id: true, name: true, ownerId: true, status: true } });
    if (!gym) return res.status(404).json({ error: 'Gym not found' });
    if (gym.status !== 'APPROVED') return res.status(403).json({ error: 'This gym is not accepting trainer applications yet' });

    const hashedPassword = await argon2.hash(password);

    const trainer = await prisma.user.create({
      data: {
        username,
        email,
        password: hashedPassword,
        role: 'TRAINER',
        phone,
        ...(handle ? { profile: { create: { handle } } } : {}),
        trainerDetails: {
          create: {
            gymId: gym.id,
            status: 'PENDING',
            specialization: specialization || null,
            experienceYears: experienceYears ?? null,
            city: city || null,
            bio: bio || null,
          },
        },
      },
    });

    const refreshRaw = await generateRefreshToken(trainer.id);
    await sendEmailVerification(trainer);

    await createNotification({
      userId: gym.ownerId,
      type: 'INFO',
      title: 'New trainer application',
      message: `${username} applied to join ${gym.name} as a trainer. Review the application in staff management.`,
      link: '/admin/gym',
    });

    res.status(201).json({
      message: 'Application sent. The gym will review it soon.',
      token: issueAccessToken(trainer),
      ...handOverRefreshToken(req, res, refreshRaw),
      user: { id: trainer.id, username: trainer.username, email: trainer.email, role: trainer.role },
      trainerStatus: 'PENDING',
    });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
};

// A trainer invited by the gym owner sets a password and is active straight away.
export const acceptInvite = async (req: Request, res: Response) => {
  try {
    const { token, name, password } = req.body as { token: string; name: string; password: string };
    const invite = await prisma.trainerInvite.findUnique({ where: { tokenHash: hashToken(token) } });
    if (!invite || invite.status !== 'PENDING' || invite.expiresAt.getTime() < Date.now()) {
      return res.status(400).json({ error: 'This invitation is invalid or has expired' });
    }
    if (await prisma.user.findUnique({ where: { email: invite.email } })) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    const trainer = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          username: name,
          email: invite.email,
          password: await argon2.hash(password),
          role: 'TRAINER',
          trainerDetails: { create: { gymId: invite.gymId, status: 'ACTIVE' } },
        },
      });
      await tx.trainerInvite.update({ where: { id: invite.id }, data: { status: 'ACCEPTED', acceptedAt: new Date() } });
      return user;
    });

    const refreshRaw = await generateRefreshToken(trainer.id);
    // The invite link was emailed, so opening it proves the address.
    await markEmailVerified(trainer.id);
    res.status(201).json({
      message: 'Welcome to the team.',
      token: issueAccessToken(trainer),
      ...handOverRefreshToken(req, res, refreshRaw),
      user: { id: trainer.id, username: trainer.username, email: trainer.email, role: trainer.role },
      trainerStatus: 'ACTIVE',
    });
  } catch {
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const login = async (req: Request, res: Response) => {
  try {
    const { email, password, rememberMe, code } = req.body as { email: string; password: string; rememberMe?: boolean; code?: string };
    const user = email.includes('@')
      ? await prisma.user.findUnique({ where: { email } })
      : await prisma.user.findFirst({ where: { profile: { handle: email } } });
    // One lock per account, whichever way it is named.
    const lockKey = user?.email ?? email;

    const remainingLock = await isLocked(lockKey);
    if (remainingLock > 0) {
      return res.status(429).json({ error: 'Too many failed attempts. Try again in a few minutes.' });
    }

    const isMatch = user ? await verifyPassword(password, user.password).catch(() => false) : false;

    if (!user || !isMatch) {
      await registerFailure(lockKey);
      return res.status(400).json({ error: 'Invalid credentials' });
    }

    if (user.isActive === false) {
      return res.status(403).json({ error: 'Account suspended. Contact support.' });
    }

    const security = await prisma.userSecurity.findUnique({ where: { userId: user.id }, select: { totpEnabledAt: true } });
    if (security?.totpEnabledAt) {
      if (!code) return res.status(403).json({ error: 'Enter the code from your authenticator app', code: 'TWO_FACTOR_REQUIRED' });
      if (!(await checkSecondStep(user.id, code))) {
        await registerFailure(lockKey);
        return res.status(403).json({ error: 'That code is not right. Try the newest one.', code: 'TWO_FACTOR_INVALID' });
      }
    }
    await clearFailures(lockKey);

    // Migrate legacy bcrypt hashes to argon2 on successful login
    if (user.password.startsWith('$2')) {
      const hashed = await argon2.hash(password);
      await prisma.user.update({ where: { id: user.id }, data: { password: hashed } });
    }

    const refreshRaw = await generateRefreshToken(user.id);

    res.json({
      message: 'Logged in successfully',
      token: issueAccessToken(user),
      ...handOverRefreshToken(req, res, refreshRaw, rememberMe !== false),
      user:{ id: user.id, username: user.username, email: user.email, role: user.role },
    });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const logout = async (req: Request, res: Response) => {
  try {
    const refreshToken = readRefreshToken(req);
    if (refreshToken) {
      await revokeRefreshToken(refreshToken).catch(() => {});
    }
  } catch {
    /* logout must never fail the request */
  }
  res.clearCookie('refreshToken');
  res.clearCookie('sessionOnly');
  res.json({ message: 'Logged out successfully' });
};

export const refresh = async (req: Request, res: Response) => {
  try {
    if (!hasAllowedOrigin(req)) {
      return res.status(403).json({ error: 'Cross-origin refresh denied' });
    }

    const refreshToken = readRefreshToken(req);
    if (!refreshToken) return res.status(401).json({ error: 'No refresh token' });

    const result = await rotateRefreshToken(refreshToken);
    if (!result.ok) {
      if (!isMobileClient(req)) res.clearCookie('refreshToken');
      const reason = (result as any).reason;
      return res.status(401).json({ error: reason === 'reuse' ? 'Session reuse detected. Please log in again.' : 'Session expired. Please log in again.' });
    }

    const user = await prisma.user.findUnique({ where: { id: result.userId } });
    if (!user) return res.status(401).json({ error: 'Invalid user' });
    if (user.isActive === false) return res.status(403).json({ error: 'Account suspended. Contact support.' });

    res.json({ token: issueAccessToken(user), ...handOverRefreshToken(req, res, result.raw, !req.cookies?.sessionOnly) });
  } catch (error) {
    res.status(401).json({ error: 'Invalid refresh token' });
  }
};

export const changePassword = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const { currentPassword, newPassword } = req.body as { currentPassword: string; newPassword: string };

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const isMatch = await verifyPassword(currentPassword, user.password).catch(() => false);
    if (!isMatch) return res.status(400).json({ error: 'Current password is incorrect' });

    if (user.password.startsWith('$2')) {
      const matchesNew = await bcrypt.compare(newPassword, user.password).catch(() => false);
      if (matchesNew) {
        return res.status(400).json({ error: 'New password must be different from the current password' });
      }
    } else {
      const matchesNew = await argon2.verify(user.password, newPassword).catch(() => false);
      if (matchesNew) {
        return res.status(400).json({ error: 'New password must be different from the current password' });
      }
    }

    const hashed = await argon2.hash(newPassword);
    await prisma.user.update({
      where: { id: userId },
      data: { password: hashed, tokenVersion: { increment: 1 } },
    });
    await revokeAllUserTokens(userId);

    res.clearCookie('refreshToken');
    res.json({ message: 'Password changed successfully. Please log in again.' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to change password' });
  }
};

// Closes the caller's own account. Fees, orders and attendance belong to the
// gym's books, so the row stays but everything that identifies the person goes.
export const deleteAccount = async (req: AuthRequest, res: Response) => {
  const userId = req.user!.userId;
  const user = await prisma.user.findUnique({ where: { id: userId }, include: { ownedGyms: { select: { id: true } } } });
  if (!user) return res.status(404).json({ error: 'User not found' });
  if (!(await verifyPassword(req.body.password, user.password).catch(() => false))) {
    return res.status(400).json({ error: 'Password is incorrect' });
  }
  if (user.role === 'SUPER_ADMIN') return res.status(403).json({ error: 'Platform admin accounts cannot be closed here' });

  // Members and staff depend on an owner's gym, so our team closes it by hand.
  if (user.ownedGyms.length > 0) {
    const subject = 'Account deletion request';
    const open = await prisma.supportTicket.count({ where: { userId, subject, status: 'OPEN' } });
    if (!open) {
      await prisma.supportTicket.create({
        data: { userId, subject, category: 'GENERAL', priority: 'HIGH', message: 'The owner asked to close this account and its gym.' },
      });
    }
    return res.status(202).json({ status: 'REQUESTED', message: 'We have your request. Our team will contact you before closing your gym and account.' });
  }

  const files = await prisma.document.findMany({ where: { ownerUserId: userId, status: { not: 'DELETED' } }, select: { storageKey: true } });
  const today = new Date().toISOString().slice(0, 10);
  await prisma.$transaction([
    prisma.booking.updateMany({
      where: { OR: [{ userId }, { trainerId: userId }], status: { in: ['PENDING', 'CONFIRMED'] }, date: { gte: today } },
      data: { status: 'CANCELLED' },
    }),
    prisma.memberDetails.updateMany({
      where: { userId },
      data: { status: 'INACTIVE', gender: null, dateOfBirth: null, address: null, emergencyContact: null },
    }),
    prisma.trainerDetails.updateMany({ where: { userId }, data: { status: 'SUSPENDED', bio: null, city: null } }),
    prisma.notification.deleteMany({ where: { userId } }),
    prisma.pushToken.deleteMany({ where: { userId } }),
    prisma.gymReview.deleteMany({ where: { userId } }),
    prisma.savedGym.deleteMany({ where: { userId } }),
    prisma.userProfile.deleteMany({ where: { userId } }),
    prisma.userSecurity.deleteMany({ where: { userId } }),
    prisma.ticketMessage.updateMany({ where: { userId }, data: { userId: null } }),
    prisma.approvalRequest.deleteMany({ where: { requesterId: userId, type: 'ACCOUNT_EMAIL_CHANGE' } }),
    prisma.progressLog.deleteMany({ where: { userId } }),
    prisma.dailyLog.deleteMany({ where: { userId } }),
    prisma.nutritionPlan.deleteMany({ where: { userId } }),
    prisma.refreshToken.deleteMany({ where: { userId } }),
    prisma.passwordResetToken.deleteMany({ where: { userId } }),
    prisma.activationToken.deleteMany({ where: { userId } }),
    prisma.document.updateMany({ where: { ownerUserId: userId }, data: { status: 'DELETED' } }),
    prisma.user.update({
      where: { id: userId },
      data: {
        username: 'Deleted user',
        email: `deleted-${userId}@deleted.invalid`,
        phone: null,
        password: await argon2.hash(generateSecureToken(24)),
        isActive: false,
        tokenVersion: { increment: 1 },
      },
    }),
  ]);
  await Promise.all(files.map((f) => deleteFile(f.storageKey).catch((err) => logger.errorWith('could not remove a deleted account\'s file', err))));

  res.clearCookie('refreshToken');
  res.clearCookie('sessionOnly');
  res.json({ status: 'DELETED', message: 'Your account has been deleted.' });
};

// Returns the currently authenticated user with role-specific details.
export const me = async (req: AuthRequest, res: Response) => {
  const userId = req.user?.userId;
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });

  try {
    // memberDetails is the member's row at one gym (see findMemberProfile); /members/my-gyms lists them all.
    const member = await findMemberProfile(userId, requestedGymId(req));
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        email: true,
        phone: true,
        role: true,
        isActive: true,
        createdAt: true,
        memberProfiles: {
          where: { id: member?.id ?? '' },
          include: {
            gym: { select: { id: true, name: true, city: true, state: true, location: true } },
            membershipPlan: true,
            memberships: { orderBy: { endDate: 'desc' }, take: 1 },
          },
        },
        trainerDetails: { include: { gym: { select: { id: true, name: true } } } },
        staffDetails: { include: { gym: { select: { id: true, name: true } } } },
        ownedGyms: { select: { id: true, name: true, isApproved: true } },
      },
    });
    if (!user) return res.status(404).json({ error: 'User not found' });
    const { memberProfiles, ...rest } = user;
    const body = { ...rest, memberDetails: memberProfiles[0] ?? null };
    res.json(user.role === 'TRAINER' ? { ...body, trainerStatus: user.trainerDetails?.status ?? 'ACTIVE' } : body);
  } catch {
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
};

const profileSelect = {
  id: true,
  username: true,
  email: true,
  phone: true,
  role: true,
  isActive: true,
  createdAt: true,
  trainerDetails: { select: { status: true, specialization: true, bio: true, city: true, experienceYears: true, gym: { select: { id: true, name: true } } } },
  profile: {
    select: { handle: true, gender: true, dateOfBirth: true },
  },
  staffDetails: { select: { gym: { select: { id: true, name: true } } } },
  ownedGyms: { select: { id: true, name: true }, take: 1 },
  security: { select: { emailVerifiedAt: true } },
} as const;

const findProfile = async (userId: string, gymId?: string) => {
  const member = await findMemberProfile(userId, gymId);
  return prisma.user.findUnique({
    where: { id: userId },
    select: { ...profileSelect, memberProfiles: { where: { id: member?.id ?? '' }, select: { gym: { select: { id: true, name: true } } } } },
  });
};

type ProfileRow = NonNullable<Awaited<ReturnType<typeof findProfile>>>;

const toProfile = (user: ProfileRow) => {
  const { memberProfiles, trainerDetails, staffDetails, ownedGyms, profile, security, ...base } = user;
  const gym = ownedGyms[0] ?? memberProfiles[0]?.gym ?? trainerDetails?.gym ?? staffDetails?.gym ?? null;
  return {
    ...base,
    gym,
    emailVerified: !!security?.emailVerifiedAt,
    canVerifyEmail: emailEnabled(),
    handle: profile?.handle ?? null,
    personal: profile && { gender: profile.gender, dateOfBirth: profile.dateOfBirth?.toISOString().slice(0, 10) ?? null },
    ...(user.role === 'TRAINER'
      ? {
          trainerStatus: trainerDetails?.status ?? 'ACTIVE',
          trainer: trainerDetails && {
            specialization: trainerDetails.specialization,
            bio: trainerDetails.bio,
            city: trainerDetails.city,
            experienceYears: trainerDetails.experienceYears,
          },
        }
      : {}),
  };
};

export const getProfile = async (req: AuthRequest, res: Response) => {
  const userId = req.user?.userId;
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });

  try {
    const [user, emailChange] = await Promise.all([findProfile(userId, requestedGymId(req)), findOpenEmailChange(userId)]);
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ ...toProfile(user), pendingEmail: (emailChange?.proposedValue as { email: string } | undefined)?.email ?? null });
  } catch {
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
};

export const updateProfile = async (req: AuthRequest, res: Response) => {
  const userId = req.user?.userId;
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });

  try {
    const { username, handle, phone, personal, trainer } = req.body as {
      username?: string;
      handle?: string;
      phone?: string | null;
      personal?: Omit<Prisma.UserProfileUncheckedCreateInput, 'userId'>;
      trainer?: Prisma.TrainerDetailsUpdateManyMutationInput;
    };
    if (handle) {
      if (await prisma.userProfile.findFirst({ where: { handle, NOT: { userId } }, select: { userId: true } })) return res.status(409).json(HANDLE_TAKEN);
      await prisma.userProfile.upsert({ where: { userId }, create: { userId }, update: {} });
      // The null check sits in the write itself, so two saves at once cannot change a username.
      const { count } = await prisma.userProfile.updateMany({ where: { userId, OR: [{ handle: null }, { handle }] }, data: { handle } });
      if (!count) return res.status(409).json({ error: 'Your username cannot be changed' });
    }
    await prisma.user.update({
      where: { id: userId },
      data: {
        ...(username !== undefined ? { username } : {}),
        ...(phone !== undefined ? { phone } : {}),
        ...(personal ? { profile: { upsert: { create: personal, update: personal } } } : {}),
      },
    });
    // updateMany: a member sending trainer fields changes nothing.
    if (trainer) await prisma.trainerDetails.updateMany({ where: { userId }, data: trainer });
    const user = await findProfile(userId, requestedGymId(req));
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(toProfile(user));
  } catch (error: any) {
    if (error?.code === 'P2002') return res.status(409).json(HANDLE_TAKEN);
    res.status(500).json({ error: 'Failed to update profile' });
  }
};

// POST /api/auth/email-change: asks the platform admin to change the login email.
export const requestEmailChange = async (req: AuthRequest, res: Response) => {
  const user = await prisma.user.findUnique({ where: { id: req.user!.userId } });
  if (!user) return res.status(404).json({ error: 'User not found' });
  const { email, password } = req.body as { email: string; password: string };
  if (!(await verifyPassword(password, user.password).catch(() => false))) {
    return res.status(400).json({ error: 'Password is incorrect' });
  }
  if (email === user.email) return res.status(400).json({ error: 'That is already your email' });
  if (await prisma.user.findUnique({ where: { email }, select: { id: true } })) {
    return res.status(409).json({ error: 'An account with this email already exists' });
  }

  const request = await submitEmailChange(user, email);
  const admins = await prisma.user.findMany({ where: { role: 'SUPER_ADMIN', isActive: true }, select: { id: true } });
  await Promise.all(
    admins.map((a) =>
      createNotification({ userId: a.id, type: 'INFO', title: 'Email change request', message: `${user.username} asked to change their login email (${request.ref}).`, link: '/admin/approvals' }),
    ),
  );
  res.status(202).json({ pendingEmail: email, message: 'Request sent. Your current email works until our team approves the new one.' });
};

// Activates an admin-created account using a one-time secure token.
export const activateAccount = async (req: Request, res: Response) => {
  try {
    const { token, password } = req.body as { token?: string; password?: string };

    const record = await prisma.activationToken.findUnique({
      where: { tokenHash: hashToken(token || '') },
      include: { user: { select: { id: true, username: true, email: true, role: true, tokenVersion: true } } },
    });
    if (!record) return res.status(400).json({ error: 'Invalid or expired activation link' });
    if (record.usedAt) return res.status(400).json({ error: 'This activation link has already been used' });
    if (record.expiresAt.getTime() < Date.now()) {
      return res.status(400).json({ error: 'This activation link has expired. Contact your gym.' });
    }
    if (!password) return res.status(400).json({ error: 'Password is required' });

    const hashed = await argon2.hash(password);
    const activatedUser = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`password-reset:${record.userId}`}))`;
      const now = new Date();
      const claimed = await tx.activationToken.updateMany({ where: { id: record.id, usedAt: null, expiresAt: { gt: now } }, data: { usedAt: now } });
      if (!claimed.count) return null;
      const user = await tx.user.update({ where: { id: record.userId }, data: { password: hashed, isActive: true, tokenVersion: { increment: 1 } } });
      await tx.activationToken.updateMany({ where: { userId: record.userId, usedAt: null }, data: { usedAt: now } });
      await tx.passwordResetToken.updateMany({ where: { userId: record.userId, usedAt: null }, data: { usedAt: now } });
      await tx.refreshToken.updateMany({ where: { userId: record.userId, revokedAt: null }, data: { revokedAt: now } });
      return user;
    });
    if (!activatedUser) return res.status(400).json({ error: 'This activation link has already been used or expired' });

    const refreshRaw = await generateRefreshToken(record.userId);
    setRefreshCookie(res, refreshRaw, true);

    await createNotification({
      userId: record.userId,
      type: 'SUCCESS',
      title: 'Welcome!',
      message: 'Your account has been activated. You can now access your dashboard.',
      link: '/dashboard',
    });

    res.json({
      message: 'Account activated successfully.',
      token: issueAccessToken(activatedUser),
      user: { id: record.user.id, username: record.user.username, email: record.user.email, role: record.user.role },
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to activate account' });
  }
};

// Initiates a password reset. Returns the reset link in non-production when
// no email provider is configured (safe development mechanism).
export const forgotPassword = async (req: Request, res: Response) => {
  try {
    const { email } = req.body as { email?: string };
    const user = await prisma.user.findUnique({ where: { email: email?.toLowerCase() || '' } });

    // Always return the same message to avoid account enumeration.
    const generic = 'If an account exists for this email, a reset link has been generated.';

    if (!user || user.isActive === false) {
      return res.json({ message: generic });
    }

    const token = generateSecureToken();
    await prisma.passwordResetToken.create({
      data: {
        tokenHash: hashToken(token),
        userId: user.id,
        expiresAt: new Date(Date.now() + TOKEN_TTL.passwordReset),
      },
    });

    // Best-effort: the reset token already exists, and failing the whole
    // request on an email-delivery error would both break the flow for a
    // valid account and (since non-existent accounts never reach this line)
    // leak account existence via a differing response.
    const resetLink = `${FRONTEND_URL}/reset-password?token=${token}`;
    await sendPasswordResetEmail(user.email, resetLink).catch((err) =>
      logger.warn('password reset email failed', { email: user.email, error: String(err) }),
    );

    res.json({ message: generic, ...(process.env.NODE_ENV === 'development' ? { resetLink } : {}) });
  } catch (error) {
    res.status(500).json({ error: 'Failed to process password reset request' });
  }
};

// Completes the password reset using a one-time token.
export const resetPassword = async (req: Request, res: Response) => {
  try {
    const { token, newPassword } = req.body as { token?: string; newPassword?: string };

    const record = await prisma.passwordResetToken.findUnique({
      where: { tokenHash: hashToken(token || '') },
    });
    if (!record || record.usedAt) {
      return res.status(400).json({ error: 'Invalid or already used reset token' });
    }
    if (record.expiresAt.getTime() < Date.now()) {
      return res.status(400).json({ error: 'This reset link has expired. Please request a new one.' });
    }
    if (!newPassword) return res.status(400).json({ error: 'New password is required' });

    const hashed = await argon2.hash(newPassword);
    // Serialize reset attempts per account, including attempts with different
    // links. Mark every outstanding link used in the same transaction as the
    // password change and session revocation.
    const changed = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`password-reset:${record.userId}`}))`;
      const now = new Date();
      const claimed = await tx.passwordResetToken.updateMany({ where: { id: record.id, usedAt: null, expiresAt: { gt: now } }, data: { usedAt: now } });
      if (!claimed.count) return false;
      await tx.user.update({ where: { id: record.userId }, data: { password: hashed, tokenVersion: { increment: 1 } } });
      await tx.passwordResetToken.updateMany({ where: { userId: record.userId, usedAt: null }, data: { usedAt: now } });
      await tx.activationToken.deleteMany({ where: { userId: record.userId } });
      await tx.refreshToken.updateMany({ where: { userId: record.userId, revokedAt: null }, data: { revokedAt: now } });
      return true;
    });
    if (!changed) return res.status(400).json({ error: 'Invalid or already used reset token' });
    // The link was emailed, so using it also proves the address.
    await markEmailVerified(record.userId);

    res.json({ message: 'Password reset successfully. Please log in.' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to reset password' });
  }
};
