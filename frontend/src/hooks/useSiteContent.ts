import { useQuery } from '@tanstack/react-query';
import api from '../services/api';
import { SUPPORT_EMAIL, SUPPORT_PHONE, SUPPORT_WHATSAPP, WORKING_HOURS } from '../utils/constants';

// What the admin can change under Site content. Pages fall back to their own text when a key is empty or hidden.
export const SITE_CONTENT_KEYS = {
  announcement: 'Announcement bar',
  hero_title: 'Home page headline',
  hero_subtitle: 'Home page intro',
  support_email: 'Support email',
  support_phone: 'Support phone',
  support_whatsapp: 'Support WhatsApp number',
  support_hours: 'Working hours',
} as const;
export type SiteContentKey = keyof typeof SITE_CONTENT_KEYS;

const NONE: { key: string; value: string }[] = [];

/** Everything the admin has switched on under site content, including the maintenance switches. */
export function useSiteEntries() {
  const { data } = useQuery({
    queryKey: ['site-content'],
    queryFn: async () => (await api.get<{ key: string; value: string }[]>('/public/site-content')).data,
    // Maintenance switches come this way too, so an open page looks again every minute while it is visible.
    staleTime: 60_000,
    refetchInterval: 60_000,
    retry: false,
  });
  return data ?? NONE;
}

export function useSiteContent() {
  const entries = useSiteEntries();
  return (key: SiteContentKey) => entries.find((c) => c.key === key)?.value.trim() ?? '';
}

/** Ways to reach the platform. Empty ones are not set up, so pages leave them out. */
export function useSupport() {
  const content = useSiteContent();
  const phone = content('support_phone') || SUPPORT_PHONE;
  return {
    email: content('support_email') || SUPPORT_EMAIL,
    phone,
    phoneHref: `tel:${phone.replace(/[^\d+]/g, '')}`,
    whatsapp: (content('support_whatsapp') || SUPPORT_WHATSAPP).replace(/\D/g, ''),
    hours: content('support_hours') || WORKING_HOURS,
  };
}
