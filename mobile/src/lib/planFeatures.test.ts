import { describe, expect, it } from 'vitest';
import { isLocked, SCREEN_FEATURE } from './planFeatures';

describe('isLocked', () => {
  const basic = { hasSubscription: true, features: ['expenses'] };

  it('locks only what the plan leaves out', () => {
    expect(isLocked(basic, SCREEN_FEATURE.shop)).toBe(true);
    expect(isLocked(basic, SCREEN_FEATURE.expenses)).toBe(false);
    expect(isLocked(basic, SCREEN_FEATURE.team)).toBe(false);
  });

  it('locks nothing without a plan or before it is known', () => {
    expect(isLocked({ hasSubscription: false, features: [] }, 'inventory')).toBe(false);
    expect(isLocked(undefined, 'inventory')).toBe(false);
  });
});
