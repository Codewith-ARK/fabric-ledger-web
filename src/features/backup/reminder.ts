const LAST_EXPORT_KEY = 'fabric-ledger:last-export';
const REMINDER_DAYS = 7;
const MILLISECONDS_PER_DAY = 86_400_000;
// This is only a reminder, not business data or proof that a backup file exists.
export function readLastExport(): string | null {
  try { return localStorage.getItem(LAST_EXPORT_KEY); } catch { return null; }
}
export function markExportInitiated(value: string): void {
  try { localStorage.setItem(LAST_EXPORT_KEY, value); } catch { /* nonessential metadata */ }
}
export function resetExportReminder(): void {
  try { localStorage.removeItem(LAST_EXPORT_KEY); } catch { /* nonessential metadata */ }
}
export function backupDue(lastExport: string | null, now = Date.now()): boolean {
  return !lastExport || !Number.isFinite(Date.parse(lastExport)) || now - Date.parse(lastExport) >= REMINDER_DAYS * MILLISECONDS_PER_DAY;
}
