import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QRCodeSVG } from 'qrcode.react';
import { disableTwoFactor, enableTwoFactor, getTwoFactor, setupTwoFactor } from '../../api/auth.api';
import { errorText } from '../../utils/errorText';
import { Field } from './PersonalDetailsForm';

const Problem = ({ error }: { error: unknown }) => <p role="alert" className="text-sm font-semibold text-red-600 dark:text-red-400">{errorText(error)}</p>;
const codeInput = { inputMode: 'text' as const, autoComplete: 'one-time-code', className: 'input-field sm:max-w-xs' };

/** Turns two-step sign in on or off for the platform admin. */
export default function TwoFactor() {
  const qc = useQueryClient();
  const { data: status } = useQuery({ queryKey: ['two-factor'], queryFn: getTwoFactor });
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const done = () => {
    setPassword('');
    setCode('');
    qc.invalidateQueries({ queryKey: ['two-factor'] });
  };
  const setup = useMutation({ mutationFn: () => setupTwoFactor(password), onSuccess: () => setPassword('') });
  const enable = useMutation({ mutationFn: () => enableTwoFactor(code), onSuccess: done });
  const disable = useMutation({ mutationFn: () => disableTwoFactor(password, code), onSuccess: () => { setup.reset(); enable.reset(); done(); } });

  if (enable.data) {
    const codes = enable.data.recoveryCodes.join('\n');
    return (
      <div className="space-y-3">
        <p role="status" className="text-sm font-semibold text-green-700 dark:text-green-400">Two-step sign in is on.</p>
        <p className="text-sm text-[var(--color-muted)]">Save these recovery codes somewhere safe. Each one signs you in once if you lose your phone. They are not shown again.</p>
        <pre className="rounded-lg border border-[var(--color-border)] bg-[var(--color-base)] p-4 font-mono text-sm leading-7 text-[var(--color-charcoal)]">{codes}</pre>
        <button type="button" className="btn-outline min-h-11" onClick={() => navigator.clipboard?.writeText(codes)}>Copy codes</button>
      </div>
    );
  }

  if (status?.enabled) {
    return (
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); disable.mutate(); }}>
        <p className="text-sm text-[var(--color-muted)]">It is on. You have {status.recoveryCodesLeft} recovery codes left. To turn it off, or to get new codes, enter your password and a code.</p>
        <Field label="Your password"><input type="password" required autoComplete="current-password" className="input-field sm:max-w-xs" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        <Field label="Authenticator or recovery code"><input required {...codeInput} value={code} onChange={(e) => setCode(e.target.value)} /></Field>
        {disable.isError && <Problem error={disable.error} />}
        <button type="submit" className="btn-outline min-h-11" disabled={disable.isPending}>{disable.isPending ? 'Turning off…' : 'Turn off'}</button>
      </form>
    );
  }

  if (setup.data) {
    return (
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); enable.mutate(); }}>
        <p className="text-sm text-[var(--color-muted)]">Scan this with Google Authenticator, Microsoft Authenticator or a similar app, then enter the 6-digit code it shows.</p>
        <div className="inline-block rounded-lg bg-white p-3"><QRCodeSVG value={setup.data.otpauthUrl} size={176} title="QR code for your authenticator app" /></div>
        <p className="text-sm text-[var(--color-muted)]">Can't scan it? Type this key: <span className="break-all font-mono text-[var(--color-charcoal)]">{setup.data.secret}</span></p>
        <Field label="6-digit code"><input required {...codeInput} value={code} onChange={(e) => setCode(e.target.value)} /></Field>
        {enable.isError && <Problem error={enable.error} />}
        <button type="submit" className="btn-primary min-h-11" disabled={enable.isPending}>{enable.isPending ? 'Checking…' : 'Turn on'}</button>
      </form>
    );
  }

  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setup.mutate(); }}>
      <p className="text-sm text-[var(--color-muted)]">After your password, you also enter a code from an app on your phone. A stolen password alone is then not enough.</p>
      <Field label="Your password"><input type="password" required autoComplete="current-password" className="input-field sm:max-w-xs" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
      {setup.isError && <Problem error={setup.error} />}
      <button type="submit" className="btn-primary min-h-11" disabled={setup.isPending}>{setup.isPending ? 'Please wait…' : 'Set it up'}</button>
    </form>
  );
}
