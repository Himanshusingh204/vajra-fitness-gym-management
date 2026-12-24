import { Response } from 'express';
import { AuthRequest } from '../middlewares/auth.middleware';
import { logAudit } from '../utils/audit';
import { buildSaleReceipt, sendPdf } from '../utils/pdf';
import { prisma } from '../utils/prisma';
import { canAccessGym } from '../utils/tenant';

const ownSale = async (req: AuthRequest) => {
  const sale = await prisma.sale.findUnique({
    where: { id: req.params.id as string },
    include: { items: { include: { product: { select: { name: true } } } }, gym: { select: { name: true, address: true, gstNumber: true } } },
  });
  return sale && (await canAccessGym(req.user, sale.gymId)) ? sale : null;
};

export const getSaleReceipt = async (req: AuthRequest, res: Response) => {
  const sale = await ownSale(req);
  if (!sale) return res.status(404).json({ error: 'Sale not found' });
  sendPdf(res, `sale-${sale.id.slice(0, 8)}.pdf`, (doc) =>
    buildSaleReceipt(doc, {
      id: sale.id,
      soldAt: sale.createdAt,
      refunded: sale.status === 'REFUNDED',
      gym: sale.gym,
      items: sale.items.map((i) => ({ name: i.product.name, quantity: i.quantity, unitPrice: i.unitPrice.toNumber(), total: i.total.toNumber() })),
      discount: sale.discount.toNumber(),
      tax: sale.tax.toNumber(),
      finalAmount: sale.finalAmount.toNumber(),
      paymentMethod: sale.paymentMethod,
    }),
  );
};

// The whole sale goes back: the items return to stock once, and it leaves the month's income.
export const refundSale = async (req: AuthRequest, res: Response) => {
  const sale = await ownSale(req);
  if (!sale) return res.status(404).json({ error: 'Sale not found' });
  const refunded = await prisma.$transaction(async (tx) => {
    const { count } = await tx.sale.updateMany({ where: { id: sale.id, status: 'COMPLETED' }, data: { status: 'REFUNDED' } });
    if (!count) return false;
    for (const item of sale.items) await tx.product.update({ where: { id: item.productId }, data: { stock: { increment: item.quantity } } });
    return true;
  });
  if (!refunded) return res.status(409).json({ error: 'This sale was already refunded' });
  await logAudit({ action: 'SALE_REFUNDED', entity: 'Sale', entityId: sale.id, details: JSON.stringify({ amount: sale.finalAmount }), userId: req.user?.userId ?? null });
  res.json({ id: sale.id, gymId: sale.gymId, status: 'REFUNDED' });
};
