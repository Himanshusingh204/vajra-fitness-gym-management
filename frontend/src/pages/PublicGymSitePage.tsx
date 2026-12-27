import { gymPath } from '../utils/routes';
import { Link, NavLink, Outlet, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, Phone, Share2 } from 'lucide-react';
import { getPublicGym, getPublicSite } from '../api/gym.api';
import { usePageMeta } from '../hooks/usePageMeta';
import { SITE_URL } from '../utils/constants';
import SaveGymButton from '../components/SaveGymButton';
import { useNotificationStore } from '../store/useNotificationStore';
import NotFoundPage from './NotFoundPage';
import { formatDuration, formatPrice } from '../utils/format';
import { buildImages, cheapestPlan, gymAccent, useGymJsonLd, type GymSite } from './gym-site/gymData';

// Shell for every page of one gym's public site: slim sticky nav plus the routed page
export default function PublicGymSitePage() {
  const { gymId, slug } = useParams();
  const addNotification = useNotificationStore((s) => s.addNotification);
  const { data: gym, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['public-gym', gymId ?? slug],
    queryFn: () => (gymId ? getPublicGym(gymId) : getPublicSite(slug ?? '')),
    retry: false,
  });

  const phone = gym?.phone ?? gym?.branches.find((b) => b.phone)?.phone ?? null;
  useGymJsonLd(gym, phone, SITE_URL);
  // Pages set their own title; this keeps the tab sensible while loading
  usePageMeta(gym?.name, undefined, gym ? gymPath(gym) : '');

  if (isLoading) {
    return (
      <main className="min-h-screen bg-[var(--color-base)]" aria-busy>
        <div className="h-12 border-b border-[var(--color-border)]" />
        <div className="flex h-[60svh] animate-pulse items-end bg-[var(--color-base-dark)]">
          <div className="mx-auto w-full max-w-6xl space-y-4 px-4 pb-12 sm:px-6">
            <div className="h-4 w-40 rounded bg-[var(--color-border)]" />
            <div className="h-16 w-4/5 max-w-xl rounded bg-[var(--color-border)]" />
          </div>
        </div>
      </main>
    );
  }
  if (isError || !gym) {
    // 404 means no such gym; anything else is worth a retry
    const status = (error as { response?: { status?: number } } | null)?.response?.status;
    if (status === 404 || status === 400) return <NotFoundPage />;
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[var(--color-base)] px-4 text-center">
        <p className="text-xl font-bold text-[var(--color-deepgray)]">We couldn't load this gym</p>
        <button type="button" onClick={() => refetch()} className="btn-outline">Try again</button>
      </main>
    );
  }

  const base = gymId ? `/gyms/${gymId}` : `/g/${slug}`;
  const site: GymSite = {
    gym,
    base,
    images: buildImages(gym),
    phone,
    joinUrl: `/register/member?gym=${gym.id}`,
  };
  const links = [
    { to: base, label: 'Overview', end: true },
    gym.plans.length > 0 && { to: `${base}/plans`, label: 'Plans' },
    gym.trainers.length > 0 && { to: `${base}/trainers`, label: 'Trainers' },
    { to: `${base}/gallery`, label: 'Gallery' },
    { to: `${base}/reviews`, label: 'Reviews' },
    { to: `${base}/contact`, label: 'Contact' },
  ].filter((l): l is { to: string; label: string; end?: boolean } => Boolean(l));

  const from = cheapestPlan(gym.plans);

  const share = async () => {
    const url = window.location.origin + base;
    try {
      if (navigator.share) return await navigator.share({ title: gym.name, url });
      await navigator.clipboard.writeText(url);
      addNotification('success', 'Link copied.');
    } catch (e) {
      // AbortError: the visitor closed the share sheet.
      if ((e as Error).name !== 'AbortError') addNotification('error', "Couldn't share. Copy the link from the address bar.");
    }
  };

  return (
    <main style={gymAccent(gym.brandColor)} className="relative isolate min-h-screen overflow-x-clip bg-[var(--color-base)] pb-28 sm:pb-24">
      <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 pt-6 sm:px-6 lg:px-8">
        <nav aria-label="Breadcrumb" className="mr-auto min-w-0">
          <ol className="flex items-center gap-1.5 text-sm text-[var(--color-muted)]">
            <li><Link to="/gyms" className="inline-flex min-h-11 items-center hover:text-[var(--color-primary)]">Gyms</Link></li>
            <li className="hidden items-center gap-1.5 sm:flex"><ChevronRight aria-hidden="true" className="h-4 w-4" /><Link to={`/gyms?city=${encodeURIComponent(gym.city)}`} className="hover:text-[var(--color-primary)]">{gym.city}</Link></li>
            <li className="flex min-w-0 items-center gap-1.5"><ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0" /><span aria-current="page" className="truncate font-semibold text-[var(--color-deepgray)]">{gym.name}</span></li>
          </ol>
        </nav>
        <button type="button" onClick={share} aria-label={`Share ${gym.name}`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-charcoal)] transition-colors hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]">
          <Share2 aria-hidden="true" className="h-5 w-5" />
        </button>
        <SaveGymButton gymId={gym.id} name={gym.name} />
      </div>
      {/* Starts behind the navbar so nothing shows through the gap between them. */}
      <div className="sticky top-[calc(var(--nav-offset)-2.25rem)] z-30 border-b pt-5 border-[var(--color-border)] bg-[var(--color-base)]/90 backdrop-blur-xl transition-[top] duration-300">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <nav aria-label={`${gym.name} pages`} className="gym-site-tabs -mx-1 flex min-w-0 flex-1 overflow-x-auto overscroll-x-contain" tabIndex={0}>
            {links.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.end}
                className={({ isActive }) =>
                  `flex min-h-12 shrink-0 items-center border-b-2 px-3 text-sm font-semibold transition-colors ${
                    isActive
                      ? 'border-[var(--gym-accent)] text-[var(--color-deepgray)]'
                      : 'border-transparent text-[var(--color-muted)] hover:text-[var(--color-deepgray)]'
                  }`
                }
              >
                {l.label}
              </NavLink>
            ))}
          </nav>
          <Link to={site.joinUrl} className="btn-primary hidden shrink-0 py-2! sm:inline-flex">
            Join now
          </Link>
        </div>
      </div>
      <div className="relative z-10"><Outlet context={site} /></div>

      {/* Phones get the join button at thumb reach on every page of the gym */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--color-border)] bg-[var(--color-surface)]/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:hidden">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-[var(--color-deepgray)]">{gym.name}</p>
            <p className="truncate text-xs text-[var(--color-muted)]">
              {from ? `From ${formatPrice(from.price)} / ${formatDuration(from.duration)}` : gym.city}
            </p>
          </div>
          {phone && (
            <a href={`tel:${phone}`} aria-label={`Call ${gym.name}`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[var(--color-border-strong)] text-[var(--color-charcoal)]">
              <Phone className="h-5 w-5" />
            </a>
          )}
          <Link to={site.joinUrl} className="btn-primary min-h-11 shrink-0 px-6!">
            Join
          </Link>
        </div>
      </div>
    </main>
  );
}
