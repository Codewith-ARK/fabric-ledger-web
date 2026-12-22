import { db } from '../database/database';
import { cloudPost, CloudError, getIdentity } from '../auth/client';
import { SYNC_BATCH_SIZE } from './protocol';
import { SYNC_EVENT } from './queue';

export type SyncStatus = 'idle' | 'saving' | 'pending' | 'attention' | 'auth';
let status: SyncStatus = 'idle';
let detail = '';
const listeners = new Set<() => void>();
export const syncStatus = () => status;
export const syncDetail = () => detail;
export function subscribeSync(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function report(value: SyncStatus, message = '') {
  status = value; detail = message;
  for (const listener of listeners) listener();
}
let active: Promise<void> | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;
let failures = 0;
let enabled = false;
let paused = false;
let requested = false;
let blocked = false;
let tokenCache: { id: string; token: string; until: number } | undefined;
function cancelTimer() { if (timer) clearTimeout(timer); timer = undefined; }
function schedule(delay = 1000) {
  if (!enabled || blocked || paused) return;
  cancelTimer();
  timer = setTimeout(() => { timer = undefined; void flush(); }, delay);
}

async function runFlush() {
  if (!navigator.onLine) { report('pending'); return; }
  try {
    while (enabled && navigator.onLine) {
      const state = await db.syncState.get('local');
      if (!state?.initialized || !state.unlocked) return;
      // No pending changes means no auth request, API request or database wake-up.
      if (state.queued === state.acknowledged) { report('idle'); failures = 0; return; }
      report('saving');
      if (!tokenCache || tokenCache.until < Date.now() || tokenCache.id !== state.ownerId) {
        const identity = await getIdentity();
        if (!identity || identity.id !== state.ownerId) {
          blocked = true; report('auth', 'Sign in again to sync your changes.'); return;
        }
        tokenCache = { id: identity.id, token: identity.token, until: Date.now() + 60_000 };
      }
      const operations = await db.outbox.orderBy('seq').limit(SYNC_BATCH_SIZE).toArray();
      if (!operations.length) {
        const latest = await db.syncState.get('local');
        if (latest && latest.acknowledged !== state.acknowledged) continue;
        throw new CloudError('A pending change is missing. Local records are retained.', 409);
      }
      const restore = operations.findIndex(op => op.command.kind === 'backup.restore');
      const batch = restore === 0 ? operations.slice(0, 1) : restore > 0 ? operations.slice(0, restore) : operations;
      if (batch[0]!.seq !== state.acknowledged + 1) {
        // A second tab might have acknowledged this batch while we were reading.
        const latest = await db.syncState.get('local');
        if (latest && latest.acknowledged !== state.acknowledged) continue;
        throw new CloudError('A pending change is missing.', 409);
      }
      const result = await cloudPost('/api/v1/sync/push', {deviceId:state.deviceId, operations:batch}, tokenCache.token);
      if (result.sequence !== batch.at(-1)!.seq) throw new CloudError('Cloud and device sequence differ. Local records are retained.', 409);
      await db.transaction('rw', db.syncState, db.outbox, async () => {
        const current = await db.syncState.get('local');
        if (!current || current.deviceId !== state.deviceId || current.ownerId !== state.ownerId) throw Error('Account changed during sync.');
        await db.outbox.where('seq').belowOrEqual(result.sequence).delete();
        await db.syncState.update('local', {acknowledged:Math.max(current.acknowledged, result.sequence)});
      });
      failures = 0;
    }
    report('pending');
  } catch (error) {
    if (error instanceof CloudError && error.status === 401) {
      tokenCache = undefined;
      if (failures === 0 && !paused) { failures++; schedule(1500); }
      else { blocked = true; report('auth', 'Sign in again to sync your changes.'); }
    } else if (error instanceof CloudError && [400,403,409,413].includes(error.status)) {
      blocked = true; report('attention', error.message);
    } else {
      failures++;
      report(failures >= 3 || paused ? 'attention' : 'pending', failures >= 3 || paused ? 'Cloud sync is temporarily unavailable. Your records are still on this device.' : '');
      if (failures <= 4) schedule(Math.min(60_000, 2000 * 2 ** failures));
    }
  }
}
function flush(force = false): Promise<void> {
  if (!enabled || (!force && (blocked || paused))) return Promise.resolve();
  if (active) { if (!force) requested = true; return active; }
  requested = false;
  active = runFlush().finally(() => {
    active = undefined;
    if (requested && !blocked) schedule();
  });
  return active;
}
export function requestSync() { schedule(); }
export function retrySync() { blocked = false; failures = 0; tokenCache = undefined; schedule(0); }

// Sign-out holds the local write lock, so there can be no new queued operations.
// Wait for the existing flush, then make a single controlled attempt to drain the queue.
export async function flushBeforeSignOut(identity: NonNullable<Awaited<ReturnType<typeof getIdentity>>>) {
  paused = true; cancelTimer();
  await active;
  if (!navigator.onLine) throw Error('Connect to the internet before signing out.');
  blocked = false; failures = 0;
  tokenCache = {id:identity.id, token:identity.token, until:Date.now() + 60_000};
  await flush(true);
  const state = await db.syncState.get('local');
  if (!state || state.queued !== state.acknowledged || await db.outbox.count()) {
    throw Error(detail || 'Some records could not sync. Sign-out was cancelled to protect your data.');
  }
}
export function resumeSync() { paused = false; if (!blocked) schedule(); }
export function resetSync() {
  enabled = false; paused = false; blocked = false; requested = false;
  tokenCache = undefined; failures = 0; cancelTimer(); report('idle');
}
export function startSync() {
  enabled = true; paused = false; blocked = false;
  const wake = () => { if (!blocked) { failures = 0; schedule(); } };
  const visible = () => { if (document.visibilityState === 'visible') wake(); };
  window.addEventListener(SYNC_EVENT, wake); window.addEventListener('online', wake);
  document.addEventListener('visibilitychange', visible); schedule(0);
  return () => {
    enabled = false; tokenCache = undefined; cancelTimer();
    window.removeEventListener(SYNC_EVENT, wake); window.removeEventListener('online', wake);
    document.removeEventListener('visibilitychange', visible);
  };
}
