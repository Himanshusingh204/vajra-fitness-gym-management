import type { ReactNode } from 'react';
import { Link } from 'react-router';

export default function ShellBanner({ children, to, action }: { children: ReactNode; to: string; action: string }) {
  return (
    <div role="status" className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-sm text-[var(--color-charcoal)] sm:px-6 lg:px-8">
      <p className="min-w-0 flex-1">{children}</p>
      <Link to={to} className="inline-flex min-h-11 items-center font-bold text-[var(--color-primary)] underline-offset-4 hover:underline">{action}</Link>
    </div>
  );
}
