import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Star } from 'lucide-react';
import { deleteReview, getMyReview, saveReview, type GymReview, type MyReview } from '../../api/review.api';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Stars } from '../../components/Stars';
import { useAuthStore } from '../../store/useAuthStore';
import { useGymReviews } from './gymData';
import { Notice } from './shared';

const LABELS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];
const date = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

function ReviewForm({ gymId, mine, onDone }: { gymId: string; mine: MyReview | null; onDone: () => void }) {
  const [rating, setRating] = useState(mine?.rating ?? 0);
  const [comment, setComment] = useState(mine?.comment ?? '');
  const save = useMutation({ mutationFn: () => saveReview(gymId, { rating, comment }), onSuccess: onDone });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (rating) save.mutate();
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <fieldset>
        <legend className="text-sm font-semibold text-[var(--color-deepgray)]">Your rating</legend>
        <div className="mt-1 flex items-center">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--color-primary)]">
              <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} className="sr-only" />
              <span className="sr-only">{n} {n === 1 ? 'star' : 'stars'}</span>
              <Star aria-hidden="true" className={`h-7 w-7 ${n <= rating ? 'fill-amber-500 text-amber-500' : 'text-[var(--color-border-strong)]'}`} />
            </label>
          ))}
          <span className="ml-2 text-sm text-[var(--color-muted)]">{LABELS[rating]}</span>
        </div>
      </fieldset>
      <label className="grid gap-2 text-sm font-semibold text-[var(--color-deepgray)]">
        Your review (optional)
        <textarea rows={3} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Equipment, cleanliness, trainers, crowd" className="input-field font-normal" />
      </label>
      <div className="flex gap-3">
        <button type="submit" disabled={!rating || save.isPending} className="btn-primary min-h-11">{save.isPending ? 'Saving...' : 'Post review'}</button>
        {mine && <button type="button" onClick={onDone} className="btn-outline min-h-11">Cancel</button>}
      </div>
    </form>
  );
}

function ReviewItem({ review, onRemove }: { review: GymReview; onRemove?: () => void }) {
  return (
    <li className="border-b border-[var(--color-border)] py-6 first:pt-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-bold text-[var(--color-deepgray)]">{review.name}</span>
        <Stars rating={review.rating} />
        <time dateTime={review.createdAt} className="text-sm text-[var(--color-muted)]">{date(review.createdAt)}</time>
        {onRemove && <button type="button" onClick={onRemove} className="ml-auto min-h-11 px-2 text-sm font-semibold text-red-700 hover:underline dark:text-red-400">Remove</button>}
      </div>
      {review.comment && <p className="mt-2 max-w-2xl whitespace-pre-line break-words leading-relaxed text-[var(--color-charcoal)]">{review.comment}</p>}
      {review.reply && (
        <div className="mt-4 max-w-2xl rounded-xl bg-[var(--color-base-dark)] p-4">
          <p className="text-sm font-semibold text-[var(--color-deepgray)]">Reply from the gym</p>
          <p className="mt-1 whitespace-pre-line break-words text-sm leading-relaxed text-[var(--color-charcoal)]">{review.reply}</p>
        </div>
      )}
    </li>
  );
}

export function Reviews({ gymId, limit }: { gymId: string; limit?: number }) {
  const queryClient = useQueryClient();
  const role = useAuthStore((s) => s.user?.role);
  const [page, setPage] = useState(1);
  const [writing, setWriting] = useState(false);
  const [removeId, setRemoveId] = useState<string | null>(null);
  const { data, isLoading, isError, refetch } = useGymReviews(gymId, page);
  const { data: me } = useQuery({ queryKey: ['my-review', gymId], queryFn: () => getMyReview(gymId), enabled: role === 'MEMBER' });

  const refresh = () => {
    setWriting(false);
    setRemoveId(null);
    queryClient.invalidateQueries({ queryKey: ['reviews', gymId] });
    queryClient.invalidateQueries({ queryKey: ['my-review', gymId] });
  };
  const remove = useMutation({ mutationFn: deleteReview, onSuccess: refresh });

  if (isLoading) return <div className="h-40 animate-pulse rounded-2xl bg-[var(--color-base-dark)]" />;
  if (isError || !data) {
    return <Notice>We couldn't load the reviews. <button type="button" onClick={() => refetch()} className="font-semibold text-[var(--color-primary)] underline">Try again</button></Notice>;
  }

  return (
    <div>
      {data.ratingCount > 0 && (
        <div className="mb-8 flex flex-wrap items-center gap-x-10 gap-y-5">
          <div>
            <p className="text-5xl font-extrabold tabular-nums tracking-tight text-[var(--color-deepgray)]">{data.ratingAvg.toFixed(1)}</p>
            <div className="mt-2"><Stars rating={data.ratingAvg} /></div>
            <p className="mt-1 text-sm text-[var(--color-muted)]">{data.ratingCount} {data.ratingCount === 1 ? 'review' : 'reviews'} from members</p>
          </div>
          <dl className="min-w-56 max-w-sm flex-1 space-y-1.5">
            {[5, 4, 3, 2, 1].map((n) => (
              <div key={n} className="flex items-center gap-3 text-sm tabular-nums text-[var(--color-muted)]">
                <dt className="w-12 shrink-0">{n} star</dt>
                <dd className="flex flex-1 items-center gap-3">
                  <span aria-hidden="true" className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--color-base-dark)]">
                    <span className="block h-full rounded-full bg-amber-500" style={{ width: `${((data.stars[n] ?? 0) / data.ratingCount) * 100}%` }} />
                  </span>
                  <span className="w-6 text-right">{data.stars[n] ?? 0}</span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      {me?.canReview && (
        <div className="mb-8 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          {writing || !me.review ? (
            <ReviewForm gymId={gymId} mine={me.review} onDone={refresh} />
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <p className="mr-auto flex items-center gap-3 font-semibold text-[var(--color-deepgray)]">Your review <Stars rating={me.review.rating} /></p>
              <button type="button" onClick={() => setWriting(true)} className="btn-outline min-h-11">Edit</button>
              <button type="button" onClick={() => setRemoveId(me.review!.id)} className="btn-outline min-h-11">Delete</button>
            </div>
          )}
        </div>
      )}

      {data.items.length === 0 ? (
        <Notice>No reviews yet. Members of this gym can write the first one.</Notice>
      ) : (
        <ul>
          {data.items.slice(0, limit).map((r) => (
            <ReviewItem key={r.id} review={r} onRemove={role === 'SUPER_ADMIN' ? () => setRemoveId(r.id) : undefined} />
          ))}
        </ul>
      )}

      {!limit && data.pages > 1 && (
        <div className="mt-6 flex items-center justify-center gap-4 text-sm text-[var(--color-muted)]">
          <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)} className="btn-outline min-h-11">Previous</button>
          Page {data.page} of {data.pages}
          <button type="button" disabled={page >= data.pages} onClick={() => setPage(page + 1)} className="btn-outline min-h-11">Next</button>
        </div>
      )}

      <ConfirmDialog
        open={!!removeId}
        title="Delete this review?"
        message="It will be removed from the gym page along with any reply."
        confirmLabel="Delete"
        loading={remove.isPending}
        onConfirm={() => removeId && remove.mutate(removeId)}
        onCancel={() => setRemoveId(null)}
      />
    </div>
  );
}
