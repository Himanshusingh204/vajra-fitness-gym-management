import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ClipboardList, Plus, X } from 'lucide-react';
import { createPurchase, getPurchases, updatePurchase, type Purchase } from '../../api/business.api';
import type { Product, Supplier } from '../../api/inventory.api';
import EmptyState from '../../components/ui/EmptyState';
import StatusBadge from '../../components/ui/StatusBadge';
import { useListFilter } from '../../components/ui/useListFilter';
import { errorText } from '../../utils/errorText';

type Line = { productId: string; quantity: string; unitCost: string };
const BLANK: Line = { productId: '', quantity: '1', unitCost: '' };
const rupees = (n: string | number) => `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const METHODS = { CASH: 'Cash', UPI: 'UPI', CARD: 'Card', BANK_TRANSFER: 'Bank transfer', OTHER: 'Other' };

/** Stock ordered from suppliers: order it, receive it into stock, pay the bill. */
export default function Purchases({ gymId, products, suppliers }: { gymId: string; products: Product[]; suppliers: Supplier[] }) {
  const qc = useQueryClient();
  const [supplierId, setSupplierId] = useState('');
  const [lines, setLines] = useState<Line[]>([BLANK]);
  const [paying, setPaying] = useState<string | null>(null);
  const { data: purchases } = useQuery({ queryKey: ['purchases', gymId], queryFn: () => getPurchases(gymId) });
  const refresh = () => {
    for (const key of ['purchases', 'inventory-products', 'business']) qc.invalidateQueries({ queryKey: [key, gymId] });
  };
  const order = useMutation({
    mutationFn: () => createPurchase(gymId, { supplierId, items: lines.map((l) => ({ productId: l.productId, quantity: Number(l.quantity), unitCost: Number(l.unitCost) })) }),
    onSuccess: () => { setSupplierId(''); setLines([BLANK]); refresh(); },
  });
  const act = useMutation({
    mutationFn: ({ id, action, method }: { id: string; action: 'receive' | 'pay' | 'cancel'; method?: string }) => updatePurchase(id, action, method),
    onSuccess: () => setPaying(null),
    onSettled: refresh,
  });
  const list = useListFilter<Purchase>(purchases, {
    name: 'purchases',
    text: (p) => `${p.supplierName} ${p.items.map((i) => i.name).join(' ')}`,
    group: (p) => (p.status !== 'CANCELLED' && !p.paidAt ? 'UNPAID' : p.status),
  });
  const change = (i: number, patch: Partial<Line>) => setLines(lines.map((l, at) => (at === i ? { ...l, ...patch } : l)));
  const total = lines.reduce((sum, l) => sum + Number(l.quantity) * Number(l.unitCost), 0);

  return (
    <section className="overflow-hidden rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] px-6 py-4">
        <h2 className="text-lg font-bold dark:text-white">Purchases ({purchases?.length ?? 0})</h2>
        {list.controls}
      </div>

      {suppliers.length === 0 || products.length === 0 ? (
        <p className="border-b border-[var(--color-border)] p-6 text-sm text-[var(--color-muted)]">Add a product and a supplier on this page first, then order stock here.</p>
      ) : (
        <form className="space-y-3 border-b border-[var(--color-border)] p-6" onSubmit={(e) => { e.preventDefault(); order.mutate(); }}>
          <select required aria-label="Supplier" className="input-field sm:max-w-xs" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
            <option value="">Choose a supplier</option>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          {lines.map((line, i) => (
            <div key={i} className="grid grid-cols-[1fr_1fr_auto] gap-2 sm:grid-cols-[2fr_1fr_1fr_auto]">
              <select
                required
                aria-label={`Product ${i + 1}`}
                className="input-field col-span-3 sm:col-span-1"
                value={line.productId}
                onChange={(e) => change(i, { productId: e.target.value, unitCost: String(products.find((p) => p.id === e.target.value)?.purchasePrice ?? '') })}
              >
                <option value="">Choose a product</option>
                {products.filter((p) => p.id === line.productId || !lines.some((l) => l.productId === p.id)).map((p) => <option key={p.id} value={p.id}>{p.name} ({p.stock} left)</option>)}
              </select>
              <input required type="number" min={1} max={100000} step={1} aria-label={`Quantity ${i + 1}`} placeholder="Quantity" className="input-field" value={line.quantity} onChange={(e) => change(i, { quantity: e.target.value })} />
              <input required type="number" min={0} max={1000000} step="0.01" aria-label={`Cost each ${i + 1}`} placeholder="Cost each (₹)" className="input-field" value={line.unitCost} onChange={(e) => change(i, { unitCost: e.target.value })} />
              <button type="button" aria-label={`Remove product ${i + 1}`} className="p-2 text-[var(--color-muted)] hover:text-red-600 disabled:opacity-30" disabled={lines.length === 1} onClick={() => setLines(lines.filter((_, at) => at !== i))}><X className="h-4 w-4" /></button>
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className="btn-outline min-h-11" disabled={lines.length >= products.length} onClick={() => setLines([...lines, BLANK])}><Plus className="h-4 w-4" aria-hidden="true" /> Another product</button>
            <button type="submit" className="btn-primary min-h-11" disabled={order.isPending}>{order.isPending ? 'Saving…' : `Place order, ${rupees(total)}`}</button>
          </div>
          {order.isError && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{errorText(order.error)}</p>}
        </form>
      )}

      {act.isError && <p role="alert" className="px-6 pt-4 text-sm text-red-600 dark:text-red-400">{errorText(act.error)}</p>}
      {purchases?.length === 0 && <EmptyState icon={<ClipboardList className="h-8 w-8" />} title="No purchases yet" hint="Order stock above. When it arrives, mark it received and the stock goes up by itself." />}
      {list.noMatch}
      <ul className="divide-y divide-[var(--color-border)]">
        {list.rows.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
            <div className="min-w-0">
              <p className="font-semibold dark:text-white">{p.supplierName}, {rupees(p.total)}</p>
              <p className="break-words text-xs text-[var(--color-muted)]">{new Date(p.createdAt).toLocaleDateString('en-IN')} · {p.items.map((i) => `${i.quantity} × ${i.name}`).join(', ')}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={p.status} />
              {p.status !== 'CANCELLED' && <StatusBadge status={p.paidAt ? 'PAID' : 'UNPAID'} />}
              {p.status === 'ORDERED' && <button type="button" className="btn-primary px-3 py-1.5 text-xs" disabled={act.isPending} onClick={() => act.mutate({ id: p.id, action: 'receive' })}>Mark received</button>}
              {p.status !== 'CANCELLED' && !p.paidAt && (paying === p.id ? (
                <select autoFocus aria-label={`How you paid ${p.supplierName}`} className="input-field w-auto! py-1.5! text-sm" defaultValue="" disabled={act.isPending} onChange={(e) => act.mutate({ id: p.id, action: 'pay', method: e.target.value })}>
                  <option value="" disabled>Paid by…</option>
                  {Object.entries(METHODS).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
                </select>
              ) : <button type="button" className="btn-outline px-3 py-1.5 text-xs" onClick={() => setPaying(p.id)}>Pay bill</button>)}
              {p.status === 'ORDERED' && !p.paidAt && <button type="button" className="px-2 py-1.5 text-xs font-semibold text-[var(--color-muted)] hover:text-red-600" disabled={act.isPending} onClick={() => act.mutate({ id: p.id, action: 'cancel' })}>Cancel</button>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
