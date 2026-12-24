import React from 'react';
import { Link } from 'react-router';
import { usePageMeta } from '../hooks/usePageMeta';

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="mb-10">
    <h2 className="text-xl font-bold text-[var(--color-primary)] mb-3">{title}</h2>
    <div className="text-gray-700 dark:text-gray-300 leading-relaxed space-y-3">{children}</div>
  </section>
);

const PrivacyPage = () => {
  usePageMeta(
    'Privacy Policy',
    'How Kavach Fitness collects, uses, and protects your personal data. Read our privacy policy to understand your rights.',
    '/privacy',
  );
  return (
  <div className="min-h-screen bg-[var(--color-base)] dark:bg-[var(--color-base)]">
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-8 pb-20 md:pt-12">
      <h1 className="text-4xl font-extrabold text-[var(--color-deepgray)] dark:text-white mb-3">Privacy Policy</h1>
      <p className="text-gray-500 dark:text-gray-400 mb-12 text-sm">
        Last updated: 23 December 2026 · Effective for all Kavach Fitness platform users
      </p>

      <Section title="1. Information We Collect">
        <p>When you register or use the Kavach Fitness platform, we collect your name, email address, mobile number, and gym affiliation. You can also add your date of birth and gender; these are optional and only you can see them in the app. Gym owners give us business details and documents, which only our review team sees. If you allow notifications in the mobile app, we also store a device token to deliver them. Payment transactions are processed via Razorpay and we do not store card or bank details on our servers.</p>
      </Section>

      <Section title="2. How We Use Your Information">
        <p>We use your data exclusively to operate the platform: managing membership records, generating attendance logs, issuing fee receipts, and communicating service updates. We do not sell your data to third parties.</p>
      </Section>

      <Section title="3. Data Security">
        <p>All data is encrypted in transit via TLS and access to production databases is restricted to authorised personnel only. Our database and infrastructure providers operate data centers in the Asia-Pacific region. We handle personal data in line with the <strong>Digital Personal Data Protection (DPDP) Act, 2023</strong>.</p>
      </Section>

      <Section title="4. Data Retention">
        <p>If you review a gym, your first name and the first letter of your surname appear publicly with it. You can edit or delete the review at any time.</p>
        <p>Member records are retained for a minimum of 3 years in accordance with Indian GST regulations. You can delete your account from your profile, as described on the <Link to="/delete-account" className="text-[var(--color-primary)] underline underline-offset-2">account deletion page</Link>, or by contacting <a href="mailto:support@kavachfitness.in" className="text-[var(--color-primary)] underline underline-offset-2">support@kavachfitness.in</a>. Financial transaction records will be retained as legally required.</p>
      </Section>

      <Section title="5. Cookies">
        <p>We use session cookies for authentication only. No advertising or tracking cookies are used on this platform.</p>
      </Section>

      <Section title="6. Third-Party Services">
        <p>We integrate with Razorpay (payments), Neon (database hosting), Upstash (caching), Vercel and Render (application hosting), Expo, Google and Apple (delivery of phone notifications), and Vercel Analytics and Speed Insights (cookieless, privacy-friendly page-view and performance analytics — no personal data or cross-site tracking). Each operates under its own privacy policy.</p>
      </Section>

      <Section title="7. Contact">
        <p>For any privacy-related queries, write to us at <a href="mailto:privacy@kavachfitness.in" className="text-[var(--color-primary)] underline underline-offset-2">privacy@kavachfitness.in</a> or visit our <Link to="/contact" className="text-[var(--color-primary)] underline underline-offset-2">Contact page</Link>.</p>
      </Section>
    </div>
  </div>
  );
};

export default PrivacyPage;
