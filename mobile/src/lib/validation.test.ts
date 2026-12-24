import { describe, expect, it } from 'vitest';
import { handle } from './validation';

describe('username rules', () => {
  it('lower-cases a good username', () => {
    expect(handle.parse(' Asha_Rao ')).toBe('asha_rao');
  });

  it.each(['ab', '1asha', 'asha rao', 'a'.repeat(21)])('rejects %s', (value) => {
    expect(handle.safeParse(value).success).toBe(false);
  });
});
