import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Star } from 'lucide-react';
import { getReviews, replyToReview, type GymReview } from '../../api/review.api';
import { Stars } from '../../components/Stars';
import EmptyState from '../../components/ui/EmptyState';
import { useNotificationStore } from '../../store/useNotificationStore';

function ReviewRow({ review, onSaved }: { review: GymReview; onSaved: () => void }) {
  const addNotification = useNotificationStore((s) => s.addNotification);
  const [reply, setReply] = useState<string | null>(null);
  // Failed requests already show a toast from the API client.
  const save = useMutation({
    mutationFn: () => replyToReview(review.id, (reply ?? '').trim()),
    onSuccess: (res: { message: string }) => {
      addNotification('success', `${res.message}.`);
      setReply(null);
      onSaved();
    },
  });

  return (
    <li className="p-6">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-bold text-[var(--color-deepgray)]">{review.name}</span>
        <Stars rating={review.rating} />
        <span className="text-sm text-[var(--color-muted)]">{new Date(review.createdAt).toLocaleDateString('en-IN')}</span>
      </div>
      {review.comment && <p className="mt-2 max-w-2xl whitespace-pre-line break-words text-[var(--color-charcoal)]">{review.comment}</p>}
      {reply === null ? (
        <>
          {review.reply && (
            <div className="mt-3 max-w-2xl rounded-lg bg-[var(--color-base-dark)] p-4 text-sm">
              <p className="font-semibold text-[var(--color-deepgray)]">Your reply</p>
              <p className="mt-1 whitespace-pre-line break-words text-[var(--color-charcoal)]">{review.reply}</p>
            </div>
          )}
          <button type="button" onClick={() => setReply(review.reply ?? '')} className="btn-outline mt-3 min-h-11">{review.reply ? 'Edit reply' : 'Reply'}</button>
        </>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }} className="mt-3 max-w-2xl space-y-3">
          <textarea aria-label={`Reply to ${review.name}`} autoFocus rows={3} maxLength={1000} value={reply} onChange={(e) => setReply(e.target.value)} className="input-field" />
          <div className="flex gap-3">
            <button type="submit" disabled={save.isPending || (!reply.trim() && !review.reply)} className="btn-primary min-h-11">{reply.trim() || !review.reply ? 'Save reply' : 'Remove reply'}</button>
            <button type="button" onClick={() => setReply(null)} className="btn-outline min-h-11">Cancel</button>
          </div>
        </form>
      )}
    </li>
  );
}

export default function ReviewsTab({ gymId, live }: { gymId: string; live: boolean }) {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ['reviews', gymId, page], queryFn: () => getReviews(gymId, page), enabled: live });

  return (
    <div className="overflow-hidden rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)]">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-[var(--color-border)] px-6 py-4">
        <h2 className="mr-auto text-lg font-bold text-[var(--color-deepgray)]">Member reviews</h2>
        {!!data?.ratingCount && <p className="flex items-center gap-2 text-sm text-[var(--color-muted)]"><Stars rating={data.ratingAvg} /> {data.ratingAvg.toFixed(1)} from {data.ratingCount}</p>}
      </div>
      {!live ? (
        <EmptyState icon={<Star className="h-8 w-8" />} title="Your gym is not live yet" hint="Members can review it once it is approved." />
      ) : isLoading ? (
        <p className="p-8 text-center text-[var(--color-muted)]">Loading…</p>
      ) : isError || !data ? (
        <EmptyState title="We couldn't load your reviews" actionLabel="Try again" onAction={() => refetch()} />
      ) : data.items.length === 0 ? (
        <EmptyState icon={<Star className="h-8 w-8" />} title="No reviews yet" hint="Reviews from your members appear here and on your public gym page." />
      ) : (
        <ul className="divide-y divide-[var(--color-border)]">
          {data.items.map((r) => <ReviewRow key={r.id} review={r} onSaved={() => queryClient.invalidateQueries({ queryKey: ['reviews', gymId] })} />)}
        </ul>
      )}
      {data && data.pages > 1 && (
        <div className="flex items-center justify-center gap-4 border-t border-[var(--color-border)] p-4 text-sm text-[var(--color-muted)]">
          <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)} className="btn-outline min-h-11">Previous</button>
          Page {data.page} of {data.pages}
          <button type="button" disabled={page >= data.pages} onClick={() => setPage(page + 1)} className="btn-outline min-h-11">Next</button>
        </div>
      )}
    </div>
  );
}
