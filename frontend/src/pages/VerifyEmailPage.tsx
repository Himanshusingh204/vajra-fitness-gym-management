import { useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { verifyEmail } from '../api/auth.api';
import { useAuthStore } from '../store/useAuthStore';
import { usePageMeta } from '../hooks/usePageMeta';
import { dashboardFor, ROUTES } from '../utils/routes';
import { errorText } from '../utils/errorText';

export default function VerifyEmailPage() {
  usePageMeta('Confirm your email', undefined, '/verify-email');
  const token = useSearchParams()[0].get('token') ?? '';
  const user = useAuthStore((s) => s.user);
  const qc = useQueryClient();
  const { mutate, isPending, isSuccess, isError, error } = useMutation({
    mutationFn: verifyEmail,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['my-account'] }),
  });

  // The link works once, so React's double run in development must not send it twice.
  const sent = useRef(false);
  useEffect(() => {
    if (!token || sent.current) return;
    sent.current = true;
    mutate(token);
  }, [token, mutate]);

  return (
    <div className="mx-auto max-w-lg px-4 py-20 text-center">
      <h1 className="text-3xl font-extrabold tracking-tight dark:text-white">{isSuccess ? 'Email confirmed' : isError || !token ? 'This link did not work' : 'Confirming your email'}</h1>
      <p role="status" className="mt-4 text-[var(--color-muted)]">
        {isSuccess ? 'Thank you. Your account is ready.' : isError ? errorText(error) : !token ? 'Open the link from the email we sent you.' : isPending ? 'One moment…' : ''}
      </p>
      <Link to={user ? dashboardFor(user.role) : ROUTES.login} className="btn-primary mt-8 inline-flex">{user ? 'Go to your dashboard' : 'Sign in'}</Link>
    </div>
  );
}
