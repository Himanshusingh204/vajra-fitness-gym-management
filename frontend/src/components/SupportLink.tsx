import { Link } from 'react-router';
import { useSupport } from '../hooks/useSiteContent';

/** The support email, or the contact form until an email is set. */
export default function SupportLink({ subject, className = 'text-[var(--color-primary)] underline underline-offset-2' }: { subject?: string; className?: string }) {
  const { email } = useSupport();
  if (!email) return <Link to="/contact" className={className}>our contact form</Link>;
  return <a href={`mailto:${email}${subject ? `?subject=${encodeURIComponent(subject)}` : ''}`} className={className}>{email}</a>;
}
