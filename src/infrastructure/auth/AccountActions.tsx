import { Alert, App, Button, Tooltip } from 'antd';
import { LogoutOutlined } from '@ant-design/icons';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { useNavigate } from 'react-router-dom';
import { db } from '../database/database';
import { signOutAccount, lockForReauthentication } from './logout';
import { syncStatus, syncDetail, subscribeSync, retrySync } from '../sync/engine';
import { isBusy, subscribe } from '../../core/activity';
import { ROUTES } from '../../app/navigation';

/** The navigation shortcut and account page share the same safe sign-out flow. */
export function AccountActions({ compact = false }: { compact?: boolean }) {
  const state = useLiveQuery(() => db.syncState.get('local'), []);
  const status = useSyncExternalStore(subscribeSync, syncStatus, () => 'idle' as const);
  const workInProgress = useSyncExternalStore(subscribe, isBusy, () => false);
  const { modal, message } = App.useApp();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  const [needsReauthentication, setNeedsReauthentication] = useState(false);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); };
  }, []);

  async function logout() {
    setBusy(true);
    try { await signOutAccount(); }
    catch (error) {
      if (error instanceof Error && error.message.includes('Sign in to this account again')) {
        setNeedsReauthentication(true);
      }
      void message.error(error instanceof Error ? error.message : 'Could not sign out. Your records are retained.');
    } finally { setBusy(false); }
  }

  async function reauthenticate() {
    try { await lockForReauthentication(); }
    catch (error) { void message.error(error instanceof Error ? error.message : 'Could not lock your ledger.'); }
  }

  function confirmSignOut() {
    modal.confirm({
      title: 'Sign out?',
      content: 'Your pending records will sync first. After your session ends, this device’s account data will be cleared.',
      okText: 'Sign out',
      okButtonProps: { danger: true },
      onOk: logout,
    });
  }

  const disabled = !online || !state?.unlocked || !!state.closing || workInProgress || busy;
  if (compact) {
    if (!state?.initialized || !state.unlocked) return null;
    const hint = !online ? 'Connect to the internet to sign out.' : workInProgress ? 'Finish your current work before signing out.' : 'Sign out';
    if (needsReauthentication || status === 'auth') return <Button type="text" className="nav-sign-out" disabled={!online || workInProgress || busy} onClick={() => navigate(`${ROUTES.preferences}?section=account`)}>Account</Button>;
    return <Tooltip title={hint}><span className="nav-account-action"><Button type="text" danger className="nav-sign-out" icon={<LogoutOutlined />} aria-label="Sign out" loading={busy} disabled={disabled} onClick={confirmSignOut}>Sign out</Button></span></Tooltip>;
  }

  return <div className="account-actions">
    {state && <span className="field-hint">{state.email}</span>}
    {status === 'attention' && <Alert type="warning" showIcon message={syncDetail()} action={<Button size="small" disabled={!online || busy} onClick={retrySync}>Retry</Button>}/>}
    {(status === 'auth' || needsReauthentication) && <Alert type="warning" showIcon message="Sign in again to sync your changes." action={<Button size="small" disabled={!online || busy || workInProgress} onClick={() => void reauthenticate()}>Sign in again</Button>}/>}
    <Button danger loading={busy} disabled={disabled} onClick={confirmSignOut}>Sign out</Button>
    {!online && <span className="field-hint">Connect to the internet to sign out.</span>}
  </div>;
}
