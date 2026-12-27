import { PasswordRules } from './auth/formParts';
import { useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { changePassword, deleteAccount, forgotPassword, getMyAccount, requestEmailChange, resendVerification } from '../api/auth.api';
import { useAuthStore } from '../store/useAuthStore';
import PersonalDetailsForm, { Card, Field } from './account/PersonalDetailsForm';
import TwoFactor from './account/TwoFactor';
import { errorText } from '../utils/errorText';

const linkButton = 'min-h-11 shrink-0 text-sm font-bold text-[var(--color-primary)] hover:underline';

// One line per setting; its form opens underneath.
function Row({ title, value, action, open, onToggle, children }: {
  title: string; value: ReactNode; action: string; open: boolean; onToggle: () => void; children: ReactNode;
}) {
  return (
    <div className="border-b border-[var(--color-border)] py-3 last:border-0 last:pb-0">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[var(--color-deepgray)]">{title}</p>
          <div className="break-words text-sm text-[var(--color-muted)]">{value}</div>
        </div>
        <button type="button" className={linkButton} aria-expanded={open} aria-label={open ? `Close ${title.toLowerCase()}` : `${action} ${title.toLowerCase()}`} onClick={onToggle}>{open ? 'Close' : action}</button>
      </div>
      {open && <div className="pb-3 pt-3">{children}</div>}
    </div>
  );
}

const Problem = ({ error }: { error: unknown }) => <p role="alert" className="text-sm font-semibold text-red-600 dark:text-red-400 sm:col-span-2">{errorText(error)}</p>;
const Done = ({ children }: { children: ReactNode }) => <p role="status" className="text-sm font-semibold text-green-700 dark:text-green-400">{children}</p>;

function EmailForm({ onSent }: { onSent: () => void }) {
  const qc = useQueryClient();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const send = useMutation({
    mutationFn: () => requestEmailChange(email.trim(), password),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['my-account'] });
      onSent();
    },
  });
  return (
    <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); send.mutate(); }}>
      <p className="text-sm text-[var(--color-muted)] sm:col-span-2">Our team approves every email change. Your current email works until then.</p>
      <Field label="New email"><input type="email" required autoComplete="email" className="input-field" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
      <Field label="Your password"><input type="password" required autoComplete="current-password" className="input-field" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
      {send.isError && <Problem error={send.error} />}
      <button type="submit" className="btn-primary min-h-11 justify-self-start" disabled={send.isPending}>{send.isPending ? 'Sending…' : 'Send request'}</button>
    </form>
  );
}

function PasswordForm({ email }: { email: string }) {
  const [form, setForm] = useState({ current: '', next: '', confirm: '' });
  const change = useMutation({
    mutationFn: () => changePassword(form.current, form.next),
    onSuccess: () => setForm({ current: '', next: '', confirm: '' }),
  });
  const reset = useMutation({ mutationFn: () => forgotPassword(email) });
  const mismatch = !!form.confirm && form.next !== form.confirm;

  return (
    <div className="space-y-4">
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); if (form.next === form.confirm) change.mutate(); }}>
        <Field label="Current password" wide><input type="password" required autoComplete="current-password" className="input-field" value={form.current} onChange={(e) => setForm({ ...form, current: e.target.value })} /></Field>
        <Field label="New password"><input type="password" required minLength={8} autoComplete="new-password" placeholder="8+ characters" className="input-field" value={form.next} onChange={(e) => setForm({ ...form, next: e.target.value })} /><PasswordRules id="next-password-rules" value={form.next} /></Field>
        <Field label="Repeat new password"><input type="password" required autoComplete="new-password" className="input-field" aria-invalid={mismatch} value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} /></Field>
        {mismatch && <p role="alert" className="text-sm text-red-600 dark:text-red-400 sm:col-span-2">Passwords do not match.</p>}
        {change.isError && <Problem error={change.error} />}
        <button type="submit" className="btn-primary min-h-11 justify-self-start" disabled={change.isPending || mismatch}>{change.isPending ? 'Saving…' : 'Change password'}</button>
      </form>
      {change.isSuccess && <Done>Password changed.</Done>}
      {reset.isSuccess ? (
        <Done>We sent a reset link to {email}. Check your spam folder too.</Done>
      ) : (
        <p className="text-sm text-[var(--color-muted)]">
          Forgot your current password?{' '}
          <button type="button" className={linkButton} disabled={reset.isPending} onClick={() => reset.mutate()}>{reset.isPending ? 'Sending…' : 'Email me a reset link'}</button>
        </p>
      )}
      {reset.isError && <Problem error={reset.error} />}
    </div>
  );
}

function DeleteForm({ isOwner }: { isOwner: boolean }) {
  const [password, setPassword] = useState('');
  const remove = useMutation({
    mutationFn: () => deleteAccount(password),
    onSuccess: ({ status }) => {
      if (status === 'REQUESTED') return;
      useAuthStore.getState().logout();
      window.location.href = '/';
    },
  });
  if (remove.data?.status === 'REQUESTED') return <Done>{remove.data.message}</Done>;
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); remove.mutate(); }}>
      <p className="text-sm text-[var(--color-muted)]">
        {isOwner
          ? 'Your members and staff depend on your gym, so our team contacts you before closing it.'
          : 'This removes your personal details and signs you out everywhere. Payment records are kept without your name. It cannot be undone.'}
      </p>
      <Field label="Enter your password to confirm"><input type="password" required autoComplete="current-password" className="input-field sm:max-w-sm" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
      {remove.isError && <Problem error={remove.error} />}
      <button type="submit" className="btn-primary min-h-11" disabled={remove.isPending}>{remove.isPending ? 'Please wait…' : isOwner ? 'Send request' : 'Delete my account'}</button>
    </form>
  );
}

function ConfirmEmail() {
  const send = useMutation({ mutationFn: resendVerification });
  if (send.isSuccess) return <span role="status" className="block text-[var(--color-charcoal)]">{send.data.message}</span>;
  return (
    <span className="block">
      Not confirmed yet.{' '}
      <button type="button" className="font-bold text-[var(--color-primary)] hover:underline" disabled={send.isPending} onClick={() => send.mutate()}>{send.isPending ? 'Sending…' : 'Send me a link'}</button>
    </span>
  );
}

const AccountSettings = () => {
  const user = useAuthStore((s) => s.user);
  const { data: account } = useQuery({ queryKey: ['my-account'], queryFn: getMyAccount });
  const [open, setOpen] = useState<'email' | 'password' | 'twoStep' | 'delete' | null>(null);
  const toggle = (row: 'email' | 'password' | 'twoStep' | 'delete') => () => setOpen(open === row ? null : row);
  const email = account?.email ?? user?.email ?? '';

  return (
    <div className="max-w-3xl space-y-6">
      <h2 className="text-2xl font-bold text-[var(--color-deepgray)]">Profile</h2>
      <PersonalDetailsForm />
      <Card title="Login and security">
        <Row
          title="Email"
          value={<>{email}{account?.pendingEmail && <span role="status" className="block text-[var(--color-charcoal)]">Waiting for approval: {account.pendingEmail}</span>}{account?.canVerifyEmail && !account.emailVerified && <ConfirmEmail />}</>}
          action="Change" open={open === 'email'} onToggle={toggle('email')}
        >
          <EmailForm onSent={() => setOpen(null)} />
        </Row>
        <Row title="Password" value="Change it, or reset it by email" action="Change" open={open === 'password'} onToggle={toggle('password')}>
          <PasswordForm email={email} />
        </Row>
        {user?.role === 'SUPER_ADMIN' && (
          <Row title="Two-step sign in" value="A code from your phone after your password" action="Manage" open={open === 'twoStep'} onToggle={toggle('twoStep')}>
            <TwoFactor />
          </Row>
        )}
        {user?.role !== 'SUPER_ADMIN' && (
          <Row title="Delete account" value={user?.role === 'GYM_ADMIN' ? 'Ask our team to close it' : 'Close your account for good'} action="Delete" open={open === 'delete'} onToggle={toggle('delete')}>
            <DeleteForm isOwner={user?.role === 'GYM_ADMIN'} />
          </Row>
        )}
      </Card>
    </div>
  );
};

export default AccountSettings;
