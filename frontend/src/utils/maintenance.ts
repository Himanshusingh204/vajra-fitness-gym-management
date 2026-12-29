// Pages the admin can put into maintenance. A path ending in /* covers everything below it.
// The admin console and every sign-in page are left out on purpose: nobody can lock themselves out.
type Page = [path: string, label: string];

export const MAINTENANCE_PAGES: { group: string; pages: Page[] }[] = [
  { group: 'Everything', pages: [['/*', 'Whole website (sign-in pages stay open)'], ['app', 'Phone and desktop apps']] },
  {
    group: 'Public pages',
    pages: [
      ['/', 'Home'], ['/about', 'About'], ['/gyms', 'Find a gym'], ['/gyms/*', 'Every gym’s own page'], ['/membership', 'Memberships'],
      ['/subscription', 'Plans for gyms'], ['/list-your-gym', 'List your gym'], ['/contact', 'Contact'], ['/help', 'Help Center'], ['/faq', 'FAQ'],
      ['/docs', 'Documentation'], ['/docs/*', 'Documentation articles'], ['/guide', 'User guide'], ['/download', 'Install the app'],
      ['/terms', 'Terms'], ['/privacy', 'Privacy'], ['/refund', 'Refunds'], ['/cookies', 'Cookies'], ['/delete-account', 'Delete account'],
    ],
  },
  { group: 'Sign up', pages: [['/register', 'Choose an account'], ['/register/member', 'Member sign up'], ['/trainer/register', 'Trainer sign up'], ['/partner/register', 'Gym owner sign up'], ['/partner/apply/*', 'Gym application']] },
  {
    group: 'Member dashboard',
    pages: [
      ['/dashboard', 'Home'], ['/dashboard/gyms', 'Find gyms'], ['/dashboard/membership', 'Membership'], ['/dashboard/payments', 'Payments'],
      ['/dashboard/attendance', 'Attendance'], ['/dashboard/classes', 'Classes'], ['/bookings', 'Personal training'], ['/dashboard/workouts', 'Workouts'],
      ['/dashboard/tracker', 'Daily tracker'], ['/dashboard/analytics', 'My analytics'], ['/dashboard/progress', 'Progress'], ['/dashboard/nutrition', 'Nutrition'],
      ['/notifications', 'Alerts'], ['/profile', 'Profile'],
    ],
  },
  {
    group: 'Gym owner dashboard',
    pages: [
      ['/owner', 'Overview'], ['/owner/members', 'Members'], ['/owner/attendance', 'Attendance'], ['/owner/fees', 'Fees'], ['/owner/classes', 'Classes & schedule'],
      ['/owner/bookings', 'Bookings'], ['/owner/enquiries', 'Enquiries'], ['/owner/reminders', 'Reminders'], ['/owner/profile', 'Gym profile'], ['/owner/plans', 'Plans & pricing'],
      ['/owner/trainers', 'Trainers'], ['/owner/staff', 'Staff'], ['/owner/business', 'Profit & loss'], ['/owner/analytics', 'Analytics'], ['/owner/reports', 'Reports'],
      ['/owner/memberships', 'Memberships'], ['/owner/earnings', 'Earnings'], ['/owner/expenses', 'Expenses'], ['/owner/payroll', 'Payroll'], ['/owner/workouts', 'Workouts'],
      ['/owner/equipment', 'Equipment'], ['/owner/inventory', 'Inventory & POS'], ['/owner/notices', 'Notices'], ['/owner/reviews', 'Reviews'], ['/owner/referrals', 'Referrals'],
      ['/owner/notifications', 'Notifications'], ['/owner/settings', 'Gym settings'], ['/owner/subscription', 'Kavach subscription'], ['/owner/account', 'Account'], ['/owner/support', 'Support'],
    ],
  },
  {
    group: 'Trainer dashboard',
    pages: [
      ['/trainer', 'Overview'], ['/trainer/schedule', 'Schedule'], ['/trainer/bookings', 'Session bookings'], ['/trainer/clients', 'Clients'], ['/trainer/workouts', 'Workout slips'],
      ['/trainer/diets', 'Diet plans'], ['/trainer/progress', 'Member progress'], ['/trainer/earnings', 'Earnings'], ['/trainer/account', 'Account'],
    ],
  },
  { group: 'Staff dashboard', pages: [['/staff', 'Check-in'], ['/staff/attendance', 'Today’s attendance'], ['/staff/members', 'Member lookup'], ['/staff/account', 'Account']] },
];

const PATHS = MAINTENANCE_PAGES.flatMap((g) => g.pages.map(([path]) => path));

const ALWAYS_OPEN = /^\/(admin(-login)?|login|forgot-password|reset-password|verify-email|accept-invite|activate|partner\/login|trainer\/login)(\/|$)/;

export const MAINTENANCE_SECTION = 'MAINTENANCE';

/** The site content key that holds the switch for a page: /owner/fees becomes maintenance__owner_fees. */
export const maintenanceKey = (path: string) => `maintenance_${path.replace(/[^a-z0-9]/g, '_')}`;

const covers = (pattern: string, path: string) =>
  pattern.endsWith('/*') ? path.startsWith(pattern.slice(0, -1)) || (pattern === '/gyms/*' && path.startsWith('/g/')) : pattern === path;

/** The admin's message when this page is in maintenance ('' for none), or null when it is open. */
export const maintenanceFor = (pathname: string, entries: { key: string; value: string }[]): string | null => {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (ALWAYS_OPEN.test(path)) return null;
  for (const pattern of PATHS) {
    if (!covers(pattern, path)) continue;
    const entry = entries.find((e) => e.key === maintenanceKey(pattern));
    if (entry) return entry.value.trim();
  }
  return null;
};
