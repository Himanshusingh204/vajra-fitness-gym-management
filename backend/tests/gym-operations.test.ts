import { describe, expect, it } from 'vitest';
import { prisma } from '../src/utils/prisma';
import { commissionBpsForGym } from '../src/services/commission';
import { freezeMembership, unfreezeMembership } from '../src/services/membership.service';
import { PLAN_FEATURES } from '../src/services/entitlements.service';
import { templateMessage, whatsappNumber } from '../src/utils/whatsapp';
import { authDelete, authGet, authPost, authPut, authToken, seedAdmin, seedMember, seedSubscription, seedSuperAdmin, seedTrainer } from './helpers';

const DAY = 24 * 60 * 60 * 1000;
const allFeatures = (planId: string) => prisma.saaSPlan.update({ where: { id: planId }, data: { features: JSON.stringify(Object.keys(PLAN_FEATURES)) } });

const setup = async () => {
  const { user, gym } = await seedAdmin();
  await allFeatures((await seedSubscription(gym.id, 50, 50, 50)).planId);
  const { user: member, details } = await seedMember(gym.id);
  return { gym, owner: await authToken(user), member, details, memberToken: await authToken(member) };
};

const membershipFor = (memberId: string, gymId: string, from: number, to: number) =>
  prisma.membership.create({
    data: { memberId, gymId, startDate: new Date(Date.now() + from * DAY), endDate: new Date(Date.now() + to * DAY), originalAmount: 1000, finalAmount: 1000, status: 'ACTIVE' },
  });

describe('Freezing a membership', () => {
  it('stops check-in, then gives the paused days back to it and to a queued renewal', async () => {
    const { gym, owner, details, memberToken } = await setup();
    const current = await membershipFor(details.id, gym.id, -10, 20);
    const next = await membershipFor(details.id, gym.id, 20, 50);

    expect((await authPost(owner, `/api/memberships/${next.id}/freeze`, {})).status).toBe(409);
    expect((await authPost(owner, `/api/memberships/${current.id}/freeze`, { reason: 'Travelling' })).status).toBe(200);
    expect((await authPost(memberToken, '/api/attendance/my/check-in', {})).status).toBe(403);
    expect((await authPost(owner, `/api/memberships/gym/${gym.id}/renew`, { membershipId: current.id })).status).toBe(400);

    await prisma.membership.update({ where: { id: current.id }, data: { frozenAt: new Date(Date.now() - 5 * DAY) } });
    expect((await authPost(owner, `/api/memberships/${current.id}/unfreeze`, {})).status).toBe(200);
    expect((await authPost(owner, `/api/memberships/${current.id}/unfreeze`, {})).status).toBe(409);
    const [a, b] = await Promise.all([current, next].map((m) => prisma.membership.findUniqueOrThrow({ where: { id: m.id } })));
    expect(Math.round((a!.endDate.getTime() - current.endDate.getTime()) / DAY)).toBe(5);
    expect(Math.round((b!.startDate.getTime() - next.startDate.getTime()) / DAY)).toBe(5);
    expect((await authPost(memberToken, '/api/attendance/my/check-in', {})).status).toBe(201);
  });

  it('gives the days back once when two people resume it together', async () => {
    const { gym, details } = await setup();
    const m = await membershipFor(details.id, gym.id, -1, 20);
    await freezeMembership(m.id, null);
    const results = await Promise.allSettled([unfreezeMembership(m.id), unfreezeMembership(m.id)]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
  });

  it('is closed to another gym', async () => {
    const { gym, details } = await setup();
    const m = await membershipFor(details.id, gym.id, -1, 20);
    const other = await seedAdmin();
    expect((await authPost(await authToken(other.user), `/api/memberships/${m.id}/freeze`, {})).status).toBe(404);
  });
});

describe('Check-out', () => {
  it('closes today\'s visit once, from the member or the front desk', async () => {
    const { gym, owner, details, memberToken } = await setup();
    expect((await authPost(memberToken, '/api/attendance/my/check-out', {})).status).toBe(404);
    const visit = await authPost(owner, `/api/attendance/gym/${gym.id}`, { memberId: details.id });
    const other = await seedAdmin();
    expect((await authPost(await authToken(other.user), `/api/attendance/${visit.body.id}/check-out`, {})).status).toBe(404);
    const out = await authPost(owner, `/api/attendance/${visit.body.id}/check-out`, {});
    expect(out.body.checkOut).toBeTruthy();
    expect((await authPost(memberToken, '/api/attendance/my/check-out', {})).status).toBe(409);
  });
});

describe('Staff and trainers', () => {
  it('lets the owner change details but not the login email or another gym\'s team', async () => {
    const { gym, owner } = await setup();
    const { details, user } = await seedTrainer(gym.id);
    const ok = await authPut(owner, `/api/staff/${details.id}`, { username: 'New Name', roleSpecifics: 'Yoga', hourlyRate: 750 });
    expect(ok.status).toBe(200);
    expect(ok.body).toMatchObject({ specialization: 'Yoga' });
    expect((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).username).toBe('New Name');
    expect((await authPut(owner, `/api/staff/${details.id}`, { email: 'x@y.in' })).status).toBe(400);
    const other = await seedAdmin();
    expect((await authPut(await authToken(other.user), `/api/staff/${details.id}`, { roleSpecifics: 'Hacked' })).status).toBe(404);
  });

  it('only offers and books the hours a trainer works', async () => {
    const { gym, memberToken } = await setup();
    const { user: trainer } = await seedTrainer(gym.id);
    const token = await authToken(trainer);
    const day = new Date(Date.now() + 3 * DAY).toISOString().slice(0, 10);
    const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
    const slots = async () => ((await authGet(memberToken, `/api/bookings/slots?trainerId=${trainer.id}&date=${day}`)).body as { time: string }[]).map((s) => s.time);

    expect(await slots()).toHaveLength(15);
    expect((await authPut(token, '/api/bookings/availability', { hours: [{ weekday, startMinute: 600, endMinute: 540 }] })).status).toBe(400);
    expect((await authPut(token, '/api/bookings/availability', { hours: [{ weekday, startMinute: 540, endMinute: 660 }] })).status).toBe(200);
    expect(await slots()).toEqual(['09:00', '10:00']);
    expect((await authPost(memberToken, '/api/bookings', { trainerId: trainer.id, date: day, time: '15:00' })).status).toBe(400);
    expect((await authPost(memberToken, '/api/bookings', { trainerId: trainer.id, date: day, time: '10:00' })).status).toBe(201);
  });
});

describe('Diet plans', () => {
  it('a trainer writes one, the member sees it but cannot rewrite it', async () => {
    const { gym, details, memberToken } = await setup();
    const { user: trainer } = await seedTrainer(gym.id);
    const token = await authToken(trainer);
    const body = { title: 'Cutting', calories: 1800, meals: JSON.stringify([{ label: 'Lunch', items: 'Dal, rice' }]) };
    const plan = await authPost(token, `/api/workouts/diets/member/${details.id}`, body);
    expect(plan.status).toBe(201);
    const mine = await authGet(memberToken, '/api/nutrition');
    expect(mine.body[0]).toMatchObject({ title: 'Cutting', assignedBy: { username: trainer.username } });
    expect((await authPut(memberToken, `/api/nutrition/${plan.body.id}`, { ...body, title: 'Mine' })).status).toBe(404);

    const other = await seedAdmin();
    const outsider = await seedTrainer(other.gym.id);
    const outside = await authToken(outsider.user);
    expect((await authPost(outside, `/api/workouts/diets/member/${details.id}`, body)).status).toBe(404);
    expect((await authDelete(outside, `/api/workouts/diets/${plan.body.id}`)).status).toBe(404);
    expect((await authDelete(token, `/api/workouts/diets/${plan.body.id}`)).status).toBe(200);
  });
});

describe('Support replies', () => {
  it('go both ways and stay private', async () => {
    const { owner, memberToken } = await setup();
    const admin = await authToken(await seedSuperAdmin());
    const ticket = await authPost(owner, '/api/support', { subject: 'Invoice', message: 'Where is my invoice?' });
    expect((await authPost(memberToken, `/api/support/${ticket.body.id}/messages`, { body: 'Hello' })).status).toBe(404);
    expect((await authPost(owner, `/api/admin/support/tickets/${ticket.body.id}/messages`, { body: 'Fake' })).status).toBe(403);
    expect((await authPost(admin, `/api/admin/support/tickets/${ticket.body.id}/messages`, { body: 'Under Subscription.' })).status).toBe(201);
    expect((await authPost(owner, `/api/support/${ticket.body.id}/messages`, { body: 'Found it' })).status).toBe(201);
    const [mine] = (await authGet(owner, '/api/support/my')).body;
    expect(mine.status).toBe('OPEN');
    expect(mine.messages.map((m: any) => [m.body, m.fromTeam])).toEqual([['Under Subscription.', true], ['Found it', false]]);
    await prisma.supportTicket.update({ where: { id: mine.id }, data: { status: 'CLOSED' } });
    expect((await authPost(owner, `/api/support/${ticket.body.id}/messages`, { body: 'One more' })).status).toBe(409);
  });
});

describe('Suppliers', () => {
  it('belong to one gym, and deleting one keeps its products', async () => {
    const { gym, owner } = await setup();
    const supplier = await authPost(owner, `/api/inventory/gym/${gym.id}/suppliers`, { name: 'MuscleMart', email: '' });
    expect(supplier.status).toBe(201);
    const product = await authPost(owner, `/api/inventory/gym/${gym.id}/products`, { name: 'Whey', supplierId: supplier.body.id });
    expect(product.status).toBe(201);
    const other = await authToken((await seedAdmin()).user);
    expect((await authPut(other, `/api/inventory/suppliers/${supplier.body.id}`, { name: 'Mine now' })).status).toBe(404);
    expect((await authDelete(owner, `/api/inventory/suppliers/${supplier.body.id}`)).status).toBe(200);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: product.body.id } })).supplierId).toBeNull();
  });
});

describe('Platform admin', () => {
  it('sets a standard commission and one for a single gym', async () => {
    const { gym, owner } = await setup();
    const admin = await authToken(await seedSuperAdmin());
    expect((await authPut(owner, '/api/admin/commission', { gymId: null, percent: 0 })).status).toBe(403);
    expect((await authPut(admin, '/api/admin/commission', { gymId: null, percent: 8 })).status).toBe(200);
    await authPut(admin, '/api/admin/commission', { gymId: null, percent: 9.5 });
    const res = await authPut(admin, '/api/admin/commission', { gymId: gym.id, percent: 5 });
    expect(res.body).toMatchObject({ defaultPercent: 9.5, gyms: [{ gymId: gym.id, percent: 5 }] });
    expect(await commissionBpsForGym(gym.id)).toBe(500);
    await authDelete(admin, `/api/admin/commission/${gym.id}`);
    expect(await commissionBpsForGym(gym.id)).toBe(950);
  });

  it('sees bookings from every gym', async () => {
    const { gym, member } = await setup();
    const { user: trainer } = await seedTrainer(gym.id);
    await prisma.booking.create({ data: { userId: member.id, trainerId: trainer.id, gymId: gym.id, date: '2030-01-05', time: '09:00' } });
    const admin = await authToken(await seedSuperAdmin());
    expect((await authGet(admin, '/api/admin/bookings')).body).toMatchObject([{ kind: 'SESSION', member: member.username, gym: { id: gym.id } }]);
  });

  it('moves a gym to another plan without losing paid time', async () => {
    const { gym } = await setup();
    const admin = await authToken(await seedSuperAdmin());
    const end = new Date(Date.now() + 200 * DAY);
    const current = await prisma.gymSubscription.findFirstOrThrow({ where: { gymId: gym.id }, orderBy: { createdAt: 'desc' } });
    await prisma.gymSubscription.update({ where: { id: current.id }, data: { endDate: end } });
    const plan = await prisma.saaSPlan.create({ data: { name: 'Bigger', code: 'BIGGER', monthlyPrice: 9000 } });
    const res = await authPost(admin, '/api/saas/upgrade', { gymId: gym.id, planId: plan.id });
    expect(res.status).toBeLessThan(300);
    const now = await prisma.gymSubscription.findFirstOrThrow({ where: { gymId: gym.id, status: 'ACTIVE' }, orderBy: { createdAt: 'desc' } });
    expect([now.planId, now.endDate.getTime()]).toEqual([plan.id, end.getTime()]);
  });
});

describe('Owner stops the plan', () => {
  it('keeps access until the end date and can change their mind', async () => {
    const { owner } = await setup();
    const stopped = await authPost(owner, '/api/saas/my-subscription/cancel', { reason: 'Closing for renovation' });
    expect(stopped.body).toMatchObject({ status: 'ACTIVE', cancelAtPeriodEnd: true, isReadonly: false });
    expect((await authPost(owner, '/api/saas/my-subscription/resume', {})).body.cancelAtPeriodEnd).toBe(false);
  });
});

describe('WhatsApp', () => {
  it('builds a template message Meta accepts', () => {
    expect(['98765 43210', '+91 98765 43210', '09876543210'].map(whatsappNumber)).toEqual(Array(3).fill('919876543210'));
    const msg = templateMessage('9876543210', ['Iron Valley', 'Closed', 'Shut on\nSunday.\t  Back Monday']);
    expect(msg.template.components[0]!.parameters.map((p) => p.text)).toEqual(['Iron Valley', 'Closed', 'Shut on Sunday. Back Monday']);
  });
});
