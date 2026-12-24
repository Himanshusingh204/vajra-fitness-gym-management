// The gym's logo, or its first letter on its own colour until it uploads one.
export default function GymLogo({ gym, className = 'h-14 w-14' }: { gym: { name: string; logoUrl?: string | null; brandColor?: string | null }; className?: string }) {
  if (gym.logoUrl) return <img src={gym.logoUrl} alt={`${gym.name} logo`} loading="lazy" className={`shrink-0 rounded-xl border border-[var(--color-border)] bg-white object-contain p-1 ${className}`} />;
  const brand = gym.brandColor && /^#[0-9a-f]{6}$/i.test(gym.brandColor) ? gym.brandColor : '#7a0019';
  return (
    <span aria-hidden="true" style={{ backgroundColor: `color-mix(in srgb, ${brand} 75%, black)` }} className={`flex shrink-0 items-center justify-center rounded-xl border-2 border-[var(--color-surface)] text-xl font-extrabold text-white ${className}`}>
      {gym.name.charAt(0).toUpperCase()}
    </span>
  );
}
