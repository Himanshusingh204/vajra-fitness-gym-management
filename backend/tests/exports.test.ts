import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../src/app';
import { prisma } from '../src/utils/prisma';
import { seedAdmin, seedMember, seedSuperAdmin, seedTrainer, authToken, authGet, authPost, authPut } from './helpers';
import { formatDay, formatDayTime } from '../src/utils/time';
import { toCsv } from '../src/utils/csv';

const agent = request(app);
const get = (token: string, path: string) => agent.get(`/api/exports${path}`).set('Authorization', `Bearer ${token}`);

const pdf = (token: string, path: string) =>
  agent.get(path).set('Authorization', `Bearer ${token}`).buffer(true).parse((res, done) => {
    const chunks: Buffer[] = [];
    res.on('data', (c: Buffer) => chunks.push(c));
    res.on('end', () => done(null, Buffer.concat(chunks)));
  });

describe('Export formats', () => {
  it('writes India dates and keeps negative numbers but not formulas', () => {
    const lateEvening = new Date('2026-08-31T20:15:00Z');
    expect(formatDay(lateEvening)).toBe('01 Sep 2026');
    expect(formatDayTime(lateEvening)).toBe('01 Sep 2026 01:45');
    expect(toCsv([['-5.50', '-1+1', '@x']])).toBe("\uFEFF-5.50,'-1+1,'@x\r\n");
  });

  it('serves every gym report as CSV and PDF', async () => {
    const { user, gym } = await seedAdmin();
    const { user: member } = await seedMember(gym.id);
    const token = await authToken(user);
    await prisma.expense.create({ data: { gymId: gym.id, category: 'RENT', description: 'Rent', amount: 5000 } });
    for (const name of ['members', 'memberships', 'payments', 'attendance', 'bookings', 'enquiries', 'expenses', 'payroll', 'sales', 'stock', 'equipment']) {
      expect((await get(token, `/gym/${gym.id}/${name}.csv?from=2026-01-01&to=2030-01-01`)).status, name).toBe(200);
      const res = await pdf(token, `/api/exports/gym/${gym.id}/${name}.pdf`);
      expect(res.status, name).toBe(200);
      expect(res.headers['content-type']).toBe('application/pdf');
      expect(res.body.subarray(0, 5).toString()).toBe('%PDF-');
      expect(res.body.subarray(-6).toString()).toContain('%%EOF');
    }
    expect((await pdf(await authToken(member), `/api/exports/gym/${gym.id}/members.pdf`)).status).toBe(403);
  });

  it('cuts the date range at midnight in India', async () => {
    const { user, gym } = await seedAdmin();
    const token = await authToken(user);
    const expense = (description: string, date: string) => prisma.expense.create({ data: { gymId: gym.id, category: 'MISC', description, amount: 1, date: new Date(date) } });
    await expense('one am on the 1st', '2026-02-28T19:30:00Z');
    await expense('one am on the 2nd', '2026-03-01T19:30:00Z');
    const { text } = await get(token, `/gym/${gym.id}/expenses.csv?from=2026-03-01&to=2026-03-01`);
    expect(text).toContain('one am on the 1st');
    expect(text).not.toContain('one am on the 2nd');
  });

  it('guards the revenue CSV against formulas', async () => {
    const { user, gym } = await seedAdmin();
    const { user: member, details } = await seedMember(gym.id);
    await prisma.user.update({ where: { id: member.id }, data: { username: '=1+1' } });
    await prisma.fee.create({ data: { gymId: gym.id, memberId: details.id, amount: 10, dueDate: new Date() } });
    const res = await authGet(await authToken(user), `/api/reports/gym/${gym.id}/revenue?format=csv`);
    expect(res.text).toContain(",'=1+1,");
  });

  it('gives a payslip PDF to its owner and its employee only', async () => {
    const { user, gym } = await seedAdmin();
    const { user: trainer } = await seedTrainer(gym.id);
    const { user: otherTrainer } = await seedTrainer(gym.id);
    const token = await authToken(user);
    const body = { userId: trainer.id, month: 3, year: 2026, basicSalary: 1000, deductions: 2000 };
    expect((await authPost(token, `/api/payslips/gym/${gym.id}`, body)).status).toBe(400);
    const slip = (await authPost(token, `/api/payslips/gym/${gym.id}`, { ...body, deductions: 100 })).body;
    const path = `/api/payslips/${slip.id}/pdf`;
    expect((await pdf(token, path)).status).toBe(200);
    expect((await pdf(await authToken(trainer), path)).status).toBe(200);
    expect((await pdf(await authToken(otherTrainer), path)).status).toBe(404);
    expect((await pdf(await authToken((await seedAdmin()).user), path)).status).toBe(404);
  });

  it('gives a subscription invoice PDF to that gym only', async () => {
    const { user, gym } = await seedAdmin();
    const admin = await authToken(await seedSuperAdmin());
    const sub = await prisma.gymSubscription.findFirstOrThrow({ where: { gymId: gym.id } });
    const invoice = (await authPost(admin, '/api/saas/invoices/generate', { subscriptionId: sub.id })).body;
    expect(Number(invoice.total)).toBe(Number(sub.amount));
    expect(Number(invoice.subtotal) + Number(invoice.cgst) + Number(invoice.sgst)).toBeCloseTo(Number(sub.amount), 2);
    const again = (await authPost(admin, '/api/saas/invoices/generate', { subscriptionId: sub.id })).body;
    expect(again.id).toBe(invoice.id);
    expect((await pdf(await authToken(user), `/api/saas/invoices/${invoice.id}/pdf`)).status).toBe(200);
    expect((await pdf(await authToken((await seedAdmin()).user), `/api/saas/invoices/${invoice.id}/pdf`)).status).toBe(404);
  });

  it('dates a fee on the day it is marked paid', async () => {
    const { user, gym } = await seedAdmin();
    const { details } = await seedMember(gym.id);
    const fee = await prisma.fee.create({ data: { gymId: gym.id, memberId: details.id, amount: 10, status: 'PENDING', paymentDate: new Date('2026-01-05'), dueDate: new Date('2026-01-10') } });
    const res = await authPut(await authToken(user), `/api/fees/${fee.id}`, { status: 'PAID' });
    expect(res.status).toBe(200);
    expect(Date.now() - Date.parse(res.body.paymentDate)).toBeLessThan(60_000);
  });
});

describe('CSV exports', () => {
  it('exports the owner\'s members as escaped CSV and logs it', async () => {
    const { user, gym } = await seedAdmin();
    const { user: member } = await seedMember(gym.id);
    await prisma.user.update({ where: { id: member.id }, data: { username: '=HYPERLINK("x"),Raj\nSingh' } });

    const res = await get(await authToken(user), `/gym/${gym.id}/members.csv`);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/^text\/csv/);
    expect(res.headers['content-disposition']).toMatch(/^attachment; filename="members-/);
    expect(res.text).toContain(`"'=HYPERLINK(""x""),Raj\nSingh",${member.email}`);

    const log = await prisma.auditLog.findFirst({ where: { action: 'EXPORT_CSV', userId: user.id } });
    expect(log?.entity).toBe('Member');
  });

  it('exports payments, attendance, expenses and bookings for the gym only', async () => {
    const { user, gym } = await seedAdmin();
    const { gym: other } = await seedAdmin();
    await prisma.expense.create({ data: { gymId: gym.id, category: 'RENT', description: 'March rent', amount: 5000 } });
    await prisma.expense.create({ data: { gymId: other.id, category: 'RENT', description: 'Elsewhere', amount: 1 } });
    const token = await authToken(user);

    const expenses = await get(token, `/gym/${gym.id}/expenses.csv?category=RENT`);
    expect(expenses.text).toContain('March rent');
    expect(expenses.text).not.toContain('Elsewhere');

    for (const kind of ['payments', 'attendance', 'bookings']) {
      const res = await get(token, `/gym/${gym.id}/${kind}.csv`);
      expect(res.status).toBe(200);
      expect(res.text.split('\r\n')).toHaveLength(2);
    }
    expect((await get(token, `/gym/${gym.id}/payments.csv?from=nope`)).status).toBe(400);
  });

  it('refuses another owner\'s gym and non-owners', async () => {
    const { user, gym } = await seedAdmin();
    const { gym: otherGym } = await seedAdmin();
    const { user: member } = await seedMember(gym.id);
    const token = await authToken(user);

    expect((await get(token, `/gym/${otherGym.id}/members.csv`)).status).toBe(403);
    expect((await get(token, '/gym/00000000-0000-4000-8000-000000000000/members.csv')).status).toBe(404);
    expect((await get(token, '/users.csv')).status).toBe(403);
    expect((await get(await authToken(member), `/gym/${gym.id}/members.csv`)).status).toBe(403);
    expect((await agent.get(`/api/exports/gym/${gym.id}/members.csv`)).status).toBe(401);
  });

  it('lets the super admin export users and gyms', async () => {
    const admin = await seedSuperAdmin();
    const { user, gym } = await seedAdmin();
    const token = await authToken(admin);

    const users = await get(token, '/users.csv?role=GYM_ADMIN');
    expect(users.status).toBe(200);
    expect(users.text).toContain(user.email);
    expect(users.text).not.toContain(admin.email);

    const gyms = await get(token, '/gyms.csv');
    expect(gyms.text).toContain(gym.name);
    expect(await prisma.auditLog.count({ where: { action: 'EXPORT_CSV', userId: admin.id } })).toBe(2);
  });
});
