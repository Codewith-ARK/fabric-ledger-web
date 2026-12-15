import { Alert, App, Button, Card, Modal, Tag } from 'antd';
import { CloudUploadOutlined, DatabaseOutlined, DownloadOutlined, SafetyCertificateOutlined, UploadOutlined } from '@ant-design/icons';
import { useEffect, useRef, useState } from 'react';
import { backupService } from '../../infrastructure/repositories/backupRepository';
import { useUpdateGuard } from '../../shared/useUpdateGuard';
import { CardTitle } from '../../shared/CardTitle';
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
    { key: 'date', label: 'Backup date', value: new Date(preview.exportedAt).toLocaleString() },
    { key: 'business', label: 'Business', value: preview.data.preferences[0]?.businessName ?? 'Not configured' },
    { key: 'stock', label: 'Stock items', value: preview.data.inventoryItems.length },
    { key: 'templates', label: 'Templates', value: preview.data.articleTemplates.length },
    { key: 'sales', label: 'Sales', value: preview.data.sales.length },
    { key: 'movements', label: 'Movements', value: preview.data.stockMovements.length },
  ] : [];
  return <Card className="surface-card backup-card" title={<CardTitle icon={<DatabaseOutlined />} title="Data backup and storage" subtitle="Keep a copy separate from this device" />}>
    <div className="backup-body">
      <Alert type="warning" showIcon message="Your business data lives on this device" description="Browser data can be cleared or lost. Keep a separate backup file; persistent storage is not a substitute for backup." />
      {due && <Alert type="info" showIcon message="Backup recommended" description="Export at least weekly and after significant transactions." />}
      <div className="backup-facts">
        <div className="backup-fact"><span className="backup-fact-label">Last export initiated</span><strong className="backup-fact-value">{lastExport ? new Date(lastExport).toLocaleString() : 'Never'}</strong></div>
        <div className="backup-fact"><span className="backup-fact-label">Persistent storage</span><Tag bordered={false} className={`storage-pill${persistent === true ? ' is-granted' : ''}`}>{persistent === true ? 'Granted' : persistent === false ? 'Not granted' : 'Unavailable or unknown'}</Tag></div>
      </div>
      {error && <Alert type="error" showIcon message={error} />}
      <div className="backup-actions">
        <Button type="primary" icon={<DownloadOutlined aria-hidden="true" />} disabled={busy} loading={busy} onClick={() => { void exportFile(); }}>Export backup</Button>
        <Button icon={<UploadOutlined aria-hidden="true" />} disabled={busy} onClick={() => fileInput.current?.click()}>Restore backup</Button>
        <Button type="text" className="backup-persist" icon={<SafetyCertificateOutlined aria-hidden="true" />} disabled={busy || persistent === true || !navigator.storage?.persist} onClick={() => { void work(async () => { setPersistent(await navigator.storage.persist()); }); }}>Request persistent storage</Button>
      </div>
      <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void chooseFile(file); }} />
      <Modal open={!!preview} title="Replace local business records?" rootClassName="app-sheet" className="restore-modal" width={540} centered okText="Replace data" okButtonProps={{ danger: true }} confirmLoading={busy} cancelButtonProps={{ disabled: busy }} closable={!busy} maskClosable={false} onCancel={() => { if (!lock.current) setPreview(undefined); }} onOk={() => { void restore(); }}>
        {preview && <div className="restore-preview">
          <Alert type="warning" showIcon message="This replaces all local records, including preferences." description="Export the current data first. Close other tabs before restoring. This is not a merge." />
          {error && <Alert type="error" showIcon message={error} />}
          <div className="backup-preview-grid">{previewItems.map(item => <div key={item.key} className="backup-preview-item"><span>{item.label}</span><strong>{item.value}</strong></div>)}</div>
          <p className="restore-note"><CloudUploadOutlined aria-hidden="true" /><span>Restoring replaces all seven local tables in one step.</span></p>
        </div>}
      </Modal>
    </div>
  </Card>;
}
