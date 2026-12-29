import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Camera } from 'lucide-react';

const greeting = () => {
  const hour = new Date().getHours();
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
};

type Props = { photo: string; name?: string; text: ReactNode; actions?: ReactNode; /** Where the owner replaces the photo. */ changeTo?: string };

/** The day's greeting on top of a photo. */
export default function PhotoBanner({ photo, name, text, actions, changeTo }: Props) {
  return (
    <section className="relative isolate mb-6 overflow-hidden rounded-2xl bg-[#2a0a12] text-white print:hidden">
      <img src={photo} alt="" className="slow-zoom absolute inset-0 -z-20 h-full w-full object-cover" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#2a0a12]/95 via-[#5c0018]/80 to-[#5c0018]/25" aria-hidden="true" />
      <div className="flex min-h-48 flex-col justify-end gap-5 p-6 pt-14 sm:p-8 md:flex-row md:items-end md:justify-between">
        <div className="stagger min-w-0">
          <p className="text-sm font-medium text-white/80">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <h2 className="mt-1 font-display text-4xl uppercase tracking-wide text-white! sm:text-5xl">{greeting()}{name ? `, ${name}` : ''}</h2>
          <p className="mt-1 text-white/85">{text}</p>
        </div>
        {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
      </div>
      {changeTo && <Link to={changeTo} className="absolute right-3 top-3 flex min-h-9 items-center gap-1.5 rounded-full bg-black/55 px-3 text-xs font-semibold transition-colors hover:bg-black/75"><Camera className="h-3.5 w-3.5" aria-hidden="true" /> Change photo</Link>}
    </section>
  );
}
