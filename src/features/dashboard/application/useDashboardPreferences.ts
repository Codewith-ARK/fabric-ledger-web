import { useEffect, useState } from 'react';
import { defaultDashboardPreferences, normalizeDashboardPreferences, type DashboardPreferences } from '../domain/dashboardPreferences';
const STORAGE_KEY = 'fabric-ledger:dashboard-display:v1';
const CHANGE_EVENT = 'fabric-ledger:dashboard-display-changed';
// Only presentation settings live here; no inventory or transaction data.
let fallback = defaultDashboardPreferences();
let inMemoryOnly = false;
function read(): DashboardPreferences {
  if (inMemoryOnly) return fallback;
  try { const value = localStorage.getItem(STORAGE_KEY); return value ? normalizeDashboardPreferences(JSON.parse(value)) : defaultDashboardPreferences(); }
  catch { return fallback; }
}
export function useDashboardPreferences() {
  const [settings, setSettings] = useState(read);
  useEffect(() => {
    const sync = () => setSettings(read());
    const syncStorage = (event: StorageEvent) => { if (event.key === STORAGE_KEY || event.key === null) sync(); };
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener('storage', syncStorage);
    return () => { window.removeEventListener(CHANGE_EVENT, sync); window.removeEventListener('storage', syncStorage); };
  }, []);
  function update(value: DashboardPreferences) {
    fallback = value;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(value)); inMemoryOnly = false; } catch { inMemoryOnly = true; }
    setSettings(value);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }
  return { settings, update, reset: () => update(defaultDashboardPreferences()) };
}
