import { Alert, Button } from 'antd';
import { useRegisterSW } from 'virtual:pwa-register/react';
export function PwaStatus() {
  const { offlineReady: [offlineReady, setOfflineReady], needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW();
  if (needRefresh) return <Alert className="page-notice" type="info" showIcon message="Application update available" description="Save your changes before updating." action={<Button size="small" onClick={() => { void updateServiceWorker(true); }}>Update</Button>}/>;
  if (offlineReady) return <Alert className="page-notice" type="success" showIcon message="Application ready for offline use" closable onClose={() => setOfflineReady(false)}/>;
  return null;
}
