export const SITE_NAME = 'Kavach Fitness';
export const SITE_URL = import.meta.env.VITE_SITE_URL ?? 'https://kavachfitness.in';
export const SUPPORT_EMAIL = import.meta.env.VITE_SUPPORT_EMAIL ?? 'support@kavachfitness.in';
export const SUPPORT_PHONE = import.meta.env.VITE_SUPPORT_PHONE ?? '+919876543210';
export const SUPPORT_PHONE_DISPLAY = SUPPORT_PHONE.replace(/^\+91(\d{5})(\d{5})$/, '+91 $1 $2');
// The Windows installer on GitHub Releases. Empty until the first release is published.
export const DESKTOP_DOWNLOAD_URL = import.meta.env.VITE_DESKTOP_DOWNLOAD_URL ?? '';
export const WORKING_HOURS = 'Mon–Sat: 9 AM – 7 PM IST';
