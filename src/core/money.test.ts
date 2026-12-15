import { describe, expect, it } from 'vitest';
import { toMinor } from './money';
describe('order-level money', () => {
  it('stores precise two-decimal amounts', () => { expect(toMinor(0.29)).toBe(29); expect(toMinor(1250.50)).toBe(125050); });
  it('rejects invalid, fractional-minor and unsafe values', () => { for (const value of [-1, NaN, Infinity, 1.001, Number.MAX_SAFE_INTEGER]) expect(() => toMinor(value)).toThrow(); });
});
