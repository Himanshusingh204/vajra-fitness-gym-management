import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Link, useLocation, useNavigate } from 'react-router';
import { ArrowRight, BookOpen, Check, Download, Laptop, Minus, Monitor, Smartphone, Tablet, Terminal, type LucideIcon } from 'lucide-react';
import { Reveal } from '../components/Reveal';
import { usePageMeta } from '../hooks/usePageMeta';
import { useInstallPrompt } from '../hooks/useInstallPrompt';
import { ANDROID_DOWNLOAD_URL, DESKTOP_DOWNLOAD_URL, SITE_URL } from '../utils/constants';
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

const detect = () => {
  const ua = navigator.userAgent;
  if (/android/i.test(ua)) return 'android';
  // An iPad calls itself a Mac, but a Mac has no touch screen.
  if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  if (/macintosh/i.test(ua)) return 'mac';
  return /linux|cros/i.test(ua) ? 'linux' : 'windows';
};

// Feature, then: added from the browser, Windows app.
const COMPARE: [string, boolean, boolean][] = [
  ['Same login and records as the website', true, true],
  ['Opens in its own window', true, true],
  ['Updates by itself', true, false],
  ['Shows your last data without internet', false, true],
  ['Saves check-ins offline and sends them later', false, true],
  ['Check-in shortcut, Ctrl+Shift+K', false, true],
];

const QUESTIONS = [
  ['Do I need a new account?', 'No. Use the same email and password as on this website.'],
  ['Does it cost anything?', 'The app is free. Gym owners pay for their gym plan, and it covers every device.'],
  ['Will it fill up my phone?', 'No. Added from the browser, it takes very little space.'],
  ['How do I update it?', 'Added from the browser, it updates by itself. For the Windows app, download the new version from this page and install it over the old one.'],
  ['How do I remove it?', 'On a phone, press and hold the icon and choose Remove. On Windows, open Settings, then Apps, and uninstall Kavach Fitness. Your account and records stay safe.'],
];

const Mark = ({ yes }: { yes: boolean }) => (yes
  ? <><Check className="h-5 w-5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" /><span className="sr-only">Yes</span></>
  : <><Minus className="h-5 w-5 text-[var(--color-muted)]" aria-hidden="true" /><span className="sr-only">No</span></>);

export default function DownloadPage() {
  usePageMeta(undefined, undefined, '/download');
  // Opened from another page, the browser looks for the device before this page has loaded.
  useEffect(() => { document.getElementById(window.location.hash.slice(1))?.scrollIntoView(); }, []);
  const install = useInstallPrompt();
  const navigate = useNavigate();
  const hash = useLocation().hash.slice(1);
  const [mine] = useState(detect);
  const p = PLATFORMS.find((x) => x.id === hash) ?? PLATFORMS.find((x) => x.id === mine)!;
  const own = PLATFORMS.find((x) => x.id === mine)!;

  return (
    <div className="mx-auto max-w-7xl px-4 pb-20 pt-8 sm:px-6 md:pt-14 lg:px-8">
      <header className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div>
          <h1 className="display text-4xl leading-[1.02] sm:text-6xl">Kavach on your <span className="text-[var(--color-primary)]">phone and computer</span></h1>
          <p className="mt-4 max-w-lg text-lg text-[var(--color-muted)]">Follow your plan, check people in or run the front desk from one icon, with the login you already have.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            {own.href
              ? <a href={own.href} className="btn-primary min-h-12 px-6"><Download className="h-5 w-5" aria-hidden="true" /> {own.button}</a>
              : install
                ? <button type="button" onClick={install} className="btn-primary min-h-12 px-6"><Download className="h-5 w-5" aria-hidden="true" /> Install on this device</button>
                : <a href={`#${own.id}`} className="btn-primary min-h-12 px-6">Steps for {own.name} <ArrowRight className="h-5 w-5" aria-hidden="true" /></a>}
            <Link to="/guide" className="btn-outline min-h-12 px-6"><BookOpen className="h-5 w-5" aria-hidden="true" /> User guide</Link>
          </div>
          <div className="mt-8 hidden items-center gap-4 lg:flex">
            <span className="rounded-lg bg-white p-2 ring-1 ring-[var(--color-border)]"><QRCodeSVG value={`${SITE_URL}/download`} size={88} title="QR code for this page" /></span>
            <p className="max-w-[16rem] text-sm text-[var(--color-muted)]"><strong className="block text-[var(--color-deepgray)]">Want it on your phone?</strong> Point your phone camera at the code to open this page there.</p>
          </div>
        </div>
        <Reveal variant="right" className="relative pb-6 pr-2 sm:pl-10">
          <img src="/guide/owner-home.webp" alt="Gym owner dashboard on a computer" width={1200} height={750} className="h-auto w-full rounded-xl border-4 border-zinc-900 shadow-2xl" />
          <img src="/guide/tracker.webp" alt="Daily tracker on a phone" width={540} height={1080} className="absolute bottom-0 left-0 h-auto w-[24%] rounded-2xl border-4 border-zinc-900 shadow-2xl" />
        </Reveal>
      </header>

      <section aria-labelledby="steps-title" className="mt-16">
        <h2 id="steps-title" className="text-3xl font-extrabold tracking-tight text-[var(--color-deepgray)]">Pick your device</h2>
        <div className="mt-6 grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
          <div role="group" aria-label="Device" className="grid grid-cols-2 gap-2 self-start sm:grid-cols-3 lg:grid-cols-1">
            {PLATFORMS.map(({ id, name, icon: Icon }) => (
              <button key={id} type="button" aria-pressed={id === p.id} onClick={() => navigate(`#${id}`, { replace: true, preventScrollReset: true })}
                className={`flex min-h-14 items-center gap-3 rounded-xl border px-4 text-left text-sm font-semibold transition-colors ${id === p.id ? 'border-[var(--color-primary)] bg-[var(--color-primary)]/10 text-[var(--color-primary)]' : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-charcoal)] hover:border-[var(--color-primary)]'}`}>
                <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>{name}{id === mine && <span className="block text-xs font-medium text-[var(--color-muted)]">This device</span>}</span>
              </button>
            ))}
          </div>

          <div key={p.id} id={p.id} className={`panel-in grid scroll-mt-28 gap-8 overflow-hidden rounded-2xl bg-gradient-to-br p-6 text-white sm:p-8 ${p.wide ? 'xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]' : 'md:grid-cols-[minmax(0,1fr)_14rem]'} ${p.tint}`}>
            <div>
              <h3 className="text-2xl font-extrabold tracking-tight text-white!">{p.name}</h3>
              <p className="mt-2 text-white/90">{p.intro}</p>
              {p.href && <a href={p.href} className="mt-5 inline-flex min-h-12 items-center gap-2 rounded-lg bg-white px-5 font-bold text-zinc-900 transition-colors hover:bg-zinc-100"><Download className="h-5 w-5" aria-hidden="true" /> {p.button}</a>}
              <ol className="mt-6 space-y-3">
                {p.steps.map((step, n) => (
                  <li key={step} className="flex gap-3">
                    <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/20 text-sm font-bold">{n + 1}</span>
                    <span className="pt-0.5">{step}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-6 border-l-2 border-white/40 pl-4 text-sm text-white/90"><strong className="text-white">Stuck?</strong> {p.tip}</p>
            </div>
            <img src={`/guide/${p.image}.webp`} alt={p.alt} loading="lazy" width={p.wide ? 1200 : 540} height={p.wide ? 750 : 1080} className={`h-auto self-center border-4 border-black/60 shadow-2xl ${p.wide ? 'w-full rounded-xl' : 'w-44 rounded-3xl md:w-full'}`} />
          </div>
        </div>
      </section>

      <div className="mt-16 grid gap-12 lg:grid-cols-2">
        <Reveal as="section">
          <h2 className="text-2xl font-extrabold tracking-tight text-[var(--color-deepgray)]">What you get</h2>
          <table className="mt-4 w-full text-left text-sm">
            <thead><tr className="border-b border-[var(--color-border)] text-[var(--color-muted)]"><td /><th scope="col" className="px-2 py-3 font-semibold">From the browser</th><th scope="col" className="px-2 py-3 font-semibold">Windows app</th></tr></thead>
            <tbody>
              {COMPARE.map(([what, web, win]) => (
                <tr key={what} className="border-b border-[var(--color-border)]">
                  <th scope="row" className="py-3 pr-3 font-medium text-[var(--color-charcoal)]">{what}</th>
                  <td className="px-2"><Mark yes={web} /></td><td className="px-2"><Mark yes={win} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Reveal>
        <Reveal as="section" delay={80}>
          <h2 className="text-2xl font-extrabold tracking-tight text-[var(--color-deepgray)]">Good to know</h2>
          <div className="mt-4 divide-y divide-[var(--color-border)] border-y border-[var(--color-border)]">
            {QUESTIONS.map(([question, answer]) => (
              <details key={question} className="group">
                <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-4 font-semibold text-[var(--color-deepgray)]">{question}<ArrowRight className="h-4 w-4 shrink-0 transition-transform group-open:rotate-90" aria-hidden="true" /></summary>
                <p className="pb-4 text-[var(--color-muted)]">{answer}</p>
              </details>
            ))}
          </div>
          <p className="mt-5 text-[var(--color-muted)]">No account yet? <Link to={ROUTES.register} className="font-semibold text-[var(--color-primary)] underline underline-offset-4">Make one here</Link>. More on this in <Link to="/docs/apps-and-offline" className="font-semibold text-[var(--color-primary)] underline underline-offset-4">Apps and working offline</Link>.</p>
        </Reveal>
      </div>
    </div>
  );
}
