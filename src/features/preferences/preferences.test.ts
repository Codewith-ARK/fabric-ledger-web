import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LedgerDatabase } from '../../infrastructure/database/database';
import { createPreferencesRepository } from '../../infrastructure/repositories/preferencesRepository';
import { savePreferences } from './domain';
describe('preferences persistence', () => {
  let database: LedgerDatabase;
  beforeEach(() => { database = new LedgerDatabase('preferences-test'); });
  afterEach(async () => { await database.delete(); });
  it('updates the singleton and persists after reopen', async () => {
    const repo = createPreferencesRepository(database);
    await savePreferences({ businessName: ' Test store ', measurementUnit: 'METER', theme: 'LIGHT' }, repo);
    database.close();
    await database.open();
    expect((await repo.get())?.businessName).toBe('Test store');
    await savePreferences({ businessName: 'Test store', measurementUnit: 'YARD', theme: 'DARK' }, repo);
    expect(await database.preferences.count()).toBe(1);
    expect((await repo.get())?.measurementUnit).toBe('YARD');
  });
  it('rejects invalid settings without writing', async () => {
    const repo = createPreferencesRepository(database);
    await expect(savePreferences({ businessName: ' ', measurementUnit: 'BOTH', theme: 'LIGHT' }, repo)).rejects.toThrow();
    expect(await database.preferences.count()).toBe(0);
  });
});
