import { Response } from 'express';
import { AuthRequest } from '../middlewares/auth.middleware';
import { prisma } from '../utils/prisma';
import { canAccessGym } from '../utils/tenant';
import { logAudit } from '../utils/audit';

const audit = (req: AuthRequest, action: string, id: string, details: object = {}) =>
  logAudit({ action, entity: 'PurchaseOrder', entityId: id, details: JSON.stringify(details), userId: req.user?.userId ?? null });

export const getPurchases = async (req: AuthRequest, res: Response) => {
  const gymId = req.params.gymId as string;
  if (!(await canAccessGym(req.user, gymId))) return res.status(403).json({ error: 'Unauthorized' });
  res.json(await prisma.purchaseOrder.findMany({ where: { gymId }, include: { items: true }, orderBy: { createdAt: 'desc' }, take: 300 }));
};

type Line = { productId: string; quantity: number; unitCost: number };

export const createPurchase = async (req: AuthRequest, res: Response) => {
  const gymId = req.params.gymId as string;
  if (!(await canAccessGym(req.user, gymId))) return res.status(403).json({ error: 'Unauthorized' });
  const { supplierId, notes, items } = req.body as { supplierId: string; notes?: string | null; items: Line[] };

  const [supplier, products] = await Promise.all([
    prisma.supplier.findFirst({ where: { id: supplierId, gymId } }),
    prisma.product.findMany({ where: { id: { in: items.map((i) => i.productId) }, gymId, isActive: true }, select: { id: true, name: true } }),
  ]);
  if (!supplier) return res.status(400).json({ error: 'Supplier does not belong to this gym' });
  const names = new Map(products.map((p) => [p.id, p.name]));
  if (items.some((i) => !names.has(i.productId))) return res.status(400).json({ error: 'A product on this order was not found' });

  const paise = items.reduce((sum, i) => sum + Math.round(i.unitCost * 100) * i.quantity, 0);
  const order = await prisma.purchaseOrder.create({
    data: {
      gymId,
      supplierId,
      supplierName: supplier.name,
      notes: notes || null,
      total: paise / 100,
      items: { create: items.map((i) => ({ ...i, name: names.get(i.productId)! })) },
    },
    include: { items: true },
  });
  await audit(req, 'PURCHASE_ORDERED', order.id, { total: order.total });
  res.status(201).json(order);
};

const ownOrder = async (req: AuthRequest) => {
  const order = await prisma.purchaseOrder.findUnique({ where: { id: req.params.id as string }, include: { items: true } });
  return order && (await canAccessGym(req.user, order.gymId)) ? order : null;
};
const answer = async (res: Response, id: string) => res.json(await prisma.purchaseOrder.findUnique({ where: { id }, include: { items: true } }));

// The goods arrived: stock goes up once, and the product's cost becomes what was paid this time.
export const receivePurchase = async (req: AuthRequest, res: Response) => {
  const order = await ownOrder(req);
  if (!order) return res.status(404).json({ error: 'Purchase not found' });
  const received = await prisma.$transaction(async (tx) => {
    const { count } = await tx.purchaseOrder.updateMany({ where: { id: order.id, status: 'ORDERED' }, data: { status: 'RECEIVED', receivedAt: new Date() } });
    if (!count) return false;
    for (const item of order.items) {
      if (!item.productId) continue;
      await tx.product.update({ where: { id: item.productId }, data: { stock: { increment: item.quantity }, purchasePrice: item.unitCost } });
    }
    return true;
  });
  if (!received) return res.status(409).json({ error: 'This purchase was already received or cancelled' });
  await audit(req, 'PURCHASE_RECEIVED', order.id);
  await answer(res, order.id);
};

export const payPurchase = async (req: AuthRequest, res: Response) => {
  const order = await ownOrder(req);
  if (!order) return res.status(404).json({ error: 'Purchase not found' });
  const { count } = await prisma.purchaseOrder.updateMany({
    where: { id: order.id, paidAt: null, status: { not: 'CANCELLED' } },
    data: { paidAt: new Date(), paymentMethod: req.body.paymentMethod },
  });
  if (!count) return res.status(409).json({ error: 'This purchase was already paid or cancelled' });
  await audit(req, 'PURCHASE_PAID', order.id, { total: order.total, paymentMethod: req.body.paymentMethod });
  await answer(res, order.id);
};

export const cancelPurchase = async (req: AuthRequest, res: Response) => {
  const order = await ownOrder(req);
  if (!order) return res.status(404).json({ error: 'Purchase not found' });
  const { count } = await prisma.purchaseOrder.updateMany({ where: { id: order.id, status: 'ORDERED', paidAt: null }, data: { status: 'CANCELLED' } });
  if (!count) return res.status(409).json({ error: 'Only an unpaid order that has not arrived can be cancelled' });
  await audit(req, 'PURCHASE_CANCELLED', order.id);
  await answer(res, order.id);
};
