import supertest from 'supertest';
import { describe, expect, it } from 'vitest';
import app from '../src/app';
import { prisma } from '../src/utils/prisma';
import { currentStep, matchTotp, openSecret, sealSecret, totpCode } from '../src/utils/totp';
import { sendEmailVerification } from '../src/services/security.service';
import { authGet, authPost, authToken, login, PASSWORD, registerMember, seedMember, seedAdmin, seedSuperAdmin } from './helpers';

const request = () => supertest(app);

describe('Authenticator codes', () => {
  // RFC 6238 test secret, "12345678901234567890" in base32.
  const secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';

  it('matches the published test values', () => {
    expect(totpCode(secret, Math.floor(59 / 30))).toBe('287082');
    expect(totpCode(secret, Math.floor(1111111109 / 30))).toBe('081804');
    expect(totpCode(secret, Math.floor(2000000000 / 30))).toBe('279037');
  });

  it('allows a slow clock but not a second use', () => {
    expect(matchTotp(secret, totpCode(secret, 99), 0, 100)).toBe(99);
    expect(matchTotp(secret, totpCode(secret, 97), 0, 100)).toBeNull();
    expect(matchTotp(secret, totpCode(secret, 100), 100, 100)).toBeNull();
  });

  it('keeps the secret encrypted', () => {
    const sealed = sealSecret(secret);
    expect(sealed).not.toContain(secret);
    expect(openSecret(sealed)).toBe(secret);
  });
});

describe('Two-step sign in', () => {
  it('asks the admin for a code once it is on, and takes each recovery code once', async () => {
    const admin = await seedSuperAdmin();
    const token = await authToken(admin);
    expect((await authPost(token, '/api/auth/2fa/setup', { password: 'wrong' })).status).toBe(400);
    const setup = await authPost(token, '/api/auth/2fa/setup', { password: PASSWORD });
    expect(setup.status).toBe(200);
    // Not on yet, so signing in is unchanged.
    expect((await login(admin.email)).status).toBe(200);
    expect((await authPost(token, '/api/auth/2fa/enable', { code: '000000' })).status).toBe(400);
    const step = currentStep();
    const enabled = await authPost(token, '/api/auth/2fa/enable', { code: totpCode(setup.body.secret, step) });
    expect(enabled.body.recoveryCodes).toHaveLength(8);

    const plain = await login(admin.email);
    expect(plain.status).toBe(403);
    expect(plain.body.code).toBe('TWO_FACTOR_REQUIRED');
    expect(plain.body.token).toBeUndefined();

    const withCode = (code: string) => request().post('/api/auth/login').send({ email: admin.email, password: PASSWORD, code });
    expect((await withCode(totpCode(setup.body.secret, step))).body.code).toBe('TWO_FACTOR_INVALID');
    expect((await withCode(totpCode(setup.body.secret, step + 1))).status).toBe(200);
    expect((await withCode(enabled.body.recoveryCodes[0].toUpperCase())).status).toBe(200);
    expect((await withCode(enabled.body.recoveryCodes[0])).status).toBe(403);
    expect((await authGet(token, '/api/auth/2fa')).body).toEqual({ enabled: true, recoveryCodesLeft: 7 });

    expect((await authPost(token, '/api/auth/2fa/disable', { password: PASSWORD, code: enabled.body.recoveryCodes[1] })).status).toBe(200);
    expect((await login(admin.email)).status).toBe(200);
  });

  it('is only for the platform admin', async () => {
    const { user } = await seedAdmin();
    expect((await authPost(await authToken(user), '/api/auth/2fa/setup', { password: PASSWORD })).status).toBe(403);
  });
});

describe('Email confirmation', () => {
  it('starts unconfirmed at sign up and is confirmed once by the link', async () => {
    const res = await registerMember();
    const user = await prisma.user.findUniqueOrThrow({ where: { id: res.body.user.id } });
    expect((await authGet(res.body.token, '/api/auth/profile')).body.emailVerified).toBe(false);

    const link = (await sendEmailVerification(user))!;
    const open = () => request().post('/api/auth/verify-email').send({ token: link });
    expect((await open()).status).toBe(200);
    expect((await open()).status).toBe(400);
    expect((await authGet(res.body.token, '/api/auth/profile')).body.emailVerified).toBe(true);
  });

  it('refuses an old link', async () => {
    const { gym } = await seedAdmin();
    const { user } = await seedMember(gym.id);
    const link = (await sendEmailVerification(user))!;
    await prisma.userSecurity.update({ where: { userId: user.id }, data: { emailTokenExpiresAt: new Date(0) } });
    expect((await request().post('/api/auth/verify-email').send({ token: link })).status).toBe(400);
  });
});
