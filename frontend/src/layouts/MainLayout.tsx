import { Outlet, Link } from 'react-router';
import { ROUTES } from '../utils/routes';
import { useSiteContent, useSupport } from '../hooks/useSiteContent';
import Navbar from '../components/Navbar';
import CookieConsent from '../components/CookieConsent';
import PageTransition from '../components/PageTransition';
import MaintenanceGate from '../components/MaintenanceGate';
import { MapPin, Phone, Mail, ArrowUpRight } from 'lucide-react';

const FOOTER_LINKS = {
  Explore: [
    ['Find a Gym', '/gyms'],
    ['Membership', '/membership'],
    ['List Your Gym', ROUTES.listYourGym],
    ['Plans for Gyms', '/subscription'],
    ['About Us', '/about'],
  ],
  'Help & Docs': [
    ['Documentation', '/docs'],
    ['User Guide', '/guide'],
    ['Help Center', '/help'],
    ['Install the App', '/download'],
    ['Security', '/docs/security'],
  ],
  Legal: [
    ['Terms & Conditions', '/terms'],
    ['Privacy Policy', '/privacy'],
    ['Cookie Policy', '/cookies'],
    ['Refund Policy', '/refund'],
    ['Delete Account', '/delete-account'],
  ],
};

const MainLayout = () => {
  const year = new Date().getFullYear();
  const support = useSupport();
  const announcement = useSiteContent()('announcement');

  return (
    <div className="min-h-screen flex flex-col bg-[var(--color-base)] dark:bg-[var(--color-base)]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[200] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[var(--color-primary)] focus:text-white">Skip to content</a>
      <Navbar />
      <main id="main" className="flex-grow pt-[var(--nav-height)]">
        {announcement && <p role="status" className="site-notice bg-[var(--color-section-dark)] px-4 py-2.5 text-center text-sm font-semibold text-white">{announcement}</p>}
        <PageTransition>
          <MaintenanceGate><Outlet /></MaintenanceGate>
        </PageTransition>
      </main>

      <footer className="bg-[var(--color-section-dark)] text-white relative overflow-hidden">        <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-[var(--color-primary)] to-transparent" />
        <div className="absolute -top-32 right-0 w-[500px] h-[500px] bg-[var(--color-primary)] rounded-full blur-3xl opacity-10 pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 grid grid-cols-2 gap-10 lg:grid-cols-[1.4fr_1fr_1fr_1fr_1.2fr]">

          <div className="col-span-2 lg:col-span-1">
            <Link to="/" className="flex items-center gap-3 mb-4 w-fit">
              <img src="/logo.svg" alt="Kavach Fitness" width="36" height="36" className="h-8 w-auto drop-shadow-[0_2px_6px_rgba(225,29,72,0.25)]" />
              <span className="text-xl font-extrabold tracking-tight">
                Kavach<span className="text-red-400">Fitness</span>
              </span>
            </Link>
            <p className="text-gray-400 text-sm leading-relaxed">
              Find a gym, follow your membership, or run your own gym. Made for India.
            </p>
          </div>

          {Object.entries(FOOTER_LINKS).map(([heading, links]) => (
            <div key={heading}>
              <h4 className="font-bold text-white mb-5 text-sm uppercase tracking-wider">{heading}</h4>
              <ul className="space-y-3 text-sm text-gray-400">
                {links.map(([label, to]) => (
                  <li key={to}>
                    <Link to={to} className="group inline-flex items-center gap-1 hover:text-white transition-colors">
                      {label}
                      <ArrowUpRight className="w-3.5 h-3.5 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div>
            <h4 className="font-bold text-white mb-5 text-sm uppercase tracking-wider">Contact</h4>
            <ul className="space-y-3 text-sm text-gray-400">
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 mt-0.5 shrink-0 text-[var(--color-primary)]" />
                India
              </li>
              {support.phone && <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 shrink-0 text-[var(--color-primary)]" />
                <a href={support.phoneHref} className="hover:text-white transition-colors">{support.phone}</a>
              </li>}
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 shrink-0 text-[var(--color-primary)]" />
                {support.email ? <a href={`mailto:${support.email}`} className="hover:text-white transition-colors break-all">{support.email}</a> : <Link to="/contact" className="hover:text-white transition-colors">Send us a message</Link>}
              </li>
            </ul>

            <Link to={ROUTES.partnerRegister} className="btn-accent mt-6 w-full">Partner With Us</Link>
          </div>
        </div>

        <div className="border-t border-white/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row justify-between items-center gap-3 text-xs text-gray-400">
            <span>© {year} Kavach Fitness. All rights reserved.</span>
            <div className="flex gap-5">
              <Link to="/about" className="hover:text-white transition-colors">About</Link>
              <Link to="/help" className="hover:text-white transition-colors">Help</Link>
              <Link to={ROUTES.login} className="hover:text-white transition-colors">Login</Link>
            </div>
          </div>
        </div>
      </footer>

      <CookieConsent />
    </div>
  );
};

export default MainLayout;
