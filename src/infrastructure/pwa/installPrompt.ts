/** Browser-only install capability. Eagerly imported with the application so
 * the install event is retained even before the Profile page is opened. */
interface InstallPromptEvent extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

type InstallState = { installed: boolean; canPrompt: boolean; ios: boolean };
const standalone = window.matchMedia('(display-mode: standalone)');
const mobileNavigator = navigator as Navigator & { standalone?: boolean };
const ios = /iPad|iPhone|iPod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let pending: InstallPromptEvent | undefined;
let installedEvent = false;
const listeners = new Set<() => void>();
function readInstalled() {
  return installedEvent || standalone.matches || mobileNavigator.standalone === true;
}
let state: InstallState = { installed: readInstalled(), canPrompt: false, ios };
function publish() {
  const installed = readInstalled();
  const canPrompt = !installed && pending !== undefined && !ios;
  if (state.installed === installed && state.canPrompt === canPrompt) return;
  state = { installed, canPrompt, ios };
  for (const listener of listeners) listener();
}
function capture(event: Event) {
  // iOS installation is performed through the system share sheet instead.
  if (ios) return;
  event.preventDefault();
  pending = event as InstallPromptEvent;
  publish();
}
function didInstall() {
  installedEvent = true;
  pending = undefined;
  publish();
}
window.addEventListener('beforeinstallprompt', capture);
window.addEventListener('appinstalled', didInstall);
standalone.addEventListener('change', publish);

export function subscribeInstall(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function installState() { return state; }
export async function promptInstall(): Promise<boolean> {
  if (!state.canPrompt || !pending) return false;
  const event = pending;
  // A browser install event may be used only once. Call in the click handler.
  pending = undefined;
  publish();
  try { await event.prompt(); return true; }
  catch { return false; }
}
