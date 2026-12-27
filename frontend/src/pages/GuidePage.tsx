import { useEffect } from 'react';
import { Link } from 'react-router';
import { ArrowRight, Dumbbell, HelpCircle, Lightbulb, LogIn, ShieldCheck, Smartphone, Store, User, UserCheck, type LucideIcon } from 'lucide-react';
import { Reveal } from '../components/Reveal';
import { usePageMeta } from '../hooks/usePageMeta';
import { ROUTES } from '../utils/routes';

type Topic = { title: string; steps: string[]; tip?: string; image?: string; alt?: string; wide?: boolean; link?: [string, string] };
type Section = { id: string; title: string; intro: string; icon: LucideIcon; topics: Topic[] };

// Menu names here must match the dashboards (frontend/src/layouts).
const SECTIONS: Section[] = [
  {
    id: 'start', title: 'Getting started', icon: LogIn, intro: 'Find a gym, make your account and sign in.',
    topics: [
      { title: 'Find a gym', image: 'find-gym', alt: 'The gym list with search and filters on a phone', link: ['Browse gyms', '/gyms'],
        steps: ['Open Gyms from the menu.', 'Search by gym name, area or facility, or tap Filters to choose a city and price.', 'Open a gym to see its photos, plans, trainers and timings.', 'Tap the heart to save a gym for later. You need to be signed in for this.'] },
      { title: 'Join a gym', image: 'gym-plans', alt: 'Membership plans on a gym page', link: ['Make a member account', ROUTES.memberRegister],
        steps: ['On the gym page, open Plans and compare the prices.', 'Tap Join and fill in your details.', 'Your gym checks your request and approves it.', 'Once approved, your plan shows up on your dashboard.'],
        tip: 'Waiting for a while? Call the gym from its page. Only the gym can approve you.' },
      { title: 'Fill in a form without mistakes', image: 'sign-up', alt: 'Sign-up form showing green ticks under the password',
        steps: ['A green tick appears next to a field when what you typed is fine.', 'For a password, each rule gets its own tick: 8 characters, a letter and a number.', 'Tap the eye to see the password you typed.', 'If something is wrong, a short message below the field says what to change.'] },
      { title: 'Forgot your password?', link: ['Reset password', ROUTES.forgotPassword],
        steps: ['Tap Forgot password on the sign-in page.', 'Enter the email you signed up with.', 'Open the link in the email and choose a new password.'],
        tip: 'No email? Look in your spam folder, then ask your gym. They can send you a new login link.' },
    ],
  },
  {
    id: 'members', title: 'For members', icon: User, intro: 'Your plan, payments, classes and progress in one place.',
    topics: [
      { title: 'Your home page', image: 'member-home', alt: 'Member dashboard on a phone',
        steps: ['Home shows your plan and what is coming up.', 'On a phone, tap More at the bottom to see every page.', 'Payments lists your fees and receipts.', 'Attendance shows the days you came in.'] },
      { title: 'Track your day', image: 'tracker', alt: 'Daily tracker with steps, water and sleep',
        steps: ['Open Daily tracker.', 'Tap a quick button such as + 250 ml, or type a total and tap Save.', 'Fill the bar to reach the goal for the day.', 'Scroll down to compare your last 7 days.'],
        tip: 'You type the numbers in yourself. Kavach does not count your steps in the background.' },
      { title: 'Classes and personal training',
        steps: ['Open Classes and book a place. If it is full, you join the waiting list.', 'Open Personal training to pick a trainer, a day and a free time.', 'You can move or cancel a session from the same page.'] },
      { title: 'Workouts, food and progress',
        steps: ['Workouts has the plan your trainer made for you.', 'Nutrition has your diet plan.', 'Add your weight in Progress to see the change over time.'] },
    ],
  },
  {
    id: 'owners', title: 'For gym owners', icon: Store, intro: 'List your gym, then run it from one dashboard.',
    topics: [
      { title: 'List your gym', link: ['List your gym', ROUTES.listYourGym],
        steps: ['Open List your gym and make an owner account.', 'Fill in the steps: your gym, photos, plans and documents. Your answers are saved as you go.', 'Send it for review. You can follow the status on the same page.', 'When it is approved, your gym page goes live.'] },
      { title: 'Your dashboard', image: 'owner-home', alt: 'Owner overview with the day at a glance', wide: true,
        steps: ['Overview shows today at a glance.', 'Use the menu on the left to move around.', 'Press Ctrl+K to search for any page.'] },
      { title: 'Members', image: 'members', alt: 'Members list with several people selected', wide: true,
        steps: ['Open Members to add people, or import them from a CSV file.', 'Search by name, email or phone.', 'Tick several members, or Select all shown, to approve, activate, deactivate or message them together.', 'Click a name to see their plan, payments and visits.'],
        tip: 'Deactivating is safe. You can activate a member again later.' },
      { title: 'Fees', image: 'fees', alt: 'Fees list with paid and pending payments', wide: true,
        steps: ['Open Fees and add a fee for a member.', 'When they pay, mark it as paid.', 'Filter by pending or overdue to see who still owes money.', 'Download the list as CSV or PDF when you need it.'] },
      { title: 'Reminders', image: 'reminders', alt: 'Reminder form with ready-made messages', wide: true,
        steps: ['Open Reminders and pick a ready-made message, or write your own.', 'Choose who gets it: everyone, people with fees due, plans ending soon, or people you pick.', 'Send it now or set a time.'] },
    ],
  },
  {
    id: 'trainers', title: 'For trainers', icon: Dumbbell, intro: 'Your clients, sessions and plans.',
    topics: [
      { title: 'Your day', image: 'trainer-home', alt: 'Trainer overview with sessions', wide: true,
        steps: ['Make an account from Trainer sign up, or use the invite link from your gym.', 'Overview shows your sessions and clients.', 'Set your weekly hours in Schedule, so members only see times you are free.', 'Confirm or finish sessions in Session bookings.'] },
      { title: 'Plans for your clients',
        steps: ['Open Workout slips, choose a client and add the exercises.', 'Open Diet plans to write a food plan.', 'Follow their weight and measurements in Member progress.'] },
    ],
  },
  {
    id: 'staff', title: 'For front desk staff', icon: UserCheck, intro: 'Check people in and find a member fast.',
    topics: [
      { title: 'Check someone in',
        steps: ['Your gym owner adds you as staff and sends you a login link.', 'Open Check-in and search for the member.', 'Check them in. Do the same when they leave.', 'Use Member lookup to see if a plan is active.'] },
    ],
  },
  {
    id: 'app', title: 'Install the app', icon: Smartphone, intro: 'Phone or computer, with the same login.',
    topics: [
      { title: 'Choose your device', link: ['See the steps for your device', '/download'],
        steps: ['Android and iPhone: add Kavach to your home screen from the browser.', 'Windows: download the desktop app.', 'Mac and Linux: install it from the browser.'] },
    ],
  },
  {
    id: 'safety', title: 'Stay safe', icon: ShieldCheck, intro: 'A few habits that protect your account.',
    topics: [
      { title: 'Protect your account',
        steps: ['Never share your password. Nobody from Kavach will ask for it.', 'Use a password you do not use anywhere else.', 'Sign out when you use a shared computer.'] },
    ],
  },
];

export default function GuidePage() {
  usePageMeta(undefined, undefined, '/guide');
  // Opened from another page, the browser looks for the chapter before this page has loaded.
  useEffect(() => { document.getElementById(window.location.hash.slice(1))?.scrollIntoView(); }, []);
  return (
    <div className="bg-[var(--color-base)]">
      <header className="under-nav px-4 pb-10 pt-32 text-center sm:px-6 md:pt-40">
        <Reveal><span className="eyebrow">User guide</span></Reveal>
        <Reveal delay={80}><h1 className="display mt-4 text-4xl leading-[1.02] sm:text-6xl">How everything <span className="text-[var(--color-primary)]">works.</span></h1></Reveal>
        <Reveal delay={150}><p className="mx-auto mt-4 max-w-xl text-lg text-[var(--color-muted)]">Short steps with pictures. Jump to the part you need. The names and numbers in the pictures are made up.</p></Reveal>
      </header>

      <div className="mx-auto grid max-w-7xl gap-8 px-4 pb-20 sm:px-6 lg:grid-cols-[15rem_minmax(0,1fr)] lg:px-8">
        <nav aria-label="Guide contents" className="self-start lg:sticky lg:top-28">
          <ul className="flex flex-wrap gap-2 lg:flex-col">
            {SECTIONS.map(({ id, title, icon: Icon }) => (
              <li key={id}>
                <a href={`#${id}`} className="flex min-h-11 items-center gap-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm font-semibold text-[var(--color-charcoal)] transition-colors hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]">
                  <Icon className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" /> {title}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0 space-y-16">
          {SECTIONS.map(({ id, title, intro, icon: Icon, topics }) => (
            <section key={id} id={id} aria-labelledby={`${id}-title`} className="scroll-mt-28">
              <Reveal>
                <h2 id={`${id}-title`} className="flex items-center gap-3 text-3xl font-extrabold tracking-tight text-[var(--color-deepgray)]"><Icon className="h-7 w-7 shrink-0 text-[var(--color-primary)]" aria-hidden="true" /> {title}</h2>
                <p className="mt-2 text-lg text-[var(--color-muted)]">{intro}</p>
              </Reveal>
              <div className="mt-6 space-y-6">
                {topics.map((t) => (
                  <Reveal key={t.title} as="article" className={`card grid gap-6 p-6 ${t.image ? (t.wide ? '' : 'items-center md:grid-cols-[minmax(0,1fr)_13rem]') : ''}`}>
                    <div className="min-w-0">
                      <h3 className="text-xl font-bold text-[var(--color-deepgray)]">{t.title}</h3>
                      <ol className="mt-4 space-y-3">
                        {t.steps.map((step, n) => (
                          <li key={step} className="flex gap-3 text-[var(--color-charcoal)]">
                            <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary)]/10 text-sm font-bold text-[var(--color-primary)]">{n + 1}</span>
                            <span className="pt-0.5">{step}</span>
                          </li>
                        ))}
                      </ol>
                      {t.tip && <p className="mt-4 flex gap-2 rounded-xl bg-[var(--color-primary)]/5 p-4 text-sm text-[var(--color-charcoal)]"><Lightbulb className="h-5 w-5 shrink-0 text-[var(--color-primary)]" aria-hidden="true" /> {t.tip}</p>}
                      {t.link && <Link to={t.link[1]} className="btn-outline mt-5 min-h-11">{t.link[0]} <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>}
                    </div>
                    {t.image && <img src={`/guide/${t.image}.webp`} alt={t.alt} loading="lazy" width={t.wide ? 1200 : 540} height={t.wide ? 750 : 1080} className={`h-auto rounded-xl border border-[var(--color-border)] ${t.wide ? 'w-full' : 'mx-auto w-52'}`} />}
                  </Reveal>
                ))}
              </div>
            </section>
          ))}
          <Reveal className="card flex flex-wrap items-center gap-4 p-6">
            <HelpCircle className="h-7 w-7 text-[var(--color-primary)]" aria-hidden="true" />
            <p className="min-w-0 flex-1 font-semibold text-[var(--color-deepgray)]">Still stuck? Read the documentation or write to us.</p>
            <Link to="/docs" className="btn-primary min-h-11">Documentation</Link>
            <Link to="/help" className="btn-outline min-h-11">Help Center</Link>
          </Reveal>
        </div>
      </div>
    </div>
  );
}
