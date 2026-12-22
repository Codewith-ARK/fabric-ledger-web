import { db } from '../database/database';
import { commandSchema, operationClock, type Command, type Operation } from './protocol';
import { withActivity } from '../../core/activity';
export const SYNC_EVENT = 'fabric-ledger:sync-pending';
export async function queueCommand<T>(command: Command, work: (clock: ReturnType<typeof operationClock>) => Promise<T>): Promise<T> {
  return queueCommands([command], work);
}

// A small batch of existing commands may share one durable local transaction.
export async function queueCommands<T>(commands: readonly [Command, ...Command[]], work: (clock: ReturnType<typeof operationClock>) => Promise<T>): Promise<T> {
  const parsed = commands.map(command => commandSchema.parse(command));
  const result = await withActivity(() => db.transaction('rw', db.tables, async () => {
    const state = await db.syncState.get('local');
    if (!state?.initialized || !state.unlocked) throw new Error('Sign in to unlock this ledger.');
    if (state.closing) throw new Error('Sign-out is in progress. Finish it before making changes.');
    const operations: Operation[] = parsed.map((command, index) => ({ id: crypto.randomUUID(), seq: state.queued + index + 1, at: new Date().toISOString(), command }));
    const result = await work(operationClock(operations[0]!));
    await db.outbox.bulkAdd(operations);
    await db.syncState.update('local', { queued: state.queued + operations.length });
    return result;
  }));
  window.dispatchEvent(new Event(SYNC_EVENT));
  return result;
}
