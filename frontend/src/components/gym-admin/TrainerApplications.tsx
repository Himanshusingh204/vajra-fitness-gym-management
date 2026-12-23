import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, UserCheck, X } from 'lucide-react';
import { approveTrainerApplication, getTrainerApplications, rejectTrainerApplication } from '../../api/staff.api';
import { useNotificationStore } from '../../store/useNotificationStore';
import EmptyState from '../ui/EmptyState';

const TrainerApplications = ({ gymId }: { gymId: string }) => {
  const queryClient = useQueryClient();
  const [rejecting, setRejecting] = useState<{ id: string; reason: string } | null>(null);
  const addNotification = useNotificationStore((s) => s.addNotification);

  const { data: applications = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['trainer-applications', gymId],
    queryFn: () => getTrainerApplications(gymId),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['trainer-applications', gymId] });
    queryClient.invalidateQueries({ queryKey: ['staff', gymId] });
  };
  const failed = (err: any) => addNotification('error', err.response?.data?.error || 'Something went wrong.');

  const approve = useMutation({
    mutationFn: approveTrainerApplication,
    onSuccess: () => {
      addNotification('success', 'Trainer approved.');
      refresh();
    },
    onError: failed,
  });
  const reject = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => rejectTrainerApplication(id, reason.trim() || undefined),
    onSuccess: () => {
      setRejecting(null);
      addNotification('success', 'Application rejected.');
      refresh();
    },
    onError: failed,
  });
  const busy = approve.isPending || reject.isPending;

  return (
    <div className="bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] p-6">
      <h3 className="font-bold text-lg dark:text-white mb-1">Trainer applications</h3>
      <p className="text-sm text-gray-500 mb-4">Trainers who signed up for your gym on their own. They can't take bookings until you approve them.</p>

      {isLoading ? (
        <p className="text-sm text-gray-500">Loading applications...</p>
      ) : isError ? (
        <EmptyState title="Couldn't load applications" hint="Check your connection and try again." actionLabel="Retry" onAction={() => refetch()} />
      ) : applications.length === 0 ? (
        <EmptyState icon={<UserCheck className="h-8 w-8" />} title="No pending applications" hint="New trainer signups will show up here for your review." />
      ) : (
        <ul className="divide-y divide-gray-100 dark:divide-white/5">
          {applications.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
              <div>
                <p className="font-semibold dark:text-white">{a.user.username}</p>
                <p className="text-xs text-gray-500">
                  {a.user.email}{a.user.phone ? ` · ${a.user.phone}` : ''}
                  {a.specialization ? ` · ${a.specialization}` : ''}
                  {a.experienceYears != null ? ` · ${a.experienceYears} yrs` : ''}
                  {a.city ? ` · ${a.city}` : ''}
                </p>
                {a.bio && <p className="mt-1 text-xs text-gray-500 max-w-xl">{a.bio}</p>}
              </div>
              <div className="flex gap-2">
                <button type="button" className="btn-primary px-3 py-1.5 text-sm" onClick={() => approve.mutate(a.id)} disabled={busy}>
                  <Check className="w-4 h-4" /> Approve
                </button>
                <button type="button" className="text-red-600 hover:underline inline-flex items-center gap-1" onClick={() => setRejecting({ id: a.id, reason: '' })} disabled={busy}>
                  <X className="w-4 h-4" /> Reject
                </button>
              </div>
              {rejecting?.id === a.id && (
                <form className="flex w-full flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); reject.mutate(rejecting); }}>
                  <div className="min-w-0 flex-1 basis-64">
                    <label htmlFor={`reject-${a.id}`} className="mb-1.5 block text-sm font-semibold dark:text-white">Reason (optional, the trainer sees it)</label>
                    <input id={`reject-${a.id}`} autoFocus maxLength={300} className="input-field" value={rejecting.reason} onChange={(e) => setRejecting({ id: a.id, reason: e.target.value })} />
                  </div>
                  <button type="submit" className="btn-primary px-4 py-2 text-sm" disabled={busy}>Reject application</button>
                  <button type="button" className="btn-outline px-4 py-2 text-sm" onClick={() => setRejecting(null)}>Back</button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default TrainerApplications;
