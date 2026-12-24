import { describe, expect, it } from 'vitest';
import { prisma } from '../src/utils/prisma';
import { monthIndexIn, startOfMonthIn } from '../src/utils/time';
import { authGet, authPost, authPut, authToken, seedAdmin, seedMember, seedSubscription } from './helpers';

const setup = async () => {
  const { user, gym } = await seedAdmin();
  await seedSubscription(gym.id, 50, 50, 50);
  const owner = await authToken(user);
  const supplier = await prisma.supplier.create({ data: { gymId: gym.id, name: 'Fit Foods' } });
  const product = await prisma.product.create({ data: { gymId: gym.id, name: 'Whey 1kg', stock: 2, minimumStock: 5, purchasePrice: 900, sellingPrice: 1500 } });
  return { user, gym, owner, supplier, product };
};
const url = (gymId: string) => `/api/inventory/gym/${gymId}/purchases`;

describe('Purchases', () => {
  it('adds stock once and records the payment once', async () => {
    const { gym, owner, supplier, product } = await setup();
    const order = await authPost(owner, url(gym.id), { supplierId: supplier.id, items: [{ productId: product.id, quantity: 3, unitCost: 1000.1 }] });
    expect(order.status).toBe(201);
    expect(Number(order.body.total)).toBe(3000.3);

    const act = (what: string, body = {}) => authPost(owner, `/api/inventory/purchases/${order.body.id}/${what}`, body);
    const received = await Promise.all([act('receive'), act('receive')]);
    expect(received.map((r) => r.status).sort()).toEqual([200, 409]);
    const stocked = await prisma.product.findUniqueOrThrow({ where: { id: product.id } });
    expect(stocked.stock).toBe(5);
    expect(Number(stocked.purchasePrice)).toBe(1000.1);

    expect((await act('cancel')).status).toBe(409);
    expect((await act('pay')).status).toBe(400);
    expect((await act('pay', { paymentMethod: 'UPI' })).status).toBe(200);
    expect((await act('pay', { paymentMethod: 'UPI' })).status).toBe(409);
  });

  it('refuses bad orders and other gyms', async () => {
    const a = await setup();
    const b = await setup();
    const line = { productId: a.product.id, quantity: 1, unitCost: 10 };
    expect((await authPost(a.owner, url(a.gym.id), { supplierId: b.supplier.id, items: [line] })).status).toBe(400);
    expect((await authPost(a.owner, url(a.gym.id), { supplierId: a.supplier.id, items: [{ ...line, productId: b.product.id }] })).status).toBe(400);
    expect((await authPost(a.owner, url(a.gym.id), { supplierId: a.supplier.id, items: [line, line] })).status).toBe(400);
    expect((await authPost(b.owner, url(a.gym.id), { supplierId: a.supplier.id, items: [line] })).status).toBe(403);
    expect((await authGet(b.owner, url(a.gym.id))).status).toBe(403);
    const order = await authPost(a.owner, url(a.gym.id), { supplierId: a.supplier.id, items: [line] });
    for (const what of ['receive', 'cancel']) expect((await authPost(b.owner, `/api/inventory/purchases/${order.body.id}/${what}`, {})).status).toBe(404);
    expect((await authPost(a.owner, `/api/inventory/purchases/${order.body.id}/cancel`, {})).status).toBe(200);
    expect((await authPost(a.owner, `/api/inventory/purchases/${order.body.id}/receive`, {})).status).toBe(409);
  });
});

describe('Money in and out', () => {
  it('adds up what moved this month, in the gym’s own calendar', async () => {
    const { user, gym, owner, supplier, product } = await setup();
    const { details } = await seedMember(gym.id);
    const start = startOfMonthIn(new Date());
    const justBefore = new Date(start.getTime() - 1);
    const dueDate = new Date();
    const fee = { gymId: gym.id, memberId: details.id, dueDate };
    await prisma.fee.createMany({
      data: [
        { ...fee, amount: 2000, status: 'PAID', paymentMethod: 'UPI', paymentDate: start },
        { ...fee, amount: 999, status: 'PAID', paymentDate: justBefore },
        { ...fee, amount: 500, status: 'PENDING' },
      ],
    });
    await prisma.sale.createMany({
      data: [
        { gymId: gym.id, total: 1500, finalAmount: 1500, paymentMethod: 'CASH' },
        { gymId: gym.id, total: 700, finalAmount: 700, status: 'REFUNDED' },
      ],
    });
    await prisma.expense.create({ data: { gymId: gym.id, category: 'RENT', description: 'Rent', amount: 1000 } });
    const pay = { gymId: gym.id, userId: user.id, month: 1, year: 2026, basicSalary: 400, netPay: 400 };
    await prisma.payslip.createMany({ data: [{ ...pay, status: 'PAID', paidAt: new Date() }, { ...pay, status: 'PENDING' }] });
    const bill = { gymId: gym.id, supplierId: supplier.id, supplierName: supplier.name, total: 300 };
    await prisma.purchaseOrder.createMany({ data: [{ ...bill, paidAt: new Date() }, bill, { ...bill, status: 'CANCELLED' }] });

    const { status, body } = await authGet(owner, `/api/reports/gym/${gym.id}/business`);
    expect(status).toBe(200);
    expect(body.current).toMatchObject({ fees: 2000, sales: 1500, expenses: 1000, salaries: 400, purchases: 300, moneyIn: 3500, moneyOut: 1700, profit: 1800 });
    expect(body.months).toHaveLength(6);
    expect(body.months[4]).toMatchObject({ fees: 999, profit: 999 });
    const index = monthIndexIn(new Date());
    expect(body.current.month).toBe(`${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`);
    expect(body.byMethod).toEqual([{ name: 'UPI', total: 2000 }, { name: 'CASH', total: 1500 }]);
    expect(body.byCategory).toEqual([{ name: 'RENT', total: 1000 }]);
    expect(body.toCollect).toEqual({ total: 500, count: 1 });
    expect(body.toPay).toEqual({ suppliers: { total: 300, count: 1 }, salaries: { total: 400, count: 1 } });
    expect(body.stock).toMatchObject({ value: 1800, low: [{ id: product.id, stock: 2 }] });

    const earlier = await authGet(owner, `/api/reports/gym/${gym.id}/business?monthsBack=1`);
    expect(earlier.body.current).toMatchObject({ fees: 999, sales: 0, moneyOut: 0 });
    expect((await authGet((await setup()).owner, `/api/reports/gym/${gym.id}/business`)).status).toBe(403);
  });
});

describe('Shop sales', () => {
  it('refunds once, puts the items back and prints a receipt', async () => {
    const { gym, owner, product } = await setup();
    const other = await setup();
    const sold = await authPost(owner, `/api/inventory/gym/${gym.id}/sales`, { items: [{ productId: product.id, quantity: 2 }], paymentMethod: 'CASH' });
    const path = `/api/inventory/sales/${sold.body.id}`;
    const receipt = await authGet(owner, `${path}/receipt`);
    expect(receipt.headers['content-type']).toBe('application/pdf');
    expect((await authGet(other.owner, `${path}/receipt`)).status).toBe(404);
    expect((await authPost(other.owner, `${path}/refund`, {})).status).toBe(404);

    const both = await Promise.all([authPost(owner, `${path}/refund`, {}), authPost(owner, `${path}/refund`, {})]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).stock).toBe(2);
    expect((await authGet(owner, `/api/reports/gym/${gym.id}/business`)).body.current.sales).toBe(0);
  });

  it('keeps a photo link only when it is a picture address', async () => {
    const { gym, owner, product } = await setup();
    const save = (imageUrl: string | null) => authPut(owner, `/api/inventory/products/${product.id}`, { imageUrl });
    expect((await save('/api/images/6f4408eb-986e-4884-919f-2d6002907afb')).body.imageUrl).toContain('/api/images/');
    expect((await save('javascript:alert(1)')).status).toBe(400);
    expect((await save(null)).body.imageUrl).toBeNull();
    expect((await authPost(owner, `/api/equipment/gym/${gym.id}`, { name: 'Treadmill', imageUrl: '/samples/treadmill.webp' })).body.imageUrl).toBe('/samples/treadmill.webp');
  });

  it('lists one member’s visits', async () => {
    const { gym, owner } = await setup();
    const [a, b] = [await seedMember(gym.id), await seedMember(gym.id)];
    await prisma.attendance.createMany({ data: [a, a, b].map((m, i) => ({ gymId: gym.id, memberId: m.details.id, checkIn: new Date(Date.now() - i * 86_400_000), status: 'PRESENT' })) });
    const visits = await authGet(owner, `/api/attendance/gym/${gym.id}?memberId=${a.details.id}`);
    expect(visits.body.total).toBe(2);
  });
});
