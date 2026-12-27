import { gymPath } from '../../utils/routes';
import { usePageMeta } from '../../hooks/usePageMeta';
import { useGymSite } from './gymData';
import { Reviews } from './Reviews';
import { GymPageIntro, JoinBand } from './shared';

export default function GymReviewsPage() {
  const { gym, joinUrl } = useGymSite();
  usePageMeta(`Reviews of ${gym.name}`, `Ratings and reviews from members of ${gym.name} in ${gym.city}.`, `${gymPath(gym)}/reviews`);
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <GymPageIntro eyebrow="Reviews" title="What members say" description={`Only people who have trained at ${gym.name} can review it.`} photo={2} />
      <div className="mt-10 md:mt-14"><Reviews gymId={gym.id} /></div>
      <JoinBand gym={gym} joinUrl={joinUrl} />
    </div>
  );
}
