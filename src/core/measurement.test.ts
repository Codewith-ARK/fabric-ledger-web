import { describe, expect, it } from 'vitest';
import { toMicrometers, formatLength } from './measurement';
describe('measurement', () => {
  it('converts exact canonical units', () => {
    expect(toMicrometers(1, 'METER')).toBe(1_000_000);
    expect(toMicrometers(1, 'YARD')).toBe(914_400);
  });
  it('changes display without changing stored length', () => {
    const stored = toMicrometers(2.5, 'METER');
    expect(formatLength(stored, 'YARD')).toBe('2.734 yd');
    expect(formatLength(stored, 'METER')).toBe('2.5 m');
  });
  it('preserves negative stock', () => expect(formatLength(-2_500_000, 'METER')).toBe('-2.5 m'));
  it('rejects unsafe values', () => expect(() => toMicrometers(Infinity, 'METER')).toThrow(RangeError));
});
