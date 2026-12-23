import { Star } from 'lucide-react';

export function Stars({ rating, className = 'h-4 w-4' }: { rating: number; className?: string }) {
  return (
    <span role="img" aria-label={`${rating} out of 5 stars`} className="inline-flex gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} aria-hidden="true" className={`${className} ${n <= Math.round(rating) ? 'fill-amber-500 text-amber-500' : 'text-[var(--color-border-strong)]'}`} />
      ))}
    </span>
  );
}

// "4.5 (12)" for cards and headers. Nothing is shown until a gym has a review.
export function RatingBadge({ avg = 0, count = 0 }: { avg?: number; count?: number }) {
  if (!count) return null;
  return (
    <span className="inline-flex shrink-0 items-center gap-1 text-sm font-bold tabular-nums text-[var(--color-deepgray)]">
      <Star aria-hidden="true" className="h-4 w-4 fill-amber-500 text-amber-500" />
      <span className="sr-only">Rated</span>
      {avg.toFixed(1)}
      <span className="font-medium text-[var(--color-muted)]">({count})</span>
    </span>
  );
}
