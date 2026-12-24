import type { Request, Response } from 'express';
import type { AuthRequest } from '../middlewares/auth.middleware';
import { prisma } from '../utils/prisma';
import { logAudit } from '../utils/audit';
import { emailEnabled } from '../utils/email';
import { verifyPassword } from '../utils/password';
import { newTotpSecret, sealSecret } from '../utils/totp';
import { checkSecondStep, hashRecovery, newRecoveryCodes, sendEmailVerification, verifyEmailToken } from '../services/security.service';

export const verifyEmail = async (req: Request, res: Response) => {
  if (!(await verifyEmailToken(req.body.token))) {
    return res.status(400).json({ error: 'This link has expired or was already used. Ask for a new one from your account page.' });
  }
  res.json({ message: 'Your email is confirmed.' });
};

export const resendVerification = async (req: AuthRequest, res: Response) => {
  if (!emailEnabled()) return res.status(503).json({ error: 'Email is not set up on this site yet.', code: 'EMAIL_DISABLED' });
  const user = await prisma.user.findUnique({
    where: { id: req.user!.userId },
    select: { id: true, email: true, username: true, security: { select: { emailVerifiedAt: true } } },
  });
  if (!user) return res.status(404).json({ error: 'User not found' });
  if (user.security?.emailVerifiedAt) return res.status(409).json({ error: 'Your email is already confirmed.' });
  if (!(await sendEmailVerification(user))) return res.status(502).json({ error: 'We could not send the email. Please try again later.' });
  res.json({ message: `We sent a link to ${user.email}.` });
};

const passwordMatches = async (userId: string, password: string) => {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, password: true } });
  return user && (await verifyPassword(password, user.password).catch(() => false)) ? user : null;
};

export const twoFactorStatus = async (req: AuthRequest, res: Response) => {
  const row = await prisma.userSecurity.findUnique({ where: { userId: req.user!.userId } });
  res.json({ enabled: !!row?.totpEnabledAt, recoveryCodesLeft: row?.recoveryCodes.length ?? 0 });
};

// Step 1: a fresh secret to add to an authenticator app. Nothing changes at sign in until it is confirmed.
export const setupTwoFactor = async (req: AuthRequest, res: Response) => {
  const userId = req.user!.userId;
  const user = await passwordMatches(userId, req.body.password);
  if (!user) return res.status(400).json({ error: 'Password is incorrect' });
  const existing = await prisma.userSecurity.findUnique({ where: { userId }, select: { totpEnabledAt: true } });
  if (existing?.totpEnabledAt) return res.status(409).json({ error: 'Two-step sign in is already on' });

  const secret = newTotpSecret();
  const data = { totpSecret: sealSecret(secret), totpLastStep: 0 };
  await prisma.userSecurity.upsert({ where: { userId }, create: { userId, ...data }, update: data });
  const label = encodeURIComponent(`Kavach Fitness:${user.email}`);
  res.json({ secret, otpauthUrl: `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent('Kavach Fitness')}` });
};

// Step 2: a code from the app proves it was added. The recovery codes are shown this once.
export const enableTwoFactor = async (req: AuthRequest, res: Response) => {
  const userId = req.user!.userId;
  if (!(await checkSecondStep(userId, req.body.code))) return res.status(400).json({ error: 'That code is not right. Check the time on your phone and try the newest code.' });
  const recoveryCodes = newRecoveryCodes();
  const { count } = await prisma.userSecurity.updateMany({
    where: { userId, totpEnabledAt: null },
    data: { totpEnabledAt: new Date(), recoveryCodes: recoveryCodes.map(hashRecovery) },
  });
  if (!count) return res.status(409).json({ error: 'Two-step sign in is already on' });
  await logAudit({ action: 'TWO_FACTOR_ENABLED', entity: 'User', entityId: userId, userId });
  res.json({ recoveryCodes });
};

export const disableTwoFactor = async (req: AuthRequest, res: Response) => {
  const userId = req.user!.userId;
  if (!(await passwordMatches(userId, req.body.password))) return res.status(400).json({ error: 'Password is incorrect' });
  if (!(await checkSecondStep(userId, req.body.code))) return res.status(400).json({ error: 'That code is not right.' });
  await prisma.userSecurity.update({ where: { userId }, data: { totpSecret: null, totpEnabledAt: null, recoveryCodes: [], totpLastStep: 0 } });
  await logAudit({ action: 'TWO_FACTOR_DISABLED', entity: 'User', entityId: userId, userId });
  res.json({ message: 'Two-step sign in is off.' });
};
