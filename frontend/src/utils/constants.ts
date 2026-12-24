export const SITE_NAME = 'Kavach Fitness';
export const SITE_URL = import.meta.env.VITE_SITE_URL ?? 'https://vajra-fitness-gym-management.vercel.app';
// Empty means not set up yet. The admin can also fill these in under Site content; use useSupport() to read them.
export const SUPPORT_EMAIL: string = import.meta.env.VITE_SUPPORT_EMAIL ?? '';
export const SUPPORT_PHONE: string = import.meta.env.VITE_SUPPORT_PHONE ?? '';
export const SUPPORT_WHATSAPP: string = import.meta.env.VITE_SUPPORT_WHATSAPP ?? '';
// Files in the "apps" release on GitHub. Leave one empty and /download explains the browser install instead.
export const DESKTOP_DOWNLOAD_URL = import.meta.env.VITE_DESKTOP_DOWNLOAD_URL ?? 'https://github.com/Himanshusingh204/vajra-fitness-gym-management/releases/download/apps/Kavach-Fitness-Setup.exe';
export const ANDROID_DOWNLOAD_URL = import.meta.env.VITE_ANDROID_DOWNLOAD_URL ?? '';
export const WORKING_HOURS = 'Mon–Sat: 9 AM – 7 PM IST';
