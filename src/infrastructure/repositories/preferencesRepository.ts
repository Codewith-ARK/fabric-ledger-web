import { withActivity } from '../../core/activity';
import { PREFERENCES_ID } from '../../core/constants';
import type { PreferencesRepository } from '../../features/preferences/domain';
import { db, type LedgerDatabase } from '../database/database';
export function createPreferencesRepository(database: LedgerDatabase): PreferencesRepository {
  return { get: () => database.preferences.get(PREFERENCES_ID), async save(value) { await withActivity(() => database.preferences.put(value)); } };
}
export const preferencesRepository = createPreferencesRepository(db);
