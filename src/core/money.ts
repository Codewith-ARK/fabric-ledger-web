import { DEFAULT_CURRENCY } from './constants';
export const MINOR_UNITS = 100;
export function toMinor(value: number): number {
  const minor = Math.round(value * MINOR_UNITS);
  if (!Number.isFinite(value) || value < 0 || !Number.isSafeInteger(minor) || Math.abs(value - minor / MINOR_UNITS) > 1e-8) throw new Error('Enter a nonnegative amount with at most two decimal places.');
  return minor;
}
export function formatMoney(minor: number, currency: string = DEFAULT_CURRENCY): string {
  return new Intl.NumberFormat('en-PK', { style: 'currency', currency, maximumFractionDigits: 2 }).format(minor / MINOR_UNITS);
}
