import type { FieldErrors, UseFormRegister } from 'react-hook-form';
import type * as z from 'zod';
import { AtSign, Mail, Phone, User } from 'lucide-react';
import PasswordInput from './PasswordInput';
import { Field, PasswordRules, TermsLabel } from './formParts';
import { HANDLE_HINT, a11y, accountFields, errorInput } from './authForm';

type AccountValues = z.input<typeof accountFields>;

const iconClass = 'pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-muted)]';

// Name, email, phone and password, shared by every sign-up form.
export const AccountFields = ({ register, errors, values }: { register: UseFormRegister<any>; errors: FieldErrors<AccountValues>; values: Partial<AccountValues> }) => {
  // The same rules the form submits with, so a tick never appears on something that will be refused.
  const ok = (name: 'username' | 'handle' | 'email' | 'phone' | 'password') => !!values[name] && accountFields.shape[name].safeParse(values[name]).success;
  return (
  <>
    <div className="grid gap-5 sm:grid-cols-2">
    <Field id="reg-name" label="Full name" error={errors.username} ok={ok('username')}>
      <div className="relative">
        <User className={iconClass} />
        <input {...a11y('reg-name', errors.username)} autoComplete="name" {...register('username')} className={`input-field pl-10 ${errors.username ? errorInput : ''}`} placeholder="Your name" />
      </div>
    </Field>
    <Field id="reg-handle" label="Username" error={errors.handle} ok={ok('handle')}>
      <div className="relative">
        <AtSign className={iconClass} />
        <input {...a11y('reg-handle', errors.handle)} aria-describedby={errors.handle ? 'reg-handle-error reg-handle-help' : 'reg-handle-help'} autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={20} {...register('handle')} className={`input-field pl-10 ${errors.handle ? errorInput : ''}`} placeholder="asha_rao" />
      </div>
      <p id="reg-handle-help" className="mt-1.5 text-xs text-[var(--color-muted)]">{HANDLE_HINT}</p>
    </Field>
    </div>
    <div className="grid gap-5 sm:grid-cols-2">
      <Field id="reg-email" label="Email address" error={errors.email} ok={ok('email')}>
        <div className="relative">
          <Mail className={iconClass} />
          <input {...a11y('reg-email', errors.email)} type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} {...register('email')} className={`input-field pl-10 ${errors.email ? errorInput : ''}`} placeholder="you@example.com" />
        </div>
      </Field>
      <Field id="reg-phone" label="Mobile number" error={errors.phone} ok={ok('phone')}>
        <div className="relative">
          <Phone className={iconClass} />
          <input {...a11y('reg-phone', errors.phone)} type="tel" autoComplete="tel" {...register('phone')} className={`input-field pl-10 ${errors.phone ? errorInput : ''}`} placeholder="98765 43210" />
        </div>
      </Field>
      <Field id="reg-password" label="Password" error={errors.password} ok={ok('password')}>
        <PasswordInput {...a11y('reg-password', errors.password)} aria-describedby={errors.password ? 'reg-password-error reg-password-help' : 'reg-password-help'} autoComplete="new-password" {...register('password')} className={errors.password ? errorInput : ''} placeholder="8+ characters" />
        <PasswordRules id="reg-password-help" value={values.password} />
      </Field>
      <Field id="reg-confirm" label="Confirm password" error={errors.confirmPassword} ok={ok('password') && values.confirmPassword === values.password}>
        <PasswordInput {...a11y('reg-confirm', errors.confirmPassword)} autoComplete="new-password" {...register('confirmPassword')} className={errors.confirmPassword ? errorInput : ''} placeholder="Repeat password" />
      </Field>
    </div>
  </>
  );
};

export const TermsField = ({ register, errors }: { register: UseFormRegister<any>; errors: FieldErrors<AccountValues> }) => (
  <div>
    <label className="flex cursor-pointer items-start gap-2.5 text-sm text-[var(--color-charcoal)]">
      <input type="checkbox" {...a11y('reg-terms', errors.terms)} {...register('terms')} className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[var(--color-primary)]" />
      <span><TermsLabel /></span>
    </label>
    {errors.terms && <p id="reg-terms-error" className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400">{errors.terms.message}</p>}
  </div>
);
