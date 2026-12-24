import { Router, Request, Response, NextFunction } from 'express';
import {
  getProducts, createProduct, updateProduct, deleteProduct,
  getCategories, createCategory,
  createSale, getSales,
  getSuppliers, createSupplier, updateSupplier, deleteSupplier,
} from '../controllers/inventory.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { getSaleReceipt, refundSale } from '../controllers/sale.controller';
import { cancelPurchase, createPurchase, getPurchases, payPurchase, receivePurchase } from '../controllers/purchase.controller';
import { gymIdParams, idParams, imageRef, productIdParams, supplierSchema } from '../utils/validators';
import { z } from 'zod';

const router = Router();

const asyncHandler = (fn: Function) => (req: Request, res: Response, next: NextFunction) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

const productSchema = z.object({
  name: z.string().trim().min(2).max(200),
  sku: z.string().trim().max(50).optional().nullable(),
  description: z.string().trim().max(500).optional().nullable(),
  imageUrl: imageRef.optional().nullable(),
  purchasePrice: z.number().min(0).max(1e8).optional(),
  sellingPrice: z.number().min(0).max(1e8).optional(),
  stock: z.number().int().min(0).optional(),
  minimumStock: z.number().int().min(0).optional(),
  expiryDate: z.string().optional().nullable(),
  batchNumber: z.string().trim().max(100).optional().nullable(),
  categoryId: z.string().uuid().optional().nullable(),
  supplierId: z.string().uuid().optional().nullable(),
});

const categorySchema = z.object({
  name: z.string().trim().min(2).max(100),
});

const saleSchema = z.object({
  items: z.array(z.object({
    productId: z.string().uuid(),
    quantity: z.number().int().positive(),
  })).min(1),
  discount: z.number().min(0).max(1e8).optional(),
  tax: z.number().min(0).max(1e8).optional(),
  paymentMethod: z.enum(['CASH', 'UPI', 'CARD', 'BANK_TRANSFER', 'OTHER']).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
});

// All inventory routes require GYM_ADMIN role
router.use(authenticate, authorize(['GYM_ADMIN', 'SUPER_ADMIN']));

// Products
router.get('/gym/:gymId/products', validate(gymIdParams, ['params']), asyncHandler(getProducts));
router.post('/gym/:gymId/products', validate(gymIdParams, ['params']), validate(productSchema), asyncHandler(createProduct));
router.put('/products/:id', validate(productIdParams, ['params']), validate(productSchema.partial()), asyncHandler(updateProduct));
router.delete('/products/:id', validate(productIdParams, ['params']), asyncHandler(deleteProduct));

// Categories
router.get('/gym/:gymId/categories', validate(gymIdParams, ['params']), asyncHandler(getCategories));
router.post('/gym/:gymId/categories', validate(gymIdParams, ['params']), validate(categorySchema), asyncHandler(createCategory));

// Suppliers
router.get('/gym/:gymId/suppliers', validate(gymIdParams, ['params']), asyncHandler(getSuppliers));
router.post('/gym/:gymId/suppliers', validate(gymIdParams, ['params']), validate(supplierSchema), asyncHandler(createSupplier));
router.put('/suppliers/:id', validate(idParams, ['params']), validate(supplierSchema.partial()), asyncHandler(updateSupplier));
router.delete('/suppliers/:id', validate(idParams, ['params']), asyncHandler(deleteSupplier));

// POS: Sales
router.get('/gym/:gymId/sales', validate(gymIdParams, ['params']), asyncHandler(getSales));
router.get('/sales/:id/receipt', validate(idParams, ['params']), asyncHandler(getSaleReceipt));
router.post('/sales/:id/refund', validate(idParams, ['params']), asyncHandler(refundSale));
router.post('/gym/:gymId/sales', validate(gymIdParams, ['params']), validate(saleSchema), asyncHandler(createSale));

// Stock ordered from suppliers
const purchaseSchema = z.object({
  supplierId: z.uuid('Choose a supplier'),
  notes: z.string().trim().max(500).optional().nullable(),
  items: z
    .array(z.object({ productId: z.uuid(), quantity: z.number().int().positive().max(100_000), unitCost: z.number().min(0).max(1e6) }))
    .min(1, 'Add at least one product')
    .max(100)
    .refine((items) => new Set(items.map((i) => i.productId)).size === items.length, 'Each product can be on an order once'),
});
const payPurchaseSchema = z.object({ paymentMethod: z.enum(['CASH', 'UPI', 'CARD', 'BANK_TRANSFER', 'OTHER']) });
router.get('/gym/:gymId/purchases', validate(gymIdParams, ['params']), asyncHandler(getPurchases));
router.post('/gym/:gymId/purchases', validate(gymIdParams, ['params']), validate(purchaseSchema), asyncHandler(createPurchase));
router.post('/purchases/:id/receive', validate(idParams, ['params']), asyncHandler(receivePurchase));
router.post('/purchases/:id/pay', validate(idParams, ['params']), validate(payPurchaseSchema), asyncHandler(payPurchase));
router.post('/purchases/:id/cancel', validate(idParams, ['params']), asyncHandler(cancelPurchase));

export default router;
