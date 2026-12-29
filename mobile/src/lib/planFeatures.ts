// Owner screens under /manage that a gym's plan can leave out, and the feature each one needs.
// Keep the codes the same as PLAN_FEATURES in backend/src/services/entitlements.service.ts.
export const SCREEN_FEATURE: Record<string, string> = {
  reminders: 'reminders',
  business: 'profit-loss',
  expenses: 'expenses',
  shop: 'inventory',
  purchases: 'inventory',
};

export const REPORT_FEATURE: Record<string, string> = {
  expenses: 'expenses',
  payroll: 'payroll',
  sales: 'inventory',
  stock: 'inventory',
  equipment: 'equipment',
};

export type Plan = { hasSubscription: boolean; features: string[] };

// Without any plan the app is view only and nothing is locked, same as the server.
export const isLocked = (plan: Plan | undefined, feature: string | undefined) => !!feature && !!plan?.hasSubscription && !plan.features.includes(feature);
