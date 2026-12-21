import { Alert, App, Button, Card, Modal } from 'antd';
import { DatabaseOutlined, DownloadOutlined, UploadOutlined, SafetyCertificateOutlined } from '@ant-design/icons';
import { CardTitle } from '../../shared/CardTitle';
import { useEffect, useRef, useState } from 'react';
import { backupService } from '../../infrastructure/repositories/backupRepository';
import { useUpdateGuard } from '../../shared/useUpdateGuard';
import { BACKUP_MAX_BYTES, type LedgerBackup } from './model';
import { backupDue, markExportInitiated, readLastExport, resetExportReminder } from './reminder';
function download(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a'); link.href = url; link.download = name; document.body.appendChild(link); link.click(); link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
export function BackupPanel() {
  const { message } = App.useApp();
  const [lastExport, setLastExport] = useState(readLastExport);
  const [persistent, setPersistent] = useState<boolean | undefined>();
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<LedgerBackup>();
  const [error, setError] = useState<string>();
  const fileInput = useRef<HTMLInputElement>(null);
  const lock = useRef(false);
  useUpdateGuard(busy || !!preview);
  useEffect(() => { if (navigator.storage?.persisted) void navigator.storage.persisted().then(setPersistent).catch(() => setPersistent(undefined)); }, []);
  async function work(operation: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(undefined);
    try { await operation(); } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to complete data operation.'); }
    finally { lock.current = false; setBusy(false); }
  }
  async function exportFile() {
    await work(async () => {
      const backup = await backupService.exportBackup();
      const text = JSON.stringify(backup);
      if (new Blob([text]).size > BACKUP_MAX_BYTES) throw new Error('Backup exceeds the supported 50 MB size. Contact support before moving this dataset.');
      download(text, 'fabric-ledger-' + backup.exportedAt.replace(/[:.]/g, '-') + '.json');
      setLastExport(backup.exportedAt); markExportInitiated(backup.exportedAt);
      void message.success('Backup download initiated. Keep the file in a safe location.');
    });
  }
  async function chooseFile(file: File) {
    await work(async () => {
      if (file.size > BACKUP_MAX_BYTES) throw new Error('Backup exceeds the supported 50 MB size.');
      setPreview(backupService.preview(await file.text()));
    });
  }
  async function restore() {
    if (!preview) return;
    await work(async () => { await backupService.restore(preview); resetExportReminder(); setPreview(undefined); window.location.reload(); });
  }
  const due = backupDue(lastExport);
  const previewItems = preview ? [
    { label: 'Backup date', value: new Date(preview.exportedAt).toLocaleString() },
    { label: 'Business', value: preview.data.preferences[0]?.businessName ?? 'Not configured' },
    { label: 'Fabric types', value: preview.data.inventoryItems.length },
    { label: 'Articles', value: preview.data.articleTemplates.length },
    { label: 'Sales', value: preview.data.sales.length },
    { label: 'Stock changes', value: preview.data.stockMovements.length },
  ] : [];
  return <Card className="surface-card backup-card" title={<CardTitle icon={<DatabaseOutlined />} title="Backup and restore" subtitle="Keep your records safe" />}>
    <div className="backup-body">
      <p className="backup-note"><strong>{due ? 'Backup recommended' : 'Keep a safe copy'}</strong><span>Your records are saved on this device. Download a backup regularly and keep it somewhere safe.</span></p>
      <div className="backup-facts"><div className="backup-fact"><span className="backup-fact-label">Last backup started</span><strong className="backup-fact-value">{lastExport ? new Date(lastExport).toLocaleString() : 'Never'}</strong></div></div>
      {error && <Alert type="error" showIcon message={error} />}
      <div className="backup-actions"><Button type="primary" icon={<DownloadOutlined />} disabled={busy} loading={busy} onClick={() => { void exportFile(); }}>Export backup</Button><Button icon={<UploadOutlined />} disabled={busy} onClick={() => fileInput.current?.click()}>Restore backup</Button></div>
      <details className="storage-details"><summary>Advanced storage settings</summary><p>Storage protection: {persistent === true ? 'Enabled' : persistent === false ? 'Not enabled' : 'Unavailable or unknown'}. You still need a separate backup.</p><Button type="text" icon={<SafetyCertificateOutlined />} disabled={busy || persistent === true || !navigator.storage?.persist} onClick={() => { void work(async () => { setPersistent(await navigator.storage.persist()); }); }}>Protect local storage</Button></details>
      <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void chooseFile(file); }} />
      <Modal open={!!preview} title="Restore this backup?" rootClassName="app-sheet" className="restore-modal" width={540} centered okText="Replace data" okButtonProps={{ danger: true }} confirmLoading={busy} cancelButtonProps={{ disabled: busy }} closable={!busy} maskClosable={false} onCancel={() => { if (!lock.current) setPreview(undefined); }} onOk={() => { void restore(); }}>
        {preview && <div className="restore-preview"><Alert type="warning" showIcon message="This will replace your current records and settings." description="Export your current records first. Close other tabs before restoring. The two sets of records will not be combined." />{error && <Alert type="error" message={error} />}<div className="backup-preview-grid">{previewItems.map(item => <div key={item.label} className="backup-preview-item"><span>{item.label}</span><strong>{item.value}</strong></div>)}</div></div>}
      </Modal>
    </div>
  </Card>;
}
