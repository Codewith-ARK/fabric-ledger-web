import { Alert, Button, Card, ConfigProvider, Form, Input, Spin } from 'antd';
import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { buildTheme } from '../../app/theme';
import { db } from '../database/database';
import { authClient, configured, getIdentity } from './client';
import { hasLegacyRecords, initializeAccount } from '../sync/initialize';
import { startSync, requestSync } from '../sync/engine';
import './auth.css';
import { PasswordRecovery } from './PasswordRecovery';

type Identity = NonNullable<Awaited<ReturnType<typeof getIdentity>>>;
type Fields = {email:string; password:string; name?:string};

export function AuthGate({children}:{children:ReactNode}) {
  const state = useLiveQuery(() => db.syncState.get('local'), [], null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [signup, setSignup] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [identity, setIdentity] = useState<Identity>();
  const [legacy, setLegacy] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  const [resetToken, setResetToken] = useState(() => new URLSearchParams(window.location.search).get('reset') === '1' ? new URLSearchParams(window.location.search).get('token') : null);
  const [recoverPassword, setRecoverPassword] = useState(!!resetToken);
  const [dark, setDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches);
  function closeRecovery() {
    setRecoverPassword(false); setResetToken(null); setSignup(false);
    window.history.replaceState(null, '', window.location.pathname);
  }
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update); window.addEventListener('offline', update);
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const themeChanged = (event:MediaQueryListEvent) => setDark(event.matches);
    media.addEventListener('change', themeChanged);
    return () => {
      window.removeEventListener('online', update); window.removeEventListener('offline', update);
      media.removeEventListener('change', themeChanged);
    };
  }, []);
  useEffect(() => {
    let cancelled = false;
    // A previously authorized local ledger opens without waiting for a network call.
    void db.syncState.get('local').catch(() => { if (!cancelled) setError('Local storage is unavailable.'); })
      .finally(() => { if (!cancelled) setReady(true); });
    return () => { cancelled = true; };
  }, []);
  const unlocked = ready && !!state?.initialized && state.unlocked && !recoverPassword;
  useLayoutEffect(() => {
    if (unlocked) return;
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0E1615' : '#F4F1EA');
  }, [unlocked, dark]);
  useEffect(() => { if (unlocked && configured) return startSync(); }, [unlocked]);
  useEffect(() => { if (unlocked && state && state.queued > state.acknowledged) requestSync(); }, [unlocked, state?.queued, state?.acknowledged]);

  async function openLedger(current: Identity, migrate = false) {
    setIdentity(current);
    await initializeAccount(current, migrate);
    setIdentity(undefined); setLegacy(false); setError('');
  }
  async function login(values: Fields) {
    if (!online || busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const auth = authClient();
      const result = signup
        ? await auth.signUp.email({name:values.name ?? values.email, email:values.email, password:values.password, callbackURL:window.location.origin})
        : await auth.signIn.email({email:values.email, password:values.password});
      if (result.error) throw Error(result.error.message ?? 'Authentication failed.');
      const current = await getIdentity();
      if (!current) {
        if (signup) { setSignup(false); setNotice('Check your email for verification if required, then sign in.'); }
        else setError('The sign-in session could not be established. Try again while connected.');
        return;
      }
      const stored = await db.syncState.get('local');
      if (stored?.ownerId && stored.ownerId !== current.id) {
        await auth.signOut();
        throw Error('This device has protected records from another account. Sign in to that account and complete sign-out first.');
      }
      if (await hasLegacyRecords()) { setIdentity(current); setLegacy(true); return; }
      await openLedger(current);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not sign in.'); }
    finally { setBusy(false); }
  }
  async function retryInitialization(migrate = false) {
    if (!identity || !online || busy) return;
    setBusy(true); setError('');
    try {
      const current = await getIdentity();
      if (!current || current.id !== identity.id) throw Error('Your session expired. Return to sign in and try again.');
      await openLedger(current, migrate);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to open your ledger.'); }
    finally { setBusy(false); }
  }
  async function backToSignIn() {
    if (!online || busy) return;
    setBusy(true); setError('');
    try {
      const result = await authClient().signOut();
      if (result.error) throw Error(result.error.message ?? 'Could not end the session.');
      setIdentity(undefined); setLegacy(false); setSignup(false);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not end the session.'); }
    finally { setBusy(false); }
  }
  if (unlocked) return <>{children}</>;
  return <ConfigProvider theme={buildTheme(dark)}><div className="startup auth-startup">
    {!ready || state === null ? <Spin size="large"/> : <Card className={`auth-card${!identity && !recoverPassword && configured ? ' auth-card--credentials' : ''}`} title={<div className="auth-brand"><img src="/icons/icon.svg" width={36} height={36} alt=""/><strong>Fabric Ledger</strong></div>}>
      {!configured ? <Alert type="warning" showIcon message="Cloud setup is not configured" description="Set VITE_NEON_AUTH_URL and VITE_API_BASE_URL before signing in. Existing local records have not been removed."/>
      : recoverPassword ? <PasswordRecovery token={resetToken} online={online} onBack={() => {
        if (resetToken) void db.syncState.update('local', {unlocked:false}).then(closeRecovery);
        else closeRecovery();
      }}/>
      : identity ? <>
        <h2>{legacy ? 'Keep your existing records' : 'Opening your ledger'}</h2>
        <p>{legacy ? 'This device contains records from the earlier offline app. Confirm that these records belong to your account before uploading them.' : 'Your business records will be ready shortly.'}</p>
        {error && <Alert type="error" showIcon message={error} style={{marginBottom:12}}/>}
        {busy ? <div className="auth-progress" role="status"><Spin/><span>Preparing your records…</span></div>
          : <><Button type="primary" block disabled={!online} onClick={() => void retryInitialization(legacy)}>{legacy ? 'Import my records' : 'Try again'}</Button>
            <Button type="text" block disabled={!online} onClick={() => void backToSignIn()}>Back to sign in</Button></>}
      </> : <>
        <h2>{signup ? 'Create your account' : 'Welcome back'}</h2>
        <p>{signup ? 'Create an account to start your business ledger.' : 'Sign in to unlock your business records.'}</p>
        {!online && <Alert type="info" message="Internet is required to sign in." style={{marginBottom:12}}/>}
        {notice && <Alert type="info" showIcon message={notice} style={{marginBottom:12}}/>}
        {error && <Alert type="error" showIcon message={error} style={{marginBottom:12}}/>}
        <Form<Fields> className="auth-form" layout="vertical" onFinish={login} disabled={!online || busy}>
          {signup && <Form.Item name="name" label="Name" rules={[{required:true,max:100}]}><Input autoComplete="name"/></Form.Item>}
          <Form.Item name="email" label="Email" rules={[{required:true,type:'email'}]}><Input autoComplete="email"/></Form.Item>
          <Form.Item name="password" label="Password" rules={[{required:true,min:8}]}><Input.Password autoComplete={signup ? 'new-password' : 'current-password'}/></Form.Item>
          {!signup && <div className="auth-forgot"><Button type="link" disabled={busy} onClick={() => {setRecoverPassword(true);setError('');setNotice('');}}>Forgot password?</Button></div>}
          <Button type="primary" htmlType="submit" size="large" block loading={busy}>{signup ? 'Create account' : 'Sign in'}</Button>
        </Form>
        <div className="auth-switch"><span>{signup ? 'Already registered?' : 'New to Fabric Ledger?'}</span><Button type="link" disabled={busy} onClick={() => {setSignup(!signup);setError('');setNotice('');}}>{signup ? 'Sign in' : 'Create an account'}</Button></div>
      </>}
    </Card>}
  </div></ConfigProvider>;
}
