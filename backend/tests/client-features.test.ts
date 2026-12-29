import { describe, expect, it } from 'vitest';
import { prisma } from '../src/utils/prisma';
import { runOwnerSummaries } from '../src/jobs/scheduler';
import { PLAN_FEATURES } from '../src/services/entitlements.service';
import { dayKeyIn, startOfDayIn } from '../src/utils/time';
import { authGet, authPost, authPut, authToken, seedAdmin, seedMember, seedSubscription, seedSuperAdmin, seedTrainer } from './helpers';

const DAY = 24 * 60 * 60 * 1000;

describe('What a client gets', () => {
  it('locks the paid areas on a basic plan and opens one when the admin adds it', async () => {
    const { user, gym } = await seedAdmin();
    await seedSubscription(gym.id, 10, 10, 10);
    const owner = await authToken(user);
    const paid = [
      `/api/classes/gym/${gym.id}`, `/api/reminders/gym/${gym.id}`, `/api/reports/gym/${gym.id}/business`, `/api/expenses/gym/${gym.id}`,
      `/api/payslips/gym/${gym.id}`, `/api/inventory/gym/${gym.id}/products`, `/api/equipment/gym/${gym.id}`, `/api/referrals/gym/${gym.id}`,
      `/api/exports/gym/${gym.id}/expenses.csv`, `/api/exports/gym/${gym.id}/stock.csv`,
    ];
    for (const path of paid) {
      const res = await authGet(owner, path);
      expect(res.status, path).toBe(403);
      expect(res.body.error.code, path).toBe('FEATURE_NOT_ENTITLED');
    }
    for (const path of [`/api/members/gym/${gym.id}`, `/api/fees/gym/${gym.id}`, `/api/gym/${gym.id}/stats`, `/api/exports/gym/${gym.id}/members.csv`]) {
      expect((await authGet(owner, path)).status, path).toBe(200);
    }

    const admin = await authToken(await seedSuperAdmin());
    expect((await authPut(admin, `/api/admin/gyms/${gym.id}/features`, { features: ['expenses'] })).status).toBe(200);
    expect((await authGet(owner, `/api/expenses/gym/${gym.id}`)).status).toBe(200);
    expect((await authGet(owner, `/api/payslips/gym/${gym.id}`)).status).toBe(403);
    expect((await authGet(owner, '/api/saas/my-subscription')).body.features).toContain('expenses');
  });

  it('lets nobody but the super admin add features, and only real ones', async () => {
    const { user, gym } = await seedAdmin();
    const owner = await authToken(user);
    expect((await authPut(owner, `/api/admin/gyms/${gym.id}/features`, { features: ['payroll'] })).status).toBe(403);
    await authPut(owner, '/api/gym/my-branch', { extraFeatures: Object.keys(PLAN_FEATURES) });
    expect((await prisma.gym.findUniqueOrThrow({ where: { id: gym.id } })).extraFeatures).toEqual([]);
    const admin = await authToken(await seedSuperAdmin());
    expect((await authPut(admin, `/api/admin/gyms/${gym.id}/features`, { features: ['everything'] })).status).toBe(400);
  });

  it('keeps payslips and classes readable for trainers and members', async () => {
    const { gym } = await seedAdmin();
    await seedSubscription(gym.id, 10, 10, 10);
    const trainer = await authToken((await seedTrainer(gym.id)).user);
    const member = await authToken((await seedMember(gym.id)).user);
    expect((await authGet(trainer, '/api/payslips/my')).status).toBe(200);
    expect((await authGet(member, `/api/classes/gym/${gym.id}`)).status).toBe(200);
  });
});

describe('Maintenance switches', () => {
  it('reach visitors while on, without a long-lived cached answer', async () => {
    const admin = await authToken(await seedSuperAdmin());
    const entry = { key: 'maintenance__about', value: '', section: 'MAINTENANCE' };
    const { body: saved } = await authPost(admin, '/api/admin/cms/site-content', { ...entry, isActive: true });
    const on = await authGet('', '/api/public/site-content');
    expect(on.body).toEqual([expect.objectContaining({ key: 'maintenance__about', value: '' })]);
    expect(on.headers['cache-control']).toBe('public, max-age=0, s-maxage=30');

    expect((await authPut(admin, `/api/admin/cms/site-content/${saved.id}`, { ...entry, isActive: false })).status).toBe(200);
    expect((await authGet('', '/api/public/site-content')).body).toEqual([]);
  });
});

describe('Morning summary', () => {
  it('tells the owner once a day, and only when something needs them', async () => {
    const { user, gym } = await seedAdmin();
    const { user: idle } = await seedAdmin();
    await seedMember(gym.id, { status: 'PENDING' });
    const { details } = await seedMember(gym.id);
    await prisma.memberDetails.update({ where: { id: details.id }, data: { joiningDate: new Date(Date.now() - 30 * DAY) } });

    const midnight = startOfDayIn(new Date()).getTime();
    expect(await runOwnerSummaries(new Date(midnight + 6 * 3600_000))).toBe(0);
    const morning = new Date(midnight + 8 * 3600_000);
    expect(await runOwnerSummaries(morning)).toBe(1);
    expect(await runOwnerSummaries(morning)).toBe(0);
    const [note] = await prisma.notification.findMany({ where: { userId: user.id } });
    expect(note!.message).toBe('1 join request, 1 member not seen for 10 days.');
    expect(await prisma.notification.count({ where: { userId: idle.id } })).toBe(0);
  });
});

describe('Member numbers', () => {
  it('adds up averages, goals, the streak and the period before', async () => {
    const { gym } = await seedAdmin();
    const { user, details } = await seedMember(gym.id);
    const token = await authToken(user);
    const today = Date.parse(dayKeyIn(new Date()));
    // Nothing logged today yet, so the streak is yesterday and the day before.
    for (const [ago, steps] of [[1, 9000], [2, 5000], [4, 1000], [8, 3000]] as const) {
      await prisma.dailyLog.create({ data: { userId: user.id, date: new Date(today - ago * DAY), steps } });
    }
    await prisma.attendance.create({ data: { gymId: gym.id, memberId: details.id } });

    const { body } = await authGet(token, '/api/tracker/summary?days=7');
    expect(body).toMatchObject({ days: 7, daysLogged: 3, streak: 2, visits: 1 });
    expect(body.metrics.steps).toEqual({ goal: 8000, average: 5000, best: 9000, goalDays: 1, previousAverage: 3000 });
    expect(body.metrics.waterMl).toMatchObject({ average: 0, best: 0, goalDays: 0 });
    expect((await authPost(token, '/api/tracker/summary', {})).status).toBe(404);
  });
});
