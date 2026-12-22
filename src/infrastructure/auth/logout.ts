import { db } from '../database/database';
import { authClient, getIdentity } from './client';
import { flushBeforeSignOut, resetSync, resumeSync } from '../sync/engine';
import { isBusy, withActivity } from '../../core/activity';

function clearAccountStorage(storage: Storage) {
  // Do not clear unrelated storage on this origin or static PWA assets.
  for (let i = storage.length - 1; i >= 0; i--) {
    const key = storage.key(i);
    if (key?.startsWith('fabric-ledger:')) storage.removeItem(key);
  }
}

async function performSignOut() {
  if (!navigator.onLine) throw Error('Connect to the internet before signing out.');
  if (isBusy()) throw Error('Finish your current work before signing out.');
  await withActivity(async () => {
    const state = await db.transaction('rw', db.syncState, async () => {
      const current = await db.syncState.get('local');
      if (!current?.initialized || !current.unlocked) throw Error('No active ledger.');
      await db.syncState.update('local', {closing:true});
      return current;
    });
    let sessionEnded = false;
    try {
      const identity = await getIdentity();
      if (!identity || identity.id !== state.ownerId) throw Error('Sign in to this account again before signing out. Your records are retained.');
      await flushBeforeSignOut(identity);
      if (!navigator.onLine) throw Error('Connection lost. Your records are still on this device.');
      const result = await authClient().signOut();
      if (result.error) throw Error(result.error.message ?? 'Unable to end your session.');
      sessionEnded = true;
      await db.transaction('rw', db.tables, async () => {
        const current = await db.syncState.get('local');
        if (!current) return; // Another tab already completed the same sign-out.
        if (current.ownerId !== state.ownerId || current.deviceId !== state.deviceId || !current.closing ||
            current.queued !== current.acknowledged || await db.outbox.count()) {
          throw Error('Ledger changed during sign-out. Local data was not erased.');
        }
        // Clearing the tables removes the records and their indexes atomically.
        for (const table of db.tables) await table.clear();
      });
      resetSync();
      try { clearAccountStorage(localStorage); } catch { /* browser storage may be restricted */ }
      try { clearAccountStorage(sessionStorage); } catch { /* browser storage may be restricted */ }
      // API responses are never cached by the service worker. Keep the static PWA shell.
      window.location.replace('/');
    } catch (error) {
      const current = await db.syncState.get('local');
      if (current?.ownerId === state.ownerId && current.deviceId === state.deviceId) {
        await db.syncState.update('local', {closing:false, unlocked:!sessionEnded});
      }
      if (sessionEnded) resetSync(); else resumeSync();
      throw error;
    }
  });
}

// The browser lock prevents two tabs from ending the session at the same time.
// IndexedDB's closing flag is the write barrier, including on older browsers.
export async function signOutAccount() {
  if (navigator.locks) {
    await navigator.locks.request('fabric-ledger:signout', {ifAvailable:true}, async lock => {
      if (!lock) throw Error('Sign-out is already in progress in another tab.');
      await performSignOut();
    });
  } else await performSignOut();
}

// Session expiry is not sign-out. Protect pending records until the same user re-authenticates.
export async function lockForReauthentication() {
  if (!navigator.onLine) throw Error('Connect to the internet before signing in again.');
  if (isBusy()) throw Error('Finish your current work first.');
  await db.transaction('rw', db.syncState, async () => {
    const current = await db.syncState.get('local');
    if (current?.closing) throw Error('Finish the sign-out already in progress first.');
    await db.syncState.update('local', {unlocked:false, closing:false});
  });
}
