export const SITE_NAME = 'Kavach Fitness';
export const SITE_URL = import.meta.env.VITE_SITE_URL ?? 'https://kavachfitness.in';
export const SUPPORT_EMAIL = import.meta.env.VITE_SUPPORT_EMAIL ?? 'support@kavachfitness.in';
export const SUPPORT_PHONE = import.meta.env.VITE_SUPPORT_PHONE ?? '+919876543210';
export const SUPPORT_PHONE_DISPLAY = SUPPORT_PHONE.replace(/^\+91(\d{5})(\d{5})$/, '+91 $1 $2');
// Files in the "apps" release on GitHub. Leave one empty and /download explains the browser install instead.
export const DESKTOP_DOWNLOAD_URL = import.meta.env.VITE_DESKTOP_DOWNLOAD_URL ?? 'https://github.com/Himanshusingh204/vajra-fitness-gym-management/releases/download/apps/Kavach-Fitness-Setup.exe';
export const ANDROID_DOWNLOAD_URL = import.meta.env.VITE_ANDROID_DOWNLOAD_URL ?? '';
export const WORKING_HOURS = 'Mon–Sat: 9 AM – 7 PM IST';
