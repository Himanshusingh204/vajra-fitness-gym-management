import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { recordMaintenance, type Equipment } from '../../api/equipment.api';

const EMPTY = { equipmentId: '', type: 'PREVENTIVE', description: '', cost: '', nextDue: '' };

export default function EquipmentService({ gymId, equipment }: { gymId: string; equipment: Equipment[] }) {
  const qc = useQueryClient();
  const [form, setForm] = useState(EMPTY);
  const save = useMutation({
    mutationFn: () => recordMaintenance(form.equipmentId, {
      type: form.type,
      description: form.description.trim(),
      cost: Number(form.cost) || 0,
      nextDue: form.nextDue || null,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['equipment', gymId] });
      setForm(EMPTY);
    },
  });
  const set = (field: keyof typeof EMPTY) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [field]: e.target.value }));
  const recent = equipment
    .flatMap((eq) => eq.maintenanceLogs.map((log) => ({ ...log, equipment: eq.name })))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 8);
  const day = (value: string) => new Date(value).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

  return (
    <section className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
      <h2 className="mb-4 text-lg font-bold dark:text-white">Service log</h2>
      <form className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <div>
          <label htmlFor="service-item" className="mb-1.5 block text-sm font-semibold">Equipment</label>
          <select id="service-item" required className="input-field" value={form.equipmentId} onChange={set('equipmentId')}>
            <option value="">Choose…</option>
            {equipment.map((eq) => <option key={eq.id} value={eq.id}>{eq.name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="service-type" className="mb-1.5 block text-sm font-semibold">Type</label>
          <select id="service-type" className="input-field" value={form.type} onChange={set('type')}>
            <option value="PREVENTIVE">Routine service</option>
            <option value="CORRECTIVE">Repair</option>
            <option value="INSPECTION">Inspection</option>
          </select>
        </div>
        <div>
          <label htmlFor="service-cost" className="mb-1.5 block text-sm font-semibold">Cost (₹)</label>
          <input id="service-cost" type="number" min={0} step="0.01" className="input-field" value={form.cost} onChange={set('cost')} />
        </div>
        <div className="sm:col-span-2 lg:col-span-1">
          <label htmlFor="service-work" className="mb-1.5 block text-sm font-semibold">Work done</label>
          <input id="service-work" required minLength={2} maxLength={500} className="input-field" value={form.description} onChange={set('description')} />
        </div>
        <div>
          <label htmlFor="service-next" className="mb-1.5 block text-sm font-semibold">Next service due</label>
          <input id="service-next" type="date" className="input-field" value={form.nextDue} onChange={set('nextDue')} />
        </div>
        <button type="submit" className="btn-primary self-end" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save service'}</button>
      </form>
      {recent.length > 0 && (
        <ul className="mt-6 divide-y divide-[var(--color-border)] border-t border-[var(--color-border)] text-sm">
          {recent.map((log) => (
            <li key={log.id} className="flex flex-wrap justify-between gap-2 py-3">
              <span><strong className="dark:text-white">{log.equipment}</strong>: {log.description}</span>
              <span className="text-[var(--color-muted)]">
                {day(log.date)}{log.cost > 0 && `, ₹${log.cost.toLocaleString('en-IN')}`}{log.nextDue && `, next due ${day(log.nextDue)}`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
