import { z } from 'zod';
import { DEFAULT_CURRENCY, DEFAULT_TIMEZONE, PREFERENCES_ID } from '../../core/constants';
export const preferencesSchema = z.object({
  businessName: z.string().trim().min(1).max(100),
  measurementUnit: z.enum(['METER', 'YARD']),
  theme: z.enum(['LIGHT', 'DARK', 'SYSTEM']),
});
export type PreferencesInput = z.infer<typeof preferencesSchema>;
export interface Preferences extends PreferencesInput {
  id: typeof PREFERENCES_ID;
  currency: typeof DEFAULT_CURRENCY;
  timezone: typeof DEFAULT_TIMEZONE;
  updatedAt: string;
}
export interface PreferencesRepository {
  get(): Promise<Preferences | undefined>;
  save(value: Preferences): Promise<void>;
}
export async function savePreferences(input: unknown, repository: PreferencesRepository): Promise<Preferences> {
  const value: Preferences = { ...preferencesSchema.parse(input), id: PREFERENCES_ID, currency: DEFAULT_CURRENCY, timezone: DEFAULT_TIMEZONE, updatedAt: new Date().toISOString() };
  await repository.save(value);
  return value;
}
