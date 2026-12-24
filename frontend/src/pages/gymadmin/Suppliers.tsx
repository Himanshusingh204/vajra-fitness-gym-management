import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2, Truck } from 'lucide-react';
import { deleteSupplier, getSuppliers, saveSupplier, type Supplier } from '../../api/inventory.api';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import EmptyState from '../../components/ui/EmptyState';
import { errorText } from '../../utils/errorText';

const EMPTY = { name: '', phone: '', email: '', address: '' };

/** Who the shop buys from. Products pick one of these. */
export default function Suppliers({ gymId }: { gymId: string }) {
  const qc = useQueryClient();
  const { data: suppliers = [] } = useQuery({ queryKey: ['suppliers', gymId], queryFn: () => getSuppliers(gymId) });
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [removing, setRemoving] = useState<Supplier | null>(null);
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['suppliers', gymId] });
    qc.invalidateQueries({ queryKey: ['inventory-products', gymId] });
  };
  const reset = () => { setEditing(null); setForm(EMPTY); };
  const save = useMutation({ mutationFn: () => saveSupplier(gymId, editing, form), onSuccess: () => { reset(); refresh(); } });
  const remove = useMutation({ mutationFn: deleteSupplier, onSuccess: refresh, onSettled: () => setRemoving(null) });
  const input = (key: keyof typeof EMPTY, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <input aria-label={label} placeholder={label} className="input-field" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} {...props} />
  );

  return (
    <section className="overflow-hidden rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)]">
      <h2 className="border-b border-[var(--color-border)] px-6 py-4 text-lg font-bold dark:text-white">Suppliers ({suppliers.length})</h2>
      <form className="grid gap-3 border-b border-[var(--color-border)] p-6 sm:grid-cols-2 lg:grid-cols-[1.2fr_1fr_1fr_1.4fr_auto]" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        {input('name', 'Supplier name', { required: true, minLength: 2, maxLength: 120 })}
        {input('phone', 'Supplier phone', { type: 'tel', maxLength: 20 })}
        {input('email', 'Supplier email', { type: 'email' })}
        {input('address', 'Supplier address', { maxLength: 300 })}
        <div className="flex gap-2">
          <button type="submit" className="btn-primary min-h-11 justify-center" disabled={save.isPending}>{editing ? 'Save' : <><Plus className="h-4 w-4" aria-hidden="true" /> Add supplier</>}</button>
          {editing && <button type="button" className="btn-outline min-h-11" onClick={reset}>Cancel</button>}
        </div>
        {save.isError && <p role="alert" className="text-sm text-red-600 dark:text-red-400 sm:col-span-2 lg:col-span-5">{errorText(save.error)}</p>}
      </form>
      {suppliers.length === 0 ? (
        <EmptyState icon={<Truck className="h-8 w-8" />} title="No suppliers yet" hint="Add who you buy from, then choose them on each product so reordering is one call away." />
      ) : (
        <ul className="divide-y divide-[var(--color-border)]">
          {suppliers.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-4 px-6 py-3.5">
              <div className="min-w-0">
                <p className="font-semibold dark:text-white">{s.name}</p>
                <p className="break-words text-xs text-[var(--color-muted)]">{[s.phone, s.email, s.address, `${s._count.products} ${s._count.products === 1 ? 'product' : 'products'}`].filter(Boolean).join(' · ')}</p>
              </div>
              <div className="flex shrink-0 gap-1">
                <button type="button" aria-label={`Edit ${s.name}`} className="p-2 text-[var(--color-muted)] hover:text-[var(--color-primary)]" onClick={() => { setEditing(s.id); setForm({ name: s.name, phone: s.phone ?? '', email: s.email ?? '', address: s.address ?? '' }); }}><Pencil className="h-4 w-4" /></button>
                <button type="button" aria-label={`Delete ${s.name}`} className="p-2 text-[var(--color-muted)] hover:text-red-600" onClick={() => setRemoving(s)}><Trash2 className="h-4 w-4" /></button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog open={!!removing} title="Delete this supplier?" message={`Products from ${removing?.name} stay, without a supplier.`} confirmLabel="Delete" loading={remove.isPending} onConfirm={() => removing && remove.mutate(removing.id)} onCancel={() => setRemoving(null)} />
    </section>
  );
}
