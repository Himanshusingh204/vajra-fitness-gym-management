import { Link } from 'react-router';
import { ROUTES } from '../utils/routes';
import { GymDirectory } from '../components/GymDirectory';
import { Reveal } from '../components/Reveal';
import { usePageMeta } from '../hooks/usePageMeta';

const GymsPage = () => {
  usePageMeta(undefined, undefined, '/gyms');
  return (
    <div className="overflow-x-clip bg-[var(--color-base)]">
      <section className="under-nav relative overflow-hidden pb-8 pt-32 md:pb-10 md:pt-40">
        <div className="absolute inset-0" aria-hidden="true">
          <img src="/gym/hero.webp" alt="" fetchPriority="high" className="h-full w-full object-cover opacity-30" />
          <div className="absolute inset-0 bg-gradient-to-b from-[var(--color-base)]/75 via-[var(--color-base)]/55 to-[var(--color-base)] dark:from-[#0d0d0d]/85 dark:via-[#0d0d0d]/70 dark:to-[#0d0d0d]" />
        </div>
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-4xl text-center">
            <Reveal>
              <span className="eyebrow">The Kavach gym network</span>
            </Reveal>
            <Reveal delay={80}>
              <h1 className="display mt-4 text-4xl leading-[1.02] sm:text-6xl">
                Find your gym. <span className="text-[var(--color-primary)]">Find your strength.</span>
              </h1>
            </Reveal>
            <Reveal delay={150}>
              <p className="mx-auto mt-4 max-w-xl text-lg leading-relaxed text-[var(--color-muted)]">
                Explore gyms in your city, compare facilities and plans, and find a space that fits your routine.
              </p>
            </Reveal>
          </div>
        </div>
      </section>

      <section id="gym-directory" className="scroll-mt-24 pb-16 pt-4 md:pb-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="sr-only">Partner gyms</h2>
          <GymDirectory />
          <p className="mt-12 text-center text-[var(--color-muted)]">
            New here? <Link to="/guide#start" className="font-semibold text-[var(--color-primary)] underline-offset-4 hover:underline">See how to join a gym</Link>.{' '}
            Own a gym? <Link to={ROUTES.listYourGym} className="font-semibold text-[var(--color-primary)] underline-offset-4 hover:underline">List it on Kavach Fitness</Link>
          </p>
        </div>
      </section>
    </div>
  );
};

export default GymsPage;
