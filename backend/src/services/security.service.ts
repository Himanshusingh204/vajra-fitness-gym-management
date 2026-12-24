import crypto from 'crypto';
import { prisma } from '../utils/prisma';
import { FRONTEND_URL } from '../utils/env';
import { sendVerificationEmail } from '../utils/email';
import { generateSecureToken, hashToken, TOKEN_TTL } from '../utils/tokens';
import { logger } from '../utils/logger';
import { currentStep, matchTotp, openSecret, toBase32 } from '../utils/totp';

// Best effort: an account works without a verified email, so a mail problem never blocks sign up.
export const sendEmailVerification = async (user: { id: string; email: string; username: string }) => {
  try {
    const token = generateSecureToken();
    const data = { emailTokenHash: hashToken(token), emailTokenExpiresAt: new Date(Date.now() + TOKEN_TTL.emailVerification) };
    await prisma.userSecurity.upsert({ where: { userId: user.id }, create: { userId: user.id, ...data }, update: data });
    await sendVerificationEmail(user.email, user.username, `${FRONTEND_URL}/verify-email?token=${token}`);
    return token;
  } catch (err) {
    logger.errorWith('verification email failed', err);
    return null;
  }
};

export const markEmailVerified = (userId: string) => {
  const data = { emailVerifiedAt: new Date(), emailTokenHash: null, emailTokenExpiresAt: null };
  return prisma.userSecurity.upsert({ where: { userId }, create: { userId, ...data }, update: data });
};

export const verifyEmailToken = async (token: string) => {
  const { count } = await prisma.userSecurity.updateMany({
    where: { emailTokenHash: hashToken(token), emailTokenExpiresAt: { gt: new Date() } },
    data: { emailVerifiedAt: new Date(), emailTokenHash: null, emailTokenExpiresAt: null },
  });
  return count > 0;
};

export const newRecoveryCodes = () =>
  Array.from({ length: 8 }, () => toBase32(crypto.randomBytes(10)).slice(0, 10).replace(/(.{5})/, '$1-').toLowerCase());

const cleanRecovery = (code: string) => code.toLowerCase().replace(/[^a-z0-9]/g, '');
export const hashRecovery = (code: string) => hashToken(cleanRecovery(code));

// Accepts an authenticator code or one of the recovery codes. Either works
// once: the guarded update refuses a second use, even at the same moment.
export const checkSecondStep = async (userId: string, code: string) => {
  const row = await prisma.userSecurity.findUnique({ where: { userId } });
  if (!row?.totpSecret) return false;

  const digits = code.replace(/\s/g, '');
  if (/^\d{6}$/.test(digits)) {
    const step = matchTotp(openSecret(row.totpSecret), digits, row.totpLastStep, currentStep());
    if (step === null) return false;
    const { count } = await prisma.userSecurity.updateMany({ where: { userId, totpLastStep: { lt: step } }, data: { totpLastStep: step } });
    return count > 0;
  }

  const hash = hashRecovery(code);
  if (!row.recoveryCodes.includes(hash)) return false;
  const { count } = await prisma.userSecurity.updateMany({
    where: { userId, recoveryCodes: { has: hash } },
    data: { recoveryCodes: row.recoveryCodes.filter((c) => c !== hash) },
  });
  return count > 0;
};
