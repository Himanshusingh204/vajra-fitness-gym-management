import { gymPath } from '../../utils/routes';
import { useState } from 'react';
import { usePageMeta } from '../../hooks/usePageMeta';
import { useGymSite } from './gymData';
import Lightbox from './Lightbox';
import { GymPageIntro, JoinBand } from './shared';

export default function GymGalleryPage() {
  const { gym, images, joinUrl } = useGymSite();
  usePageMeta(`Photos of ${gym.name}`, `See the training floor and facilities at ${gym.name} in ${gym.city}.`, `${gymPath(gym)}/gallery`);
  const [open, setOpen] = useState<number | null>(null);
  // The last photo stretches to close the gap in the final row (two columns on phones, three from md)
  const rest = images.length - 1;
  const lastSpan = `${rest % 2 ? 'col-span-2 aspect-[8/3]' : ''} ${['md:col-span-1 md:aspect-[4/3]', 'md:col-span-3 md:aspect-[4/1]', 'md:col-span-2 md:aspect-[8/3]'][(rest - 2 + 3) % 3]}`;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <GymPageIntro eyebrow="Photos" title="Inside the gym" description={`The training floor and facilities at ${gym.name}. Tap a photo to see it full screen.`} photo={2} />
      {images.some((image) => image.alt === 'Illustrative gym photo') && <p className="mt-5 text-sm text-[var(--color-muted)]">Illustrative photos are included where the gym has not provided enough images.</p>}
      <div className="mt-8 md:mt-12">
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
          {images.map((img, i) => (
            <button
              key={img.src}
              type="button"
              onClick={() => setOpen(i)}
              aria-label={`Open photo ${i + 1}`}
              className={`group overflow-hidden rounded-2xl bg-[var(--color-base-dark)] ${i === 0 ? 'col-span-2 row-span-2 aspect-[4/3] md:aspect-auto' : `aspect-[4/3] ${i === images.length - 1 ? lastSpan : ''}`}`}
            >
              <img
                src={img.src}
                alt={img.alt}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
              />
            </button>
          ))}
        </div>
      </div>
      <JoinBand gym={gym} joinUrl={joinUrl} />
      {open !== null && <Lightbox images={images} start={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
