import { Link } from 'react-router';
import { usePageMeta } from '../hooks/usePageMeta';
import { SUPPORT_EMAIL } from '../utils/constants';
import { ROUTES } from '../utils/routes';

const heading = 'mt-10 mb-3 text-xl font-bold text-[var(--color-primary)]';

export default function DeleteAccountPage() {
  usePageMeta('Delete your account', 'How to delete your Kavach Fitness account and what happens to your data.', '/delete-account');
  return (
    <div className="min-h-screen bg-[var(--color-base)]">
      <div className="mx-auto max-w-3xl px-4 pb-20 pt-8 leading-relaxed text-[var(--color-charcoal)] sm:px-6">
        <h1 className="text-4xl font-extrabold text-[var(--color-deepgray)] dark:text-white">Delete your account</h1>
        <p className="mt-3 text-[var(--color-muted)]">For the Kavach Fitness website and mobile app.</p>

        <h2 className={heading}>From your account</h2>
        <ol className="list-decimal space-y-2 pl-5">
          <li><Link to={ROUTES.login} className="text-[var(--color-primary)] underline underline-offset-2">Sign in</Link> on the website or open the app.</li>
          <li>Go to Profile (members) or Account (trainers and staff).</li>
          <li>Choose Delete account and enter your password. It takes effect at once and cannot be undone.</li>
        </ol>
        <p className="mt-3">Gym owners send a request from the same place. Our team contacts you first, because members and staff depend on the gym.</p>

        <h2 className={heading}>If you cannot sign in</h2>
        <p>Write to <a href={`mailto:${SUPPORT_EMAIL}?subject=Delete%20my%20account`} className="text-[var(--color-primary)] underline underline-offset-2">{SUPPORT_EMAIL}</a> from the email address on your account.</p>

        <h2 className={heading}>What is deleted</h2>
        <p>Your name, email, phone, address, date of birth, emergency contact, documents, progress logs, nutrition plans, notifications and saved devices.</p>

        <h2 className={heading}>What is kept</h2>
        <p>Fee and payment records, without your name or contact details, for as long as tax law requires. Attendance counts stay with the gym in the same form.</p>
      </div>
    </div>
  );
}
