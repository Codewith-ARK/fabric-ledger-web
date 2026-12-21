import { Alert, App, Button } from 'antd';
import { useSyncExternalStore, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { isBusy, subscribe } from '../../core/activity';
export function PwaStatus() {
  const busy = useSyncExternalStore(subscribe, isBusy, () => false);
  const { modal } = App.useApp(); const [error, setError] = useState(false);
  const { offlineReady: [offlineReady, setOfflineReady], needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW({ onRegisterError: () => setError(true) });
  function confirmUpdate() {
    modal.confirm({ title: 'Install this update?', content: 'The app will reload. Save and close any open forms first.', okText: 'Update', async onOk() { if (isBusy()) throw new Error('Finish pending work first.'); await updateServiceWorker(true); } });
  }
  if (needRefresh) return <Alert className="page-notice" type="info" showIcon message="New update available" description={busy ? 'Finish your current work before updating.' : 'Update when you are ready.'} action={<Button size="small" disabled={busy} onClick={confirmUpdate}>Update</Button>} />;
  if (error) return <Alert className="page-notice" type="warning" showIcon message="Offline use could not be confirmed" description="Reconnect to the internet and reload to try again." />;
  if (offlineReady) return <Alert className="page-notice" type="success" showIcon message="Ready to use offline" closable onClose={() => setOfflineReady(false)} />;
  return null;
}
