import { useState } from 'react';
import { Link } from 'react-router';
import { BadgeCheck, Clock, Images, MapPin, Navigation, Phone } from 'lucide-react';
import { RatingBadge } from '../../components/Stars';
import { usePageMeta } from '../../hooks/usePageMeta';
import { facilityIcon } from './facilityIcons';
import { fullAddress, mapsLink, splitList, useGymReviews, useGymSite, whatsappLink } from './gymData';
import JoinCard from './JoinCard';
import Lightbox from './Lightbox';
import { Reviews } from './Reviews';
import { PlanGrid, Section, TextLink, Timetable, TrainerList } from './shared';

const PREVIEW_PLANS = 3;
const PREVIEW_TRAINERS = 3;
const PREVIEW_REVIEWS = 3;
const MOSAIC_PHOTOS = 5;

export default function GymOverviewPage() {
  const { gym, base, images, phone } = useGymSite();
  usePageMeta(
    gym.name,
    `${gym.name} in ${gym.city}. ${gym.tagline ?? 'View membership plans, trainers, class timings and contact details.'}`,
    `/gyms/${gym.id}`,
  );
  const [photo, setPhoto] = useState<number | null>(null);
  const { data: reviews } = useGymReviews(gym.id);

  const facilities = splitList(gym.facilities);
  const address = fullAddress(gym);
  const mapQuery = gym.lat != null && gym.lng != null ? `${gym.lat},${gym.lng}` : address;
  const about = gym.description ?? gym.tagline;
  // One large photo, or one large and four small. Anything between leaves a hole.
  const mosaic = images.slice(0, images.length >= MOSAIC_PHOTOS ? MOSAIC_PHOTOS : images.length >= 3 ? 3 : 1);

  return (
    <div className="mx-auto max-w-7xl px-4 pt-4 sm:px-6 lg:px-8">
      <div className={`relative grid h-64 gap-2 overflow-hidden rounded-2xl sm:h-96 lg:h-[28rem] ${mosaic.length === 1 ? '' : mosaic.length === 3 ? 'sm:grid-cols-[2fr_1fr] sm:grid-rows-2' : 'sm:grid-cols-[2fr_1fr_1fr] sm:grid-rows-2'}`}>
        {mosaic.map((img, i) => (
          <button
            key={img.src}
            type="button"
            onClick={() => setPhoto(i)}
            aria-label={`Open photo ${i + 1}`}
            className={`group min-h-0 overflow-hidden bg-[var(--color-base-dark)] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white ${i === 0 ? 'row-span-full' : 'hidden sm:block'}`}
          >
            <img
              src={img.src}
              alt={img.alt}
              fetchPriority={i === 0 ? 'high' : 'auto'}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none"
            />
          </button>
        ))}
        <button type="button" onClick={() => setPhoto(0)} className="glass-nav absolute bottom-3 right-3 inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold text-[var(--color-deepgray)]">
          <Images className="h-4 w-4" /> All {images.length} photos
        </button>
      </div>

      <div className="mt-8 grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <header className="min-w-0">
          <div className="flex items-start gap-4">
            {gym.logoUrl && <img src={gym.logoUrl} alt="" className="h-14 w-14 shrink-0 rounded-xl border border-[var(--color-border)] bg-white object-contain p-1" />}
            <div className="min-w-0">
              <h1 className="break-words text-3xl font-extrabold leading-tight tracking-tight text-[var(--color-deepgray)] sm:text-5xl">{gym.name}</h1>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--color-secondary)]"><BadgeCheck aria-hidden="true" className="h-5 w-5" /> Verified gym</span>
                <RatingBadge avg={reviews?.ratingAvg ?? gym.ratingAvg} count={reviews?.ratingCount ?? gym.ratingCount} />
              </div>
            </div>
          </div>
          <ul className="mt-6 space-y-3 text-[var(--color-charcoal)]">
            <li className="flex items-start gap-3">
              <MapPin aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-primary)]" />
              <span className="min-w-0 break-words">{address} <a href={mapsLink(mapQuery)} target="_blank" rel="noreferrer" className="ml-1 whitespace-nowrap font-semibold text-[var(--color-primary)] hover:underline">Directions</a></span>
            </li>
            {gym.openingHours && <li className="flex items-start gap-3"><Clock aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-primary)]" /> {gym.openingHours}</li>}
            {phone && <li className="flex items-start gap-3"><Phone aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-primary)]" /> <a href={`tel:${phone}`} className="hover:underline">{phone}</a></li>}
          </ul>
        </header>

        <aside className="lg:row-span-2">
          <div className="lg:sticky lg:top-[calc(var(--nav-offset)+4.5rem)] lg:transition-[top] lg:duration-300"><JoinCard /></div>
        </aside>

        {/* The first section sits close to the header; the rest keep their own spacing. */}
        <div className="min-w-0 [&>:first-child]:mt-4">
          {about && (
            <Section title="About the gym">
              <p className="max-w-2xl whitespace-pre-line text-lg leading-relaxed text-[var(--color-charcoal)]">{about}</p>
            </Section>
          )}

          {facilities.length > 0 && (
            <Section title="Facilities">
              <ul className="grid grid-cols-2 gap-3 xl:grid-cols-3">
                {facilities.map((f) => {
                  const Icon = facilityIcon(f);
                  return (
                    <li key={f} className="flex min-w-0 items-center gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5">
                      <Icon aria-hidden="true" className="h-5 w-5 shrink-0 text-[var(--color-primary)]" />
                      <span className="min-w-0 break-words text-sm font-semibold text-[var(--color-deepgray)]">{f}</span>
                    </li>
                  );
                })}
              </ul>
            </Section>
          )}

          {gym.plans.length > 0 && (
            <Section title="Membership plans" action={gym.plans.length > PREVIEW_PLANS && <TextLink to={`${base}/plans`}>All {gym.plans.length} plans</TextLink>}>
              <PlanGrid plans={gym.plans} limit={PREVIEW_PLANS} />
            </Section>
          )}

          {(gym.parking || gym.accessibility || gym.rules) && (
            <Section title="Good to know">
              <dl className="grid gap-x-10 sm:grid-cols-2">
                {([['Parking', gym.parking], ['Accessibility', gym.accessibility], ['Gym guidelines', gym.rules]] as const).filter(([, value]) => value).map(([label, value]) => (
                  <div key={label} className="border-b border-[var(--color-border)] py-5">
                    <dt className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--color-primary)]">{label}</dt>
                    <dd className="mt-2 whitespace-pre-line text-base leading-relaxed text-[var(--color-charcoal)]">{value}</dd>
                  </div>
                ))}
              </dl>
            </Section>
          )}

          {gym.trainers.length > 0 && (
            <Section title="Trainers" action={gym.trainers.length > PREVIEW_TRAINERS && <TextLink to={`${base}/trainers`}>All trainers</TextLink>}>
              <TrainerList trainers={gym.trainers} limit={PREVIEW_TRAINERS} />
            </Section>
          )}

          {gym.classes.length > 0 && (
            <Section title="Class timetable">
              <Timetable classes={gym.classes} />
            </Section>
          )}

          <Section title="Reviews" action={(reviews?.ratingCount ?? 0) > PREVIEW_REVIEWS && <TextLink to={`${base}/reviews`}>All reviews</TextLink>}>
            <Reviews gymId={gym.id} limit={PREVIEW_REVIEWS} />
          </Section>

          <Section title="Location">
            <div className="overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]">
              <iframe
                title={`Map showing ${gym.name}`}
                src={`https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&z=15&output=embed`}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="h-72 w-full border-0"
              />
              <div className="flex flex-wrap items-center gap-3 p-5">
                <p className="w-full min-w-0 break-words font-semibold text-[var(--color-deepgray)]">{address}</p>
                <a href={mapsLink(mapQuery)} target="_blank" rel="noreferrer" className="btn-primary min-h-11"><Navigation className="h-4 w-4" /> Directions</a>
                {phone && <a href={whatsappLink(phone)} target="_blank" rel="noreferrer" className="btn-outline min-h-11">WhatsApp</a>}
                <Link to={`${base}/contact`} className="btn-outline min-h-11">Send a message</Link>
              </div>
            </div>
          </Section>
        </div>
      </div>
      {photo !== null && <Lightbox images={images} start={photo} onClose={() => setPhoto(null)} />}
    </div>
  );
}
