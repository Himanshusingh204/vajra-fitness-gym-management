import api from '../services/api';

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

export const getBusiness = async (gymId: string, monthsBack: number) =>
  (await api.get<Business>(`/reports/gym/${gymId}/business`, { params: { monthsBack } })).data;

export type Purchase = {
  id: string;
  supplierName: string;
  total: string | number;
  status: 'ORDERED' | 'RECEIVED' | 'CANCELLED';
  paidAt: string | null;
  paymentMethod: string | null;
  notes: string | null;
  createdAt: string;
  items: { id: string; name: string; quantity: number; unitCost: string | number }[];
};
export type PurchaseInput = { supplierId: string; notes?: string; items: { productId: string; quantity: number; unitCost: number }[] };

export const getPurchases = async (gymId: string) => (await api.get<Purchase[]>(`/inventory/gym/${gymId}/purchases`)).data;
export const createPurchase = async (gymId: string, body: PurchaseInput) => (await api.post<Purchase>(`/inventory/gym/${gymId}/purchases`, body)).data;
export const updatePurchase = async (id: string, action: 'receive' | 'pay' | 'cancel', paymentMethod?: string) =>
  (await api.post<Purchase>(`/inventory/purchases/${id}/${action}`, action === 'pay' ? { paymentMethod } : {})).data;
