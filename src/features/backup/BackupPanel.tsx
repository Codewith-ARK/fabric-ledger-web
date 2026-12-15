import { Alert, App, Button, Card, Descriptions, Modal, Space, Typography } from 'antd';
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
  return <Card title="Data backup and storage"><Space direction="vertical" className="full-width">
    <Alert type="warning" showIcon message="Your business data lives on this device" description="Browser data can be cleared or lost. Keep a separate backup file; persistent storage is not a substitute for backup." />
    {due && <Alert type="info" showIcon message="Backup recommended" description="Export at least weekly and after significant transactions." />}
    <Typography.Text type="secondary">Last export initiated: {lastExport ? new Date(lastExport).toLocaleString() : 'Never'}</Typography.Text>
    <Typography.Text>Persistent storage: {persistent === true ? 'Granted' : persistent === false ? 'Not granted' : 'Unavailable or unknown'}</Typography.Text>
    {error && <Alert type="error" showIcon message={error} />}
    <Space wrap><Button type="primary" disabled={busy} onClick={() => { void exportFile(); }}>Export backup</Button><Button disabled={busy} onClick={() => fileInput.current?.click()}>Restore backup</Button><Button disabled={busy || persistent === true || !navigator.storage?.persist} onClick={() => { void work(async () => { setPersistent(await navigator.storage.persist()); }); }}>Request persistent storage</Button></Space>
    <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void chooseFile(file); }} />
    <Modal open={!!preview} title="Replace local business records?" okText="Replace data" okButtonProps={{ danger: true }} confirmLoading={busy} cancelButtonProps={{ disabled: busy }} closable={!busy} maskClosable={false} onCancel={() => { if (!lock.current) setPreview(undefined); }} onOk={() => { void restore(); }}>
      {preview && <Space direction="vertical" className="full-width"><Alert type="warning" showIcon message="This replaces all local records, including preferences." description="Export the current data first. Close other tabs before restoring. This is not a merge." />{error && <Alert type="error" message={error} />}<Descriptions column={1} size="small" items={[{ key: 'date', label: 'Backup date', children: new Date(preview.exportedAt).toLocaleString() }, { key: 'business', label: 'Business', children: preview.data.preferences[0]?.businessName ?? 'Not configured' }, { key: 'stock', label: 'Stock items', children: preview.data.inventoryItems.length }, { key: 'templates', label: 'Templates', children: preview.data.articleTemplates.length }, { key: 'sales', label: 'Sales', children: preview.data.sales.length }, { key: 'movements', label: 'Movements', children: preview.data.stockMovements.length }]} /></Space>}
    </Modal>
  </Space></Card>;
}
