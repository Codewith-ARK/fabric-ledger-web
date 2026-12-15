import { BACKUP_FORMAT, BACKUP_VERSION, type BackupRepository } from './model';
import { parseBackup } from './validation';
export function createBackupService(repository: BackupRepository) {
  return {
    async exportBackup() {
      const data = await repository.snapshot();
      return parseBackup({ format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: new Date().toISOString(), data });
    },
    preview(text: string) { return parseBackup(JSON.parse(text) as unknown); },
    async restore(value: unknown) { const backup = parseBackup(value); await repository.replace(backup.data); },
  };
}
