import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { Construction } from 'lucide-react';
import { useSiteEntries } from '../hooks/useSiteContent';
import { useAuthStore } from '../store/useAuthStore';
import { maintenanceFor } from '../utils/maintenance';

/** Shows a notice in place of a page the admin put into maintenance. The admin still sees the page. */
export default function MaintenanceGate({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const isAdmin = useAuthStore((s) => s.user?.role === 'SUPER_ADMIN');
  const message = maintenanceFor(pathname, useSiteEntries());

  if (message === null) return children;
  if (isAdmin) {
    return (
      <>
        <p role="status" className="site-notice bg-amber-400 px-4 py-2 text-center text-sm font-semibold text-amber-950">
          This page is in maintenance. Visitors see a notice; only you see the page. <Link to="/admin/maintenance" className="underline">Change</Link>
        </p>
        {children}
      </>
    );
  }
  return (
    <section className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-6 py-16 text-center">
      <div className="relative mb-10 w-full">
        <img src="/images/day-studio.webp" alt="" width="1280" height="854" className="aspect-[2/1] w-full rounded-3xl object-cover" />
        <span aria-hidden="true" className="absolute -bottom-7 left-1/2 flex h-16 w-16 -translate-x-1/2 items-center justify-center rounded-2xl border-4 border-[var(--color-base)] bg-[var(--color-primary)] text-white dark:text-[var(--color-base)]"><Construction className="h-7 w-7" /></span>
      </div>
      <h1 className="display text-4xl sm:text-5xl">We’ll be back soon</h1>
      <p className="mt-4 whitespace-pre-line text-[var(--color-muted)]">{message || 'We are working on this page. Please try again in a little while.'}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={() => window.location.reload()} className="btn-primary">Try again</button>
        <Link to="/contact" className="btn-outline">Contact us</Link>
      </div>
    </section>
  );
}
