import { useLiveQuery } from 'dexie-react-hooks';
import { inventoryRepository } from '../../../infrastructure/repositories/inventoryRepository';
import { inventoryRows } from '../domain/rules';

export function useInventory() {
  return useLiveQuery(async () => {
    try {
      const snapshot = await inventoryRepository.snapshot();
      return { status: 'ready' as const, ...snapshot, rows: inventoryRows(snapshot.items, snapshot.templates, snapshot.movements) };
    } catch {
      return { status: 'error' as const };
    }
  }, []);
}
