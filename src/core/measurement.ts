import { DISPLAY_LENGTH_DECIMALS, MICROMETERS_PER_METER, MICROMETERS_PER_YARD } from './constants';
export type MeasurementUnit = 'METER' | 'YARD';
const FACTORS: Record<MeasurementUnit, number> = { METER: MICROMETERS_PER_METER, YARD: MICROMETERS_PER_YARD };
export const UNIT_LABELS: Record<MeasurementUnit, string> = { METER: 'm', YARD: 'yd' };
export function toMicrometers(value: number, unit: MeasurementUnit): number {
  const result = Math.round(value * FACTORS[unit]);
  if (!Number.isFinite(value) || !Number.isSafeInteger(result)) throw new RangeError('Invalid length');
  return result;
}
export function formatLength(value: number, unit: MeasurementUnit): string {
  if (!Number.isSafeInteger(value)) throw new RangeError('Invalid stored length');
  return new Intl.NumberFormat('en-PK', { maximumFractionDigits: DISPLAY_LENGTH_DECIMALS }).format(value / FACTORS[unit]) + ' ' + UNIT_LABELS[unit];
}

export function fromMicrometers(lengthUm: number, unit: MeasurementUnit): number {
  if (!Number.isSafeInteger(lengthUm)) throw new RangeError('Invalid stored length.');
  return lengthUm / FACTORS[unit];
}
