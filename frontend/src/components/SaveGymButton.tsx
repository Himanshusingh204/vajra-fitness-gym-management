import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { Heart } from 'lucide-react';
import { getSavedGyms, setGymSaved } from '../api/review.api';
import { useAuthStore } from '../store/useAuthStore';
import { ROUTES } from '../utils/routes';

export default function SaveGymButton({ gymId, name, className = '' }: { gymId: string; name: string; className?: string }) {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: gyms = [] } = useQuery({ queryKey: ['saved-gyms'], queryFn: getSavedGyms, enabled: !!user, staleTime: 60_000 });
  const saved = gyms.some((g) => g.id === gymId);
  const toggle = useMutation({
    mutationFn: () => setGymSaved(gymId, !saved),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['saved-gyms'] }),
  });

  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? `Remove ${name} from saved gyms` : `Save ${name}`}
      disabled={toggle.isPending}
      onClick={() => (user ? toggle.mutate() : navigate(`${ROUTES.login}?redirect=${encodeURIComponent(`/gyms/${gymId}`)}`))}
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-charcoal)] transition-colors hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)] ${className}`}
    >
      <Heart aria-hidden="true" className={`h-5 w-5 ${saved ? 'fill-[var(--color-primary)] text-[var(--color-primary)]' : ''}`} />
    </button>
  );
}
