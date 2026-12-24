import { Link } from 'react-router';
import { Download, Monitor, Smartphone } from 'lucide-react';
import { usePageMeta } from '../hooks/usePageMeta';
import { useInstallPrompt } from '../hooks/useInstallPrompt';
import { DESKTOP_DOWNLOAD_URL } from '../utils/constants';
import { ROUTES } from '../utils/routes';

const FACTS = [
  ['Same login', 'Sign in with the email and password you use on this website. There is no second account.'],
  ['Same plan', "Your gym's subscription decides what opens, exactly as it does here. Renew once and it works everywhere."],
  ['Always current', 'The app shows live data and gets new features with the website. It needs an internet connection.'],
  ['Prints properly', 'Receipts, payslips, invoices and reports go to your printer as A4 pages, or save as PDF and CSV.'],
];

export default function DownloadPage() {
  usePageMeta(
    'Download the app',
    'Get Kavach Fitness for Windows, or install it from your browser on a Mac, Android phone or iPhone. Same login and plan as the website.',
    '/download',
  );
  const install = useInstallPrompt();

  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
      <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl dark:text-white">Kavach Fitness on your computer</h1>
      <p className="mt-4 max-w-2xl text-lg text-[var(--color-muted)]">
        Run the front desk from its own window, without browser tabs in the way.
      </p>

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        <section className="card flex flex-col p-6">
          <Monitor className="h-7 w-7 text-[var(--color-primary)]" aria-hidden="true" />
          <h2 className="mt-4 text-xl font-bold dark:text-white">Windows</h2>
          {DESKTOP_DOWNLOAD_URL ? (
            <>
              <p className="mt-2 text-[var(--color-muted)]">For Windows 10 and 11, 64-bit. If Windows shows a "protected your PC" notice, choose More info, then Run anyway.</p>
              <a href={DESKTOP_DOWNLOAD_URL} className="btn-primary mt-6 self-start"><Download className="h-4 w-4" aria-hidden="true" /> Download for Windows</a>
            </>
          ) : (
            <p className="mt-2 text-[var(--color-muted)]">Install it from Chrome or Edge using the steps on this page. It opens in its own window, with an icon on your desktop and taskbar.</p>
          )}
        </section>

        <section className="card flex flex-col p-6">
          <Smartphone className="h-7 w-7 text-[var(--color-primary)]" aria-hidden="true" />
          <h2 className="mt-4 text-xl font-bold dark:text-white">Any computer or phone</h2>
          {install ? (
            <>
              <p className="mt-2 text-[var(--color-muted)]">Your browser can install Kavach Fitness now. It takes a few seconds and almost no space.</p>
              <button type="button" onClick={install} className="btn-primary mt-6 self-start"><Download className="h-4 w-4" aria-hidden="true" /> Install from this browser</button>
            </>
          ) : (
            <ul className="mt-3 space-y-2 text-[var(--color-muted)]">
              <li><strong className="text-[var(--color-deepgray)] dark:text-white">Chrome or Edge:</strong> open the menu and choose Install.</li>
              <li><strong className="text-[var(--color-deepgray)] dark:text-white">Mac, Safari:</strong> File, then Add to Dock.</li>
              <li><strong className="text-[var(--color-deepgray)] dark:text-white">Android:</strong> open the menu and choose Add to Home screen.</li>
              <li><strong className="text-[var(--color-deepgray)] dark:text-white">iPhone or iPad:</strong> tap Share, then Add to Home Screen.</li>
            </ul>
          )}
        </section>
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
