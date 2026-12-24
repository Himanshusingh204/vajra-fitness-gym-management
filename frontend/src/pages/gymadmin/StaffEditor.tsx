import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { updateStaff } from '../../api/staff.api';
import { errorText } from '../../utils/errorText';

export type EditableStaff = {
  id: string;
  role?: string;
  specialization?: string | null;
  salary?: number | null;
  hourlyRate?: number | null;
  user: { username: string; email: string; phone: string | null };
  branch?: { id: string; name: string } | null;
};

/** Edits one trainer or staff member in place. The login email is theirs to change. */
export default function StaffEditor({ person, trainer, branches, onDone }: { person: EditableStaff; trainer: boolean; branches: { id: string; name: string }[]; onDone: (saved: boolean) => void }) {
  const pay = trainer ? person.hourlyRate : person.salary;
  const [form, setForm] = useState({
    username: person.user.username,
    phone: person.user.phone ?? '',
    roleSpecifics: (trainer ? person.specialization : person.role) ?? '',
    branchId: person.branch?.id ?? '',
    pay: pay == null ? '' : String(pay),
  });
  const save = useMutation({
    mutationFn: () => {
      const amount = form.pay === '' ? null : Number(form.pay);
      return updateStaff(person.id, {
        username: form.username.trim(),
        // Left out when untouched, so an old number in an odd format doesn't block other changes.
        ...(form.phone.trim() !== (person.user.phone ?? '') && { phone: form.phone.trim() }),
        roleSpecifics: form.roleSpecifics.trim(),
        branchId: form.branchId || null,
        ...(trainer ? { hourlyRate: amount } : { salary: amount }),
      });
    },
    onSuccess: () => onDone(true),
  });
  const field = (label: string, key: keyof typeof form, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="block text-sm font-semibold">{label}
      <input className="input-field mt-1.5" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} {...props} />
    </label>
  );

  return (
    <form className="space-y-4 py-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <div className="grid gap-4 sm:grid-cols-2">
        {field('Full name', 'username', { required: true, minLength: 2 })}
        {field('Phone', 'phone', { type: 'tel' })}
        {field(trainer ? 'Specialization' : 'Position', 'roleSpecifics', { required: true, minLength: 2, maxLength: 80 })}
        {field(trainer ? 'Rate per session (₹)' : 'Monthly salary (₹)', 'pay', { type: 'number', min: 0 })}
        {branches.length > 0 && (
          <label className="block text-sm font-semibold">Branch
            <select className="input-field mt-1.5" value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })}>
              <option value="">No branch</option>
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </label>
        )}
      </div>
      <p className="text-xs text-[var(--color-muted)]">Signs in with {person.user.email}. They can ask to change it from their own account.</p>
      {save.isError && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{errorText(save.error)}</p>}
      <div className="flex gap-2">
        <button type="submit" className="btn-primary min-h-11" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save'}</button>
        <button type="button" className="btn-outline min-h-11" onClick={() => onDone(false)}>Cancel</button>
      </div>
    </form>
  );
}
