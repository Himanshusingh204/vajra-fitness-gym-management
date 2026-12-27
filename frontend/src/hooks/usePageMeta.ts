import { useEffect } from 'react';
import { SITE_NAME, SITE_URL } from '../utils/constants';
import { PAGE_META } from '../utils/pageMeta';

const setMeta = (attr: 'name' | 'property', key: string, content: string) => {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
};

const setCanonical = (href: string) => {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
};

// Per-page SEO. Static public pages pass only their path and get their text from PAGE_META;
// other pages pass a title (with or without the site name) and a description.
export function usePageMeta(title?: string, description?: string, path = '') {
  useEffect(() => {
    const page = PAGE_META[path] ?? PAGE_META['/'];
    const fullTitle = title ? (title.includes(SITE_NAME) ? title : `${title} | ${SITE_NAME}`) : page.title;
    const desc = description || page.description;
    const canonical = `${SITE_URL}${path}`;

    document.title = fullTitle;
    setMeta('name', 'description', desc);
    setCanonical(canonical);

    setMeta('property', 'og:title', fullTitle);
    setMeta('property', 'og:description', desc);
    setMeta('property', 'og:url', canonical);

    setMeta('name', 'twitter:title', fullTitle);
    setMeta('name', 'twitter:description', desc);
  }, [title, description, path]);
}
