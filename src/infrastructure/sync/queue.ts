import { db } from '../database/database';
import { commandSchema, operationClock, type Command, type Operation } from './protocol';
import { withActivity } from '../../core/activity';
export const SYNC_EVENT = 'fabric-ledger:sync-pending';
export async function queueCommand<T>(command: Command, work: (clock: ReturnType<typeof operationClock>) => Promise<T>): Promise<T> {
  const parsed = commandSchema.parse(command);
  const result = await withActivity(() => db.transaction('rw', db.tables, async () => {
    const state = await db.syncState.get('local');
    if (!state?.initialized || !state.unlocked) throw new Error('Sign in to unlock this ledger.');
    const operation: Operation = { id: crypto.randomUUID(), seq: state.queued + 1, at: new Date().toISOString(), command: parsed };
    const result = await work(operationClock(operation));
    await db.outbox.add(operation);
    await db.syncState.update('local', { queued: operation.seq });
    return result;
  }));
  window.dispatchEvent(new Event(SYNC_EVENT));
  return result;
}
