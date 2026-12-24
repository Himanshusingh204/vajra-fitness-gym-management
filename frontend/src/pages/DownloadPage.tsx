import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Apple, Download, Monitor, Smartphone, type LucideIcon } from 'lucide-react';
import { usePageMeta } from '../hooks/usePageMeta';
import { useInstallPrompt } from '../hooks/useInstallPrompt';
import { ANDROID_DOWNLOAD_URL, DESKTOP_DOWNLOAD_URL } from '../utils/constants';
import { ROUTES } from '../utils/routes';

const FACTS = [
  ['Same login', 'Sign in with the email and password you use on this website. There is no second account.'],
  ['Same plan', "Your gym's subscription decides what opens, exactly as it does here. Renew once and it works everywhere."],
  ['Made for your day', 'The apps open on your own work: check-ins, members and fees for a gym, or your plan, classes and progress as a member.'],
  ['Use the website for the rest', 'Buying a plan, setting up a gym and full management stay here. The apps need an internet connection.'],
];

const Platform = ({ icon: Icon, name, children }: { icon: LucideIcon; name: string; children: ReactNode }) => (
  <section className="card flex flex-col p-6">
    <Icon className="h-7 w-7 text-[var(--color-primary)]" aria-hidden="true" />
    <h2 className="mt-4 text-xl font-bold dark:text-white">{name}</h2>
    <div className="mt-2 flex flex-col gap-4 text-[var(--color-muted)]">{children}</div>
  </section>
);

const Steps = ({ items }: { items: string[] }) => (
  <ol className="list-decimal space-y-2 pl-5">{items.map((item) => <li key={item}>{item}</li>)}</ol>
);

export default function DownloadPage() {
  usePageMeta(
    'Download the app',
    'Get Kavach Fitness on Android, iPhone, Windows or Mac. Same login and plan as the website.',
    '/download',
  );
  const install = useInstallPrompt();

  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
      <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl dark:text-white">Get the Kavach Fitness app</h1>
      <p className="mt-4 max-w-2xl text-lg text-[var(--color-muted)]">
        For members, trainers, staff and gym owners. Use it on your phone or at the front desk.
      </p>

      {install && (
        <button type="button" onClick={install} className="btn-primary mt-8"><Download className="h-4 w-4" aria-hidden="true" /> Install on this device now</button>
      )}

      <div className="mt-10 grid gap-6 md:grid-cols-3">
        <Platform icon={Smartphone} name="Android phone">
          {ANDROID_DOWNLOAD_URL ? (
            <>
              <p>For Android 7 and later. Open the file when it finishes downloading. If your phone asks, allow your browser to install apps.</p>
              <a href={ANDROID_DOWNLOAD_URL} className="btn-primary self-start"><Download className="h-4 w-4" aria-hidden="true" /> Download for Android</a>
            </>
          ) : (
            <Steps items={['Open this website in Chrome.', 'Tap the menu with three dots.', 'Tap Add to Home screen, then Install.']} />
          )}
        </Platform>
        <Platform icon={Apple} name="iPhone and iPad">
          <Steps items={['Open this website in Safari.', 'Tap the Share button.', 'Tap Add to Home Screen, then Add.']} />
        </Platform>
        <Platform icon={Monitor} name="Computer">
          {DESKTOP_DOWNLOAD_URL ? (
            <>
              <p>Check people in with Ctrl+Shift+K, get Windows alerts, keep your own task list and save reports to your PC.</p>
              <a href={DESKTOP_DOWNLOAD_URL} className="btn-primary self-start"><Download className="h-4 w-4" aria-hidden="true" /> Download for Windows</a>
              <p className="text-sm">For Windows 10 and 11, 64-bit. If Windows shows a "protected your PC" notice, choose More info, then Run anyway.</p>
              <p className="text-sm">On a Mac, open this site in Safari and choose File, then Add to Dock.</p>
            </>
          ) : (
            <Steps items={['Open this website in Chrome or Edge.', 'Open the browser menu.', 'Choose Install. On a Mac with Safari, choose File, then Add to Dock.']} />
          )}
        </Platform>
      </div>

      <dl className="mt-12 grid gap-x-10 gap-y-6 sm:grid-cols-2">
        {FACTS.map(([title, text]) => (
          <div key={title} className="border-t border-[var(--color-border)] pt-4">
            <dt className="font-bold dark:text-white">{title}</dt>
            <dd className="mt-1 text-[var(--color-muted)]">{text}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-10 text-[var(--color-muted)]">
        No account yet? <Link to={ROUTES.listYourGym} className="font-semibold text-[var(--color-primary)] underline">List your gym</Link> first, then sign in from the app.
      </p>
    </div>
  );
}
