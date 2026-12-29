// What a gym's plan can open. The server decides (PLAN_FEATURES in backend/src/services/entitlements.service.ts);
// keep the codes the same here and in mobile/src/lib/planFeatures.ts.
export const PLAN_FEATURES: Record<string, string> = {
  classes: 'Group classes',
  'pt-bookings': 'Personal training bookings',
  'workout-slips': 'Workout slips',
  reminders: 'Reminders',
  'advanced-reports': 'Analytics',
  'profit-loss': 'Profit and loss',
  expenses: 'Expenses',
  payroll: 'Payroll',
  inventory: 'Inventory and sales',
  equipment: 'Equipment',
  reviews: 'Reviews',
  referrals: 'Referrals',
};

/** A plan point as shown to visitors: a feature code or a line the admin typed. */
export const featureLabel = (feature: string) => PLAN_FEATURES[feature] ?? feature.replace(/-/g, ' ');

// Owner console pages that are closed without the feature. Bookings and workouts stay open to show old entries.
export const PAGE_FEATURE: Record<string, string> = {
  classes: 'classes',
  reminders: 'reminders',
  analytics: 'advanced-reports',
  business: 'profit-loss',
  expenses: 'expenses',
  payroll: 'payroll',
  inventory: 'inventory',
  equipment: 'equipment',
  reviews: 'reviews',
  referrals: 'referrals',
};
