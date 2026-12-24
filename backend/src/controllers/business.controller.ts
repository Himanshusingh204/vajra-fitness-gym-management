import { Response } from 'express';
import { AuthRequest } from '../middlewares/auth.middleware';
import { prisma } from '../utils/prisma';
import { canAccessGym } from '../utils/tenant';
import { APP_TIMEZONE, endOfMonthIn, monthIndexIn, startOfMonthIn } from '../utils/time';

const MONTHS_SHOWN = 6;
const monthKey = (index: number) => `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;

type Row = { month: string; source: 'fees' | 'sales' | 'expenses' | 'salaries' | 'purchases'; part: string | null; total: number };

/**
 * Money in and out of a gym, counted on the day it moved: fees and shop sales in; expenses, salaries and
 * supplier bills out. Also what is still owed both ways, and the stock on the shelf.
 */
export const businessSummary = async (req: AuthRequest, res: Response) => {
  const gymId = req.params.gymId as string;
  if (!(await canAccessGym(req.user, gymId))) return res.status(403).json({ error: 'Unauthorized' });

  const now = new Date();
  const back = Number(req.query.monthsBack ?? 0);
  const from = startOfMonthIn(now, back + MONTHS_SHOWN - 1);
  const to = endOfMonthIn(now, back);

  const [rows, unpaidFees, unpaidOrders, unpaidSalaries, products] = await Promise.all([
    // Dates are stored in UTC; months are the gym's.
    prisma.$queryRaw<Row[]>`
      SELECT to_char(moved."at" AT TIME ZONE 'UTC' AT TIME ZONE ${APP_TIMEZONE}, 'YYYY-MM') AS month, source, part, SUM(amount)::float8 AS total
      FROM (
        SELECT "paymentDate" AS "at", 'fees' AS source, "paymentMethod" AS part, amount FROM "Fee" WHERE "gymId" = ${gymId} AND status = 'PAID'
        UNION ALL
        SELECT "createdAt", 'sales', "paymentMethod", "finalAmount" FROM "Sale" WHERE "gymId" = ${gymId} AND status = 'COMPLETED'
        UNION ALL
        SELECT date, 'expenses', category, amount FROM "Expense" WHERE "gymId" = ${gymId}
        UNION ALL
        SELECT "paidAt", 'salaries', NULL, "netPay" FROM "Payslip" WHERE "gymId" = ${gymId} AND status = 'PAID'
        UNION ALL
        SELECT "paidAt", 'purchases', NULL, total FROM "PurchaseOrder" WHERE "gymId" = ${gymId} AND "paidAt" IS NOT NULL
      ) AS moved
      WHERE moved."at" >= ${from} AND moved."at" <= ${to}
      GROUP BY 1, 2, 3`,
    prisma.fee.aggregate({ where: { gymId, status: { in: ['PENDING', 'OVERDUE', 'PARTIAL'] } }, _sum: { amount: true }, _count: true }),
    prisma.purchaseOrder.aggregate({ where: { gymId, paidAt: null, status: { not: 'CANCELLED' } }, _sum: { total: true }, _count: true }),
    prisma.payslip.aggregate({ where: { gymId, status: { not: 'PAID' } }, _sum: { netPay: true }, _count: true }),
    prisma.product.findMany({ where: { gymId, isActive: true }, select: { id: true, name: true, stock: true, minimumStock: true, purchasePrice: true }, orderBy: { stock: 'asc' } }),
  ]);

  const sum = (match: (r: Row) => boolean) => Math.round(rows.filter(match).reduce((n, r) => n + r.total, 0) * 100) / 100;
  const totals = (month: string) => {
    const of = (source: Row['source']) => sum((r) => r.month === month && r.source === source);
    const line = { fees: of('fees'), sales: of('sales'), expenses: of('expenses'), salaries: of('salaries'), purchases: of('purchases') };
    const moneyIn = Math.round((line.fees + line.sales) * 100) / 100;
    const moneyOut = Math.round((line.expenses + line.salaries + line.purchases) * 100) / 100;
    return { month, ...line, moneyIn, moneyOut, profit: Math.round((moneyIn - moneyOut) * 100) / 100 };
  };
  const last = monthIndexIn(now) - back;
  const month = monthKey(last);
  const split = (sources: Row['source'][]) => {
    const parts = new Map<string, number>();
    for (const r of rows) if (r.month === month && sources.includes(r.source)) parts.set(r.part ?? 'OTHER', (parts.get(r.part ?? 'OTHER') ?? 0) + r.total);
    return [...parts].map(([name, total]) => ({ name, total: Math.round(total * 100) / 100 })).sort((a, b) => b.total - a.total);
  };

  res.json({
    current: totals(month),
    months: Array.from({ length: MONTHS_SHOWN }, (_, i) => totals(monthKey(last - (MONTHS_SHOWN - 1) + i))),
    byMethod: split(['fees', 'sales']),
    byCategory: split(['expenses']),
    toCollect: { total: Number(unpaidFees._sum.amount ?? 0), count: unpaidFees._count },
    toPay: {
      suppliers: { total: Number(unpaidOrders._sum.total ?? 0), count: unpaidOrders._count },
      salaries: { total: Number(unpaidSalaries._sum.netPay ?? 0), count: unpaidSalaries._count },
    },
    stock: {
      value: Math.round(products.reduce((n, p) => n + Number(p.purchasePrice) * p.stock, 0) * 100) / 100,
      low: products.filter((p) => p.stock <= p.minimumStock).slice(0, 20).map(({ id, name, stock, minimumStock }) => ({ id, name, stock, minimumStock })),
    },
  });
};
