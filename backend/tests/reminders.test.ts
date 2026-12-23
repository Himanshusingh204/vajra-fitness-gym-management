import { describe, it, expect, vi, afterEach } from 'vitest';
import { prisma } from '../src/utils/prisma';
import { runJobs } from '../src/jobs/queue';
import { runPaymentReconciliation } from '../src/jobs/scheduler';
import { seedAdmin, seedMember, seedPlan, authToken, authGet, authPost, authDelete, login } from './helpers';

const HOUR = 60 * 60 * 1000;
const body = { title: 'Fee reminder', message: 'Please clear your dues.', audience: 'ALL' };

afterEach(() => vi.unstubAllGlobals());

describe('Gym reminders', () => {
  it('sends now to active members of this gym only, with push and queued email', async () => {
    const { user: owner, gym } = await seedAdmin();
    const { gym: other } = await seedAdmin();
    const active = await seedMember(gym.id);
    const inactive = await seedMember(gym.id, { status: 'INACTIVE' });
    const elsewhere = await seedMember(other.id);
    const memberToken = await authToken(active.user);
    expect((await authPost(memberToken, '/api/notifications/push-token', { token: 'ExponentPushToken[abc]', platform: 'android' })).status).toBe(200);
    const push = vi.fn(async () => new Response(JSON.stringify({ data: [{ status: 'error', details: { error: 'DeviceNotRegistered' } }] })));
    vi.stubGlobal('fetch', push);

    const res = await authPost(await authToken(owner), `/api/reminders/gym/${gym.id}`, { ...body, sendEmail: true });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ status: 'SENT', recipientCount: 1 });

    const rows = await prisma.notification.findMany({ where: { title: 'Fee reminder' } });
    expect(rows.map((r) => r.userId)).toEqual([active.user.id]);
    expect([inactive.user.id, elsewhere.user.id]).not.toContain(rows[0]!.userId);
    expect(await prisma.job.count({ where: { type: 'EMAIL' } })).toBe(1);
    expect(push).toHaveBeenCalledTimes(1);
    // The phone is gone, so its token is dropped.
    expect(await prisma.pushToken.count()).toBe(0);
  });

  it('picks members with dues or an expiring plan', async () => {
    const { user: owner, gym } = await seedAdmin();
    const plan = await seedPlan(gym.id);
    const due = await seedMember(gym.id);
    const expiring = await seedMember(gym.id);
    await seedMember(gym.id);
    await prisma.fee.create({ data: { gymId: gym.id, memberId: due.details.id, amount: 500, dueDate: new Date(), status: 'PENDING' } });
    await prisma.membership.create({
      data: { gymId: gym.id, memberId: expiring.details.id, planId: plan.id, startDate: new Date(), endDate: new Date(Date.now() + 48 * HOUR), originalAmount: 1500, finalAmount: 1500, status: 'ACTIVE' },
    });
    const token = await authToken(owner);
    expect((await authGet(token, `/api/reminders/gym/${gym.id}`)).body.audiences).toEqual({ ALL: 3, EXPIRING: 1, FEES_DUE: 1 });

    await authPost(token, `/api/reminders/gym/${gym.id}`, { ...body, audience: 'FEES_DUE' });
    expect((await prisma.notification.findMany({ where: { title: body.title } })).map((n) => n.userId)).toEqual([due.user.id]);
  });

  it('sends a scheduled reminder once, when due, and not after a cancel', async () => {
    const { user: owner, gym } = await seedAdmin();
    await seedMember(gym.id);
    const token = await authToken(owner);
    const sendAt = new Date(Date.now() + HOUR).toISOString();
    const first = await authPost(token, `/api/reminders/gym/${gym.id}`, { ...body, sendAt });
    const second = await authPost(token, `/api/reminders/gym/${gym.id}`, { ...body, title: 'Cancelled one', sendAt });
    expect(first.body.status).toBe('SCHEDULED');
    expect((await authDelete(token, `/api/reminders/${second.body.id}`)).status).toBe(200);

    await runJobs();
    expect(await prisma.notification.count()).toBe(0);

    await prisma.job.updateMany({ data: { runAt: new Date(Date.now() - 1000) } });
    await runJobs();
    await prisma.job.updateMany({ data: { status: 'QUEUED' } });
    await runJobs();
    expect((await prisma.notification.findMany()).map((n) => n.title)).toEqual([body.title]);
    expect((await authDelete(token, `/api/reminders/${first.body.id}`)).status).toBe(409);
  });

  it('refuses another gym, other roles, foreign members and past times', async () => {
    const { user: owner, gym } = await seedAdmin();
    const { user: rival, gym: rivalGym } = await seedAdmin();
    const member = await seedMember(gym.id);
    const outsider = await seedMember(rivalGym.id);
    const path = `/api/reminders/gym/${gym.id}`;
    expect((await authPost(await authToken(rival), path, body)).status).toBe(403);
    expect((await authPost(await authToken(member.user), path, body)).status).toBe(403);
    const token = await authToken(owner);
    expect((await authPost(token, path, { ...body, audience: 'SELECTED', memberIds: [outsider.details.id] })).status).toBe(400);
    expect((await authPost(token, path, { ...body, sendAt: new Date(Date.now() - HOUR).toISOString() })).status).toBe(400);
    expect(await prisma.notification.count()).toBe(0);
  });
});

describe('Payment follow-up', () => {
  it('fails an unpaid order after 48 hours, not before', async () => {
    const { gym } = await seedAdmin();
    const { details } = await seedMember(gym.id);
    const fee = await prisma.fee.create({ data: { gymId: gym.id, memberId: details.id, amount: 500, dueDate: new Date(Date.now() + 48 * HOUR), status: 'PENDING' } });
    await prisma.paymentOrder.createMany({
      data: [
        { orderId: 'order_old', amount: 50000, feeId: fee.id, createdAt: new Date(Date.now() - 49 * HOUR) },
        { orderId: 'order_new', amount: 50000, feeId: fee.id, createdAt: new Date(Date.now() - 47 * HOUR) },
      ],
    });
    expect((await runPaymentReconciliation()).failedOrders).toBe(1);
    expect((await prisma.paymentOrder.findUnique({ where: { orderId: 'order_new' } }))?.status).toBe('CREATED');
  });
});

describe('Tally export', () => {
  it('writes balanced vouchers with escaped names', async () => {
    const { user: owner, gym } = await seedAdmin();
    const { user, details } = await seedMember(gym.id);
    await prisma.user.update({ where: { id: user.id }, data: { username: 'A & B <x>' } });
    await prisma.fee.create({ data: { gymId: gym.id, memberId: details.id, amount: 1180, tax: 180, dueDate: new Date(), status: 'PAID', paymentMethod: 'UPI' } });
    await prisma.fee.create({ data: { gymId: gym.id, memberId: details.id, amount: 999, dueDate: new Date(), status: 'PENDING' } });
    await prisma.expense.create({ data: { gymId: gym.id, category: 'RENT', description: 'December rent', amount: 250.5 } });

    const res = await authGet(await authToken(owner), `/api/exports/gym/${gym.id}/tally.xml`).buffer(true).parse((r, cb) => {
      let text = '';
      r.on('data', (c) => (text += c));
      r.on('end', () => cb(null, text));
    });
    expect(res.status).toBe(200);
    const xml = res.body as string;
    const vouchers = xml.match(/<VOUCHER [\s\S]*?<\/VOUCHER>/g)!;
    expect(vouchers).toHaveLength(2);
    for (const v of vouchers) {
      const sum = [...v.matchAll(/<AMOUNT>([-\d.]+)<\/AMOUNT>/g)].reduce((t, m) => t + Math.round(Number(m[1]) * 100), 0);
      expect(sum).toBe(0);
    }
    expect(xml).toContain('A &amp; B &lt;x&gt;');
    expect(vouchers[0]).toContain('<LEDGERNAME>Gym Bank Account</LEDGERNAME><ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE><AMOUNT>-1180.00</AMOUNT>');
  });
});

describe('Delete account', () => {
  it('removes personal data, keeps the fee, and blocks sign-in', async () => {
    const { gym } = await seedAdmin();
    const { user, details } = await seedMember(gym.id);
    await prisma.fee.create({ data: { gymId: gym.id, memberId: details.id, amount: 500, dueDate: new Date(), status: 'PAID' } });
    const token = await authToken(user);
    expect((await authPost(token, '/api/auth/delete-account', { password: 'wrong' })).status).toBe(400);
    const res = await authPost(token, '/api/auth/delete-account', { password: 'Str0ng!Passw0rd' });
    expect(res.body.status).toBe('DELETED');
    const row = await prisma.user.findUnique({ where: { id: user.id } });
    expect(row).toMatchObject({ username: 'Deleted user', phone: null, isActive: false });
    expect(await prisma.fee.count()).toBe(1);
    expect((await login(user.email)).status).not.toBe(200);
    expect((await authGet(token, '/api/auth/me')).status).not.toBe(200);
  });

  it('files a request instead of closing a gym owner', async () => {
    const { user } = await seedAdmin();
    const token = await authToken(user);
    for (let i = 0; i < 2; i += 1) {
      expect((await authPost(token, '/api/auth/delete-account', { password: 'Str0ng!Passw0rd' })).body.status).toBe('REQUESTED');
    }
    expect(await prisma.supportTicket.count({ where: { userId: user.id } })).toBe(1);
    expect((await prisma.user.findUnique({ where: { id: user.id } }))?.isActive).toBe(true);
  });
});
