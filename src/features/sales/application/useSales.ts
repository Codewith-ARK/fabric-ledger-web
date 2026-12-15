import { useLiveQuery } from 'dexie-react-hooks';
import { salesRepository } from '../../../infrastructure/repositories/salesRepository';
import { currentSales } from '../domain/rules';
export function useSales() {
  return useLiveQuery(async () => {
    try { const snapshot = await salesRepository.snapshot(); return { status: 'ready' as const, rows: currentSales(snapshot.sales, snapshot.revisions, snapshot.items), revisions: snapshot.revisions, items: snapshot.items }; }
    catch { return { status: 'error' as const }; }
  }, []);
}
