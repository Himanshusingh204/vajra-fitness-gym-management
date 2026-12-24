import { useState, type FormEvent, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getMyAccount, updateMyAccount, type AccountUpdate, type MyAccount } from '../../api/auth.api';
import { HANDLE_HINT } from '../auth/authForm';
import { useAuthStore } from '../../store/useAuthStore';
import { useNotificationStore } from '../../store/useNotificationStore';
import { errorText } from '../../utils/errorText';
import { localDateString } from '../../utils/format';

export const Card = ({ title, hint, children }: { title: string; hint?: ReactNode; children: ReactNode }) => (
  <section className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-5 sm:p-6">
    <h3 className="font-bold text-[var(--color-deepgray)]">{title}</h3>
    {hint && <p className="mt-1 text-sm text-[var(--color-muted)]">{hint}</p>}
    <div className="mt-4">{children}</div>
  </section>
);

export const Field = ({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) => (
  <label className={`block text-sm font-semibold text-[var(--color-charcoal)] ${wide ? 'sm:col-span-2' : ''}`}>
    <span className="mb-1.5 block">{label}</span>
    {children}
  </label>
);

function Details({ account }: { account: MyAccount }) {
  const qc = useQueryClient();
  const addNotification = useNotificationStore((s) => s.addNotification);
  const p = account.personal;
  const [form, setForm] = useState({
    username: account.username, handle: '', phone: account.phone ?? '', gender: p?.gender ?? '', dateOfBirth: p?.dateOfBirth ?? '',
  });
  const [trainer, setTrainer] = useState({
    specialization: account.trainer?.specialization ?? '', bio: account.trainer?.bio ?? '', experienceYears: account.trainer?.experienceYears?.toString() ?? '',
  });
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value });
  const setT = (key: keyof typeof trainer) => (e: { target: { value: string } }) => setTrainer({ ...trainer, [key]: e.target.value });

  const save = useMutation({
    mutationFn: (body: AccountUpdate) => updateMyAccount(body),
    onSuccess: (fresh) => {
      const { user, token, setAuth } = useAuthStore.getState();
      if (user && token) setAuth({ ...user, username: fresh.username }, token);
      qc.invalidateQueries({ queryKey: ['my-account'] });
      qc.invalidateQueries({ queryKey: ['me'] });
      addNotification('success', 'Profile saved.');
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate({
      username: form.username.trim(),
      ...(form.handle.trim() ? { handle: form.handle } : {}),
      phone: form.phone.trim() || null,
      personal: {
        gender: (form.gender || null) as 'MALE' | 'FEMALE' | 'OTHER' | null,
        dateOfBirth: form.dateOfBirth || null,
      },
      ...(account.trainer ? { trainer: { ...trainer, experienceYears: trainer.experienceYears ? Number(trainer.experienceYears) : null } } : {}),
    });
  };

  return (
    <form onSubmit={submit} className="space-y-6">
      <Card title="Your details" hint={account.gym && account.role !== 'GYM_ADMIN' ? `${account.gym.name} can see your name, phone and email. Only you can see your date of birth and gender.` : 'Only you can see your date of birth and gender.'}>
        <div className="grid gap-4 sm:grid-cols-2">
          {account.handle ? (
            <div className="text-sm">
              <p className="mb-1.5 font-semibold text-[var(--color-charcoal)]">Username</p>
              <p className="flex min-h-11 items-center gap-2 font-bold text-[var(--color-deepgray)]">@{account.handle} <span className="text-xs font-normal text-[var(--color-muted)]">Cannot be changed</span></p>
            </div>
          ) : (
            <Field label="Choose a username">
              <input className="input-field" minLength={3} maxLength={20} pattern="[A-Za-z][A-Za-z0-9_]{2,19}" title={HANDLE_HINT} autoCapitalize="none" autoComplete="username" spellCheck={false} placeholder="asha_rao" value={form.handle} onChange={set('handle')} />
              <span className="mt-1.5 block text-xs font-normal text-[var(--color-muted)]">{HANDLE_HINT}</span>
            </Field>
          )}
          <Field label="Full name"><input className="input-field" required minLength={2} maxLength={60} autoComplete="name" value={form.username} onChange={set('username')} /></Field>
          <Field label="Mobile number"><input className="input-field" type="tel" maxLength={16} autoComplete="tel" placeholder="98765 43210" value={form.phone} onChange={set('phone')} /></Field>
          <Field label="Date of birth"><input className="input-field" type="date" max={localDateString()} autoComplete="bday" value={form.dateOfBirth} onChange={set('dateOfBirth')} /></Field>
          <Field label="Gender">
            <select className="input-field" value={form.gender} onChange={set('gender')}>
              <option value="">Prefer not to say</option>
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
              <option value="OTHER">Other</option>
            </select>
          </Field>
        </div>
      </Card>

      {account.trainer && (
        <Card title="Trainer profile" hint="Members see this on your gym's page and when they book you.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Specialization"><input className="input-field" maxLength={120} placeholder="Strength, yoga" value={trainer.specialization} onChange={setT('specialization')} /></Field>
            <Field label="Years of experience"><input className="input-field" type="number" min={0} max={60} value={trainer.experienceYears} onChange={setT('experienceYears')} /></Field>
            <Field label="About you" wide><textarea className="input-field min-h-24" maxLength={1000} value={trainer.bio} onChange={setT('bio')} /></Field>
          </div>
        </Card>
      )}

      {save.isError && <p role="alert" className="text-sm font-semibold text-red-600">{errorText(save.error)}</p>}
      <button type="submit" className="btn-primary min-h-11" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save changes'}</button>
    </form>
  );
}

export default function PersonalDetailsForm() {
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ['my-account'], queryFn: getMyAccount });
  if (isLoading) return <div className="h-72 animate-pulse rounded-lg bg-[var(--color-border)]" aria-busy="true" aria-label="Loading your profile" />;
  if (isError || !data) return <p role="alert" className="text-sm text-[var(--color-muted)]">Could not load your profile. <button type="button" className="font-semibold underline" onClick={() => refetch()}>Try again</button></p>;
  // A new key refills the form once the username is saved.
  return <Details key={data.handle ?? ''} account={data} />;
}
