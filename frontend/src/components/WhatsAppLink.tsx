import { MessageCircle } from 'lucide-react';
import { whatsappLink } from '../pages/gym-site/gymData';

/** Opens WhatsApp with the message already typed; the person presses send. */
export default function WhatsAppLink({ phone, name, text }: { phone?: string | null; name: string; text: string }) {
  if (!phone) return null;
  return (
    <a
      href={`${whatsappLink(phone)}?text=${encodeURIComponent(text)}`}
      target="_blank"
      rel="noreferrer"
      aria-label={`Message ${name} on WhatsApp`}
      className="inline-flex items-center gap-1 text-xs font-semibold text-green-700 hover:underline dark:text-green-400"
    >
      <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" /> WhatsApp
    </a>
  );
}
