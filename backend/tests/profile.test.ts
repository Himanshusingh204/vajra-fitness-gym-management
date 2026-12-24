import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../src/app';
import { prisma } from '../src/utils/prisma';
import { PASSWORD, authGet, authPost, authPut, authToken, login, registerMember, seedAdmin, seedMember, seedSuperAdmin, uniq } from './helpers';

const agent = request(app);

const registerTrainer = (gymId: string) =>
  agent.post('/api/auth/register/trainer').send({
    username: 'New Trainer', email: uniq('trainer'), password: PASSWORD, phone: `97${Math.floor(10000000 + Math.random() * 89999999)}`, gymId,
  });

describe('Own profile', () => {
  it('lets a member without a gym save private details and train on their own', async () => {
    const token = (await registerMember()).body.token as string;
    const saved = await authPut(token, '/api/auth/profile', {
      username: 'Asha R', phone: '9876501299',
      personal: { gender: 'FEMALE', dateOfBirth: '1998-04-02' },
    });
    expect(saved.status).toBe(200);
    expect(saved.body).toMatchObject({ username: 'Asha R', personal: { gender: 'FEMALE', dateOfBirth: '1998-04-02' } });
    // A second save keeps what it does not mention.
    await authPut(token, '/api/auth/profile', { personal: { gender: null } });
    expect((await authGet(token, '/api/auth/profile')).body.personal).toEqual({ gender: null, dateOfBirth: '1998-04-02' });

    expect((await authPost(token, '/api/progress', { weight: 60 })).status).toBe(201);
    expect((await authPut(token, '/api/auth/profile', { role: 'SUPER_ADMIN' })).status).toBe(400);
    expect((await authPut(token, '/api/auth/profile', { personal: { dateOfBirth: '2025-01-01' } })).status).toBe(400);
  });

  it('gives each account one username that nobody else can take', async () => {
    const email = uniq('asha');
    const signup = await registerMember({ email, handle: 'Asha_Rao' });
    expect(signup.status).toBe(201);
    const token = signup.body.token as string;
    expect((await authGet(token, '/api/auth/profile')).body.handle).toBe('asha_rao');

    // Another sign-up, in any letter case.
    const copy = await registerMember({ handle: 'ASHA_RAO' });
    expect(copy.status).toBe(409);
    expect(copy.body.issues[0].path).toBe('handle');
    expect((await registerMember({ handle: 'admin' })).status).toBe(400);

    // It cannot be changed, and saving the rest still works.
    expect((await authPut(token, '/api/auth/profile', { handle: 'someone_else' })).status).toBe(409);
    expect((await authPut(token, '/api/auth/profile', { username: 'Asha Rao' })).body).toMatchObject({ username: 'Asha Rao', handle: 'asha_rao' });

    // Accounts made without one choose it once.
    const older = (await registerMember()).body.token as string;
    expect((await authPut(older, '/api/auth/profile', { handle: 'asha_rao' })).status).toBe(409);
    const both = await Promise.all(['first_pick', 'second_pick'].map((handle) => authPut(older, '/api/auth/profile', { handle })));
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);

    expect((await login('asha_rao')).status).toBe(200);
    expect((await login('asha_rao', 'Wrong@1234')).status).toBe(400);
    expect((await login(email)).status).toBe(200);
  });

  it('keeps private details away from the gym and the gym GST number away from members', async () => {
    const { user, gym } = await seedAdmin();
    await prisma.gym.update({ where: { id: gym.id }, data: { gstNumber: '27ABCDE1234F1Z5' } });
    const member = await seedMember(gym.id);
    const token = await authToken(member.user);
    await authPut(token, '/api/auth/profile', { personal: { dateOfBirth: '1991-07-13' } });

    const list = await authGet(await authToken(user), `/api/members/gym/${gym.id}`);
    expect(list.status).toBe(200);
    expect(JSON.stringify(list.body)).not.toContain('1991-07-13');

    const mine = await authGet(token, '/api/members/my-profile');
    expect(mine.body.gym.name).toBe(gym.name);
    expect(mine.body.gym).not.toHaveProperty('gstNumber');
    expect(mine.body.gym).not.toHaveProperty('ownerId');
  });

  it('changes the login email only after the admin approves', async () => {
    const email = uniq('old');
    const next = uniq('new');
    const token = (await registerMember({ email })).body.token as string;

    expect((await authPost(token, '/api/auth/email-change', { email: next, password: 'wrong' })).status).toBe(400);
    expect((await authPost(token, '/api/auth/email-change', { email: next, password: PASSWORD })).status).toBe(202);
    expect((await authGet(token, '/api/auth/profile')).body).toMatchObject({ email, pendingEmail: next });
    expect((await login(next)).status).toBe(400);

    const admin = await authToken(await seedSuperAdmin());
    const item = (await authGet(admin, '/api/admin/approvals')).body.find((r: any) => r.proposedValue?.email === next);
    expect(item.type).toBe('ACCOUNT_EMAIL_CHANGE');
    expect((await authPost(token, `/api/admin/approvals/${item.id}/decide`, { decision: 'APPROVED' })).status).toBe(403);
    expect((await authPost(admin, `/api/admin/approvals/${item.id}/decide`, { decision: 'APPROVED' })).status).toBe(200);
    expect((await login(next)).status).toBe(200);
    expect((await login(email)).status).toBe(400);
  });

  it('refuses an email that was taken while the request waited', async () => {
    const taken = uniq('taken');
    const token = (await registerMember()).body.token as string;
    await authPost(token, '/api/auth/email-change', { email: taken, password: PASSWORD });
    await registerMember({ email: taken });
    const admin = await authToken(await seedSuperAdmin());
    const item = (await authGet(admin, '/api/admin/approvals')).body.find((r: any) => r.proposedValue?.email === taken);
    expect((await authPost(admin, `/api/admin/approvals/${item.id}/decide`, { decision: 'APPROVED' })).status).toBe(409);
  });

  it('lets a trainer under review read alerts and edit their profile, and nothing in the gym', async () => {
    const { gym } = await seedAdmin();
    const token = (await registerTrainer(gym.id)).body.token as string;
    expect((await authGet(token, '/api/notifications')).status).toBe(200);
    const saved = await authPut(token, '/api/auth/profile', { trainer: { bio: 'Ten years of coaching', experienceYears: 10 } });
    expect(saved.body.trainer).toMatchObject({ bio: 'Ten years of coaching', experienceYears: 10 });
    expect((await authGet(token, `/api/members/gym/${gym.id}`)).status).toBe(403);
  });
});

describe('A gym without a paid plan', () => {
  it('still lets the owner edit the page, and members keep their own tools', async () => {
    const { user, gym } = await seedAdmin({ subscription: false });
    const owner = await authToken(user);
    expect((await authPut(owner, '/api/gym/my-branch', { tagline: 'Open early' })).status).toBe(200);
    expect((await authPost(owner, `/api/plans`, { name: 'Monthly', duration: 30, price: 900 })).status).toBe(403);

    const member = await authToken((await seedMember(gym.id)).user);
    expect((await authPost(member, '/api/progress', { weight: 70 })).status).toBe(201);
    const { user: other, gym: second } = await seedAdmin();
    expect((await authPost(member, '/api/members/enroll', { gymId: second.id })).status).toBe(201);
    expect(await prisma.notification.count({ where: { userId: other.id, title: 'New membership request' } })).toBe(1);
  });
});
