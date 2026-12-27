import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Apple, ArrowRight, BookOpen, Check, Download, Laptop, Monitor, Smartphone, Tablet, Terminal, type LucideIcon } from 'lucide-react';
import { Reveal } from '../components/Reveal';
import { usePageMeta } from '../hooks/usePageMeta';
import { useInstallPrompt } from '../hooks/useInstallPrompt';
import { ANDROID_DOWNLOAD_URL, DESKTOP_DOWNLOAD_URL } from '../utils/constants';
import { ROUTES } from '../utils/routes';

type Platform = {
  id: string; name: string; icon: LucideIcon; tint: string; intro: string; steps: string[];
  tip: string; image: string; alt: string; wide?: boolean; href?: string; button?: string;
};

// Every gradient is dark enough for white text on top.
const PLATFORMS: Platform[] = [
  {
    id: 'android', name: 'Android', icon: Smartphone, tint: 'from-emerald-800 to-teal-950', image: 'member-home', alt: 'Member home screen on a phone',
    ...(ANDROID_DOWNLOAD_URL
      ? {
          intro: 'Download the app file and open it. It works on Android 7 and later.', href: ANDROID_DOWNLOAD_URL, button: 'Download for Android',
          steps: ['Tap Download for Android.', 'Open the file from your notifications or the Downloads folder.', 'If your phone asks, allow your browser to install apps.', 'Open Kavach and sign in.'],
        }
      : {
          intro: 'Add Kavach to your home screen from Chrome. It takes a few taps and almost no space.',
          steps: ['Open this website in Chrome.', 'Tap the three dots in the top corner.', 'Tap Add to Home screen, then Install.', 'Open Kavach from your home screen and sign in.'],
        }),
    tip: "Can't see Add to Home screen? Make sure you are in Chrome itself, not inside WhatsApp or Instagram.",
  },
  {
    id: 'ios', name: 'iPhone and iPad', icon: Tablet, tint: 'from-sky-800 to-indigo-950', image: 'tracker', alt: 'Daily tracker screen on a phone',
    intro: 'Add Kavach to your home screen from Safari. You do not need the App Store.',
    steps: ['Open this website in Safari.', 'Tap the Share button, the square with an arrow.', 'Scroll down and tap Add to Home Screen.', 'Tap Add, then open Kavach and sign in.'],
    tip: 'If Add to Home Screen is missing, scroll to the end of the Share list and tap Edit Actions.',
  },
  {
    id: 'windows', name: 'Windows', icon: Monitor, tint: 'from-blue-800 to-slate-950', image: 'owner-home', alt: 'Gym owner dashboard on a computer', wide: true,
    intro: 'A real desktop app for the front desk, with quick check-in and Windows alerts. For Windows 10 and 11, 64-bit.',
    href: DESKTOP_DOWNLOAD_URL, button: 'Download for Windows',
    steps: ['Click Download for Windows.', 'Open Kavach-Fitness-Setup.exe from your Downloads folder.', 'If Windows says it protected your PC, choose More info, then Run anyway.', 'Sign in. Press Ctrl+Shift+K any time to check someone in.'],
    tip: 'Windows shows that notice because the app is new and not signed yet. Only run a file you downloaded from this page.',
  },
  {
    id: 'mac', name: 'Mac', icon: Laptop, tint: 'from-violet-800 to-zinc-950', image: 'members', alt: 'Members list on a computer', wide: true,
    intro: 'Keep Kavach in your Dock and open it in its own window.',
    steps: ['Open this website in Safari.', 'In the menu bar choose File, then Add to Dock.', 'Click Add.', 'Open Kavach from the Dock and sign in.'],
    tip: 'Add to Dock needs macOS Sonoma or later. On an older Mac, use Chrome and choose Install from its menu.',
  },
  {
    id: 'linux', name: 'Linux', icon: Terminal, tint: 'from-orange-800 to-stone-950', image: 'fees', alt: 'Fees list on a computer', wide: true,
    intro: 'Install it from Chrome, Chromium or Edge. It opens like any other app on your system.',
    steps: ['Open this website in Chrome, Chromium or Edge.', 'Click the install icon at the end of the address bar.', 'Click Install.', 'Open Kavach from your app menu and sign in.'],
    tip: 'Firefox on Linux cannot install websites as apps. A bookmark works just as well.',
  },
];

const FACTS = [
  ['One login everywhere', 'Use the same email and password as on this website. There is no second account to make.'],
  ['Your plan comes along', "Your gym's subscription works the same on every device. Renew once and you are done."],
  ['Always up to date', 'Apps added from the browser update by themselves. For Windows, come back here for new versions.'],
];

const Frame = ({ wide, children }: { wide?: boolean; children: ReactNode }) => (
  <div className={`mx-auto overflow-hidden bg-black shadow-2xl ring-1 ring-white/20 ${wide ? 'w-full max-w-xl rounded-xl p-2' : 'w-52 rounded-[2rem] p-2 sm:w-60'}`}>{children}</div>
);

export default function DownloadPage() {
  usePageMeta(undefined, undefined, '/download');
  // Opened from another page, the browser looks for the chapter before this page has loaded.
  useEffect(() => { document.getElementById(window.location.hash.slice(1))?.scrollIntoView(); }, []);
  const install = useInstallPrompt();

  return (
    <div className="overflow-x-clip bg-[var(--color-base)]">
      <header className="under-nav relative overflow-hidden px-4 pb-14 pt-32 text-center sm:px-6 md:pt-40">
        <img src="/gym/hero.webp" srcSet="/gym/hero-960.webp 960w, /gym/hero.webp 1600w" sizes="100vw" alt="" className="absolute inset-0 h-full w-full object-cover opacity-20" />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-[var(--color-base)]/60 to-[var(--color-base)]" />
        <div className="relative mx-auto max-w-3xl">
          <Reveal><span className="eyebrow">Get the app</span></Reveal>
          <Reveal delay={80}>
            <h1 className="display mt-4 text-4xl leading-[1.02] sm:text-6xl">Your gym, <span className="text-[var(--color-primary)]">on every screen.</span></h1>
          </Reveal>
          <Reveal delay={150}>
            <p className="mx-auto mt-4 max-w-xl text-lg text-[var(--color-muted)]">Pick your device below. Each one has four short steps, and most people finish in about a minute.</p>
            {install && <button type="button" onClick={install} className="btn-primary mt-6 min-h-11"><Download className="h-4 w-4" aria-hidden="true" /> Install on this device now</button>}
          </Reveal>
          <Reveal delay={220}>
            <nav aria-label="Choose your device" className="mt-8 flex flex-wrap justify-center gap-3">
              {PLATFORMS.map(({ id, name, icon: Icon, tint }) => (
                <a key={id} href={`#${id}`} className={`inline-flex min-h-11 items-center gap-2 rounded-full bg-gradient-to-br px-5 text-sm font-semibold text-white transition-transform motion-safe:hover:-translate-y-0.5 ${tint}`}>
                  {id === 'ios' ? <Apple className="h-4 w-4" aria-hidden="true" /> : <Icon className="h-4 w-4" aria-hidden="true" />} {name}
                </a>
              ))}
            </nav>
          </Reveal>
        </div>
      </header>

      <div className="mx-auto max-w-6xl space-y-8 px-4 pb-16 sm:px-6 lg:px-8">
        {PLATFORMS.map((p, i) => (
          <Reveal key={p.id}>
            <section id={p.id} aria-labelledby={`${p.id}-title`} className={`grid scroll-mt-28 items-center gap-8 overflow-hidden rounded-3xl bg-gradient-to-br p-6 text-white sm:p-10 lg:grid-cols-2 ${p.tint}`}>
              <div className={i % 2 ? 'lg:order-2' : ''}>
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15"><p.icon className="h-6 w-6" aria-hidden="true" /></span>
                <h2 id={`${p.id}-title`} className="mt-4 text-3xl font-extrabold tracking-tight text-white!">{p.name}</h2>
                <p className="mt-2 text-white/90">{p.intro}</p>
                {p.href && <a href={p.href} className="mt-5 inline-flex min-h-12 items-center gap-2 rounded-full bg-white px-6 font-bold text-zinc-900 transition-transform motion-safe:hover:-translate-y-0.5"><Download className="h-5 w-5" aria-hidden="true" /> {p.button}</a>}
                <ol className="mt-6 space-y-3">
                  {p.steps.map((step, n) => (
                    <li key={step} className="flex gap-3">
                      <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/20 text-sm font-bold">{n + 1}</span>
                      <span className="pt-0.5">{step}</span>
                    </li>
                  ))}
                </ol>
                <p className="mt-6 rounded-xl bg-black/25 p-4 text-sm"><strong>Stuck?</strong> {p.tip}</p>
              </div>
              <Frame wide={p.wide}>
                <img src={`/guide/${p.image}.webp`} alt={p.alt} loading="lazy" width={p.wide ? 1200 : 540} height={p.wide ? 750 : 1080} className={`h-auto w-full ${p.wide ? 'rounded-lg' : 'rounded-[1.5rem]'}`} />
              </Frame>
            </section>
          </Reveal>
        ))}

        <ul className="grid gap-4 pt-4 md:grid-cols-3">
          {FACTS.map(([title, text], i) => (
            <Reveal key={title} as="li" delay={i * 80} className="card p-6">
              <Check className="h-6 w-6 text-[var(--color-primary)]" aria-hidden="true" />
              <h2 className="mt-3 font-bold dark:text-white">{title}</h2>
              <p className="mt-1 text-[var(--color-muted)]">{text}</p>
            </Reveal>
          ))}
        </ul>
        <div className="flex flex-wrap items-center justify-center gap-4 pt-4 text-center">
          <Link to="/guide" className="btn-primary min-h-11"><BookOpen className="h-4 w-4" aria-hidden="true" /> Read the full guide</Link>
          <Link to={ROUTES.register} className="btn-outline min-h-11">Make an account <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
        </div>
      </div>
    </div>
  );
}
