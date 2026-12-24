import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../../services/api';
import { useNotificationStore } from '../../store/useNotificationStore';

type Commission = { defaultPercent: number; gyms: { gymId: string; name: string; percent: number }[] };

/** What Kavach keeps from plans members buy online. */
export default function CommissionForm() {
  const qc = useQueryClient();
  const notify = useNotificationStore((s) => s.addNotification);
  const { data } = useQuery<Commission>({ queryKey: ['admin-commission'], queryFn: () => api.get('/admin/commission').then((r) => r.data) });
  const { data: gyms = [] } = useQuery<{ id: string; name: string; city: string }[]>({ queryKey: ['admin-gyms'], queryFn: () => api.get('/admin/gyms').then((r) => r.data) });
  const [form, setForm] = useState({ gymId: '', percent: '' });
  const show = (next: Commission) => qc.setQueryData(['admin-commission'], next);

  // Errors are surfaced by the global API interceptor.
  const save = useMutation({
    mutationFn: () => api.put('/admin/commission', { gymId: form.gymId || null, percent: Number(form.percent) }).then((r) => r.data as Commission),
    onSuccess: (next) => { show(next); setForm({ gymId: '', percent: '' }); notify('success', 'Commission saved. It applies to new orders.'); },
  });
  const reset = useMutation({ mutationFn: (gymId: string) => api.delete(`/admin/commission/${gymId}`).then((r) => r.data as Commission), onSuccess: show });

  return (
    <div className="space-y-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
      <p className="text-sm text-[var(--color-muted)]">
        Standard rate: <strong className="text-[var(--color-charcoal)]">{data ? `${data.defaultPercent}%` : '…'}</strong> of the plan price before GST. Fees a gym records itself carry no commission. Orders already placed keep their rate.
      </p>
      <form className="grid gap-3 sm:grid-cols-[1.4fr_0.6fr_auto]" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <select aria-label="Commission applies to" className="input-field min-h-11" value={form.gymId} onChange={(e) => setForm({ ...form, gymId: e.target.value })}>
          <option value="">Every gym (standard rate)</option>
          {gyms.map((g) => <option key={g.id} value={g.id}>{g.name}, {g.city}</option>)}
        </select>
        <input aria-label="Commission percent" type="number" required min={0} max={50} step={0.01} placeholder="Percent" className="input-field min-h-11" value={form.percent} onChange={(e) => setForm({ ...form, percent: e.target.value })} />
        <button type="submit" className="btn-primary min-h-11 justify-center" disabled={save.isPending}>Save rate</button>
      </form>
      {!!data?.gyms.length && (
        <ul className="divide-y divide-[var(--color-border)] text-sm">
          {data.gyms.map((g) => (
            <li key={g.gymId} className="flex items-center justify-between gap-3 py-2.5">
              <span className="dark:text-white">{g.name}: <strong>{g.percent}%</strong></span>
              <button type="button" className="font-semibold text-[var(--color-primary)] hover:underline" disabled={reset.isPending} onClick={() => reset.mutate(g.gymId)}>Use standard rate</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
