// Tracks work that must finish before an application update can reload this tab.
let active = 0;
const listeners = new Set<() => void>();
export function isBusy() { return active > 0; }
export function subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
function notify() { for (const listener of listeners) listener(); }
export function beginActivity() {
  active++; notify();
  let ended = false;
  return () => { if (!ended) { ended = true; active--; notify(); } };
}
export async function withActivity<T>(work: () => Promise<T>): Promise<T> {
  const finish = beginActivity();
  try { return await work(); } finally { finish(); }
}
