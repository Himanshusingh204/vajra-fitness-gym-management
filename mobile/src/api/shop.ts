import { api } from './session';
import type { Money } from './types';

type Part = { name: string; total: number };
type Owed = { total: number; count: number };
export type MonthTotals = {
  month: string; // 2026-12
  fees: number;
  sales: number;
  expenses: number;
  salaries: number;
  purchases: number;
  moneyIn: number;
  moneyOut: number;
  profit: number;
};
export type Business = {
  current: MonthTotals;
  months: MonthTotals[];
  byMethod: Part[];
  byCategory: Part[];
  toCollect: Owed;
  toPay: { suppliers: Owed; salaries: Owed };
  stock: { value: number; low: { id: string; name: string; stock: number; minimumStock: number }[] };
};
export const getBusiness = (gymId: string, monthsBack: number) => api.get<Business>(`/reports/gym/${gymId}/business`, { monthsBack });

export type Product = { id: string; name: string; sellingPrice: Money; stock: number; minimumStock: number; imageUrl?: string | null };
export const getProducts = (gymId: string) => api.get<Product[]>(`/inventory/gym/${gymId}/products`);
export const sell = (gymId: string, items: { productId: string; quantity: number }[], paymentMethod: string) =>
  api.post<{ finalAmount: Money }>(`/inventory/gym/${gymId}/sales`, { items, paymentMethod });

export type Purchase = {
  id: string;
  supplierName: string;
  total: Money;
  status: 'ORDERED' | 'RECEIVED' | 'CANCELLED';
  paidAt: string | null;
  createdAt: string;
  items: { id: string; name: string; quantity: number }[];
};
export const getPurchases = (gymId: string) => api.get<Purchase[]>(`/inventory/gym/${gymId}/purchases`);
export const updatePurchase = (id: string, action: 'receive' | 'pay', paymentMethod?: string) =>
  api.post(`/inventory/purchases/${id}/${action}`, paymentMethod ? { paymentMethod } : {});
