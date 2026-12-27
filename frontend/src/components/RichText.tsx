import { Link } from 'react-router';
import SupportLink from './SupportLink';

// Text with [[/path|words]] links, **bold** and {support} for the ways to contact us.
export default function RichText({ text }: { text: string }) {
  return text.split(/(\[\[[^\]]+\]\]|\*\*[^*]+\*\*|\{support\})/).map((part, i) => {
    if (part === '{support}') return <SupportLink key={i} />;
    if (part.startsWith('**')) return <strong key={i} className="font-bold text-[var(--color-deepgray)]">{part.slice(2, -2)}</strong>;
    if (part.startsWith('[[')) {
      const [to, words] = part.slice(2, -2).split('|');
      return <Link key={i} to={to} className="font-semibold text-[var(--color-primary)] underline underline-offset-4">{words}</Link>;
    }
    return part;
  });
}
