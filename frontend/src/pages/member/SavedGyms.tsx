import { gymPath } from '../../utils/routes';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { getSavedGyms } from '../../api/review.api';
import SaveGymButton from '../../components/SaveGymButton';

export default function SavedGyms() {
  const { data: gyms = [] } = useQuery({ queryKey: ['saved-gyms'], queryFn: getSavedGyms, staleTime: 60_000 });
  if (gyms.length === 0) return null;
  return (
    <section className="mb-10">
      <h3 className="mb-3 text-lg font-bold text-[var(--color-deepgray)]">Saved gyms</h3>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {gyms.map((g) => (
          <li key={g.id} className="flex items-center gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
            <img src={g.imageUrl ?? '/gym/1.webp'} alt="" className="h-14 w-14 shrink-0 rounded-lg object-cover" />
            <Link to={gymPath(g)} className="min-w-0 flex-1">
              <span className="block truncate font-bold text-[var(--color-deepgray)]">{g.name}</span>
              <span className="block truncate text-sm text-[var(--color-muted)]">{g.city}, {g.state}</span>
            </Link>
            <SaveGymButton gymId={g.id} name={g.name} />
          </li>
        ))}
      </ul>
    </section>
  );
}
