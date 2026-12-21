import { Alert, Button, Card, ConfigProvider, Form, Input, Spin } from 'antd';
import { useEffect,useState,type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { buildTheme } from '../../app/theme';
import { db } from '../database/database';
import { authClient,configured,getIdentity } from './client';
import { initializeAccount } from '../sync/initialize';
import { startSync, requestSync } from '../sync/engine';
import { PasswordRecovery } from './PasswordRecovery';
type Identity=NonNullable<Awaited<ReturnType<typeof getIdentity>>>;
type Fields={email:string;password:string;name?:string};
export function AuthGate({children}:{children:ReactNode}) {
  const state=useLiveQuery(()=>db.syncState.get('local'),[],null);
  const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[signup,setSignup]=useState(false);
  const [error,setError]=useState(''),[identity,setIdentity]=useState<Identity>();
  const [online,setOnline]=useState(navigator.onLine);
  const [resetToken,setResetToken]=useState(()=>new URLSearchParams(window.location.search).get('reset')==='1'?new URLSearchParams(window.location.search).get('token'):null);
  const [recoverPassword,setRecoverPassword]=useState(!!resetToken);
  function closeRecovery(){setRecoverPassword(false);setResetToken(null);setSignup(false);window.history.replaceState(null,'',window.location.pathname);}
  useEffect(()=>{const update=()=>setOnline(navigator.onLine);window.addEventListener('online',update);window.addEventListener('offline',update);return()=>{window.removeEventListener('online',update);window.removeEventListener('offline',update);};},[]);
  useEffect(()=>{
    let cancelled=false;
    async function open(){
      try{
        // Previously authorized local access never waits for a network request.
        await db.syncState.get('local');
      }catch{if(!cancelled)setError('Local storage is unavailable.');}
      finally{if(!cancelled)setReady(true);}
    }
    void open();return()=>{cancelled=true;};
  },[]);
  const unlocked=ready&&!!state?.initialized&&state.unlocked&&!recoverPassword;
  useEffect(()=>{if(unlocked&&configured)return startSync();},[unlocked]);
  useEffect(()=>{if(unlocked&&state&&state.queued>state.acknowledged)requestSync();},[unlocked,state?.queued,state?.acknowledged]);
  async function login(values:Fields){
    if(!online||busy)return;
    setBusy(true);setError('');
    try{
      const auth=authClient();
      const result=signup?await auth.signUp.email({name:values.name??values.email,email:values.email,password:values.password,callbackURL:window.location.origin}):await auth.signIn.email({email:values.email,password:values.password});
      if(result.error)throw Error(result.error.message??'Authentication failed.');
      const current=await getIdentity();
      if(!current){setSignup(false);setError('Check your email for verification, then sign in.');return;}
      const stored=await db.syncState.get('local');
      if(stored?.ownerId&&stored.ownerId!==current.id){await auth.signOut();throw Error('This browser is linked to another account. Use a separate browser profile to protect its records.');}
      if(stored?.initialized)await initializeAccount(current);
      else setIdentity(current);
    }catch(cause){setError(cause instanceof Error?cause.message:'Could not sign in.');}
    finally{setBusy(false);}
  }
  async function connect(recover=false){
    if(!identity||!online||busy)return;
    setBusy(true);setError('');
    try{const current=await getIdentity();if(!current||current.id!==identity.id)throw Error('Sign in again to connect this ledger.');await initializeAccount(current,recover);setIdentity(undefined);}
    catch(cause){setError(cause instanceof Error?cause.message:'Unable to connect your ledger.');}
    finally{setBusy(false);}
  }
  if(unlocked)return <>{children}</>;
  const dark=window.matchMedia('(prefers-color-scheme: dark)').matches;
  return <ConfigProvider theme={buildTheme(dark)}><div className="startup" style={{background:dark?'#0e1615':'#f4f1ea',padding:24,minHeight:'100dvh',display:'grid',placeItems:'center'}}>
    {!ready||state===null?<Spin size="large"/>:<Card style={{width:'100%',maxWidth:420,textAlign:'start'}} title="Fabric Ledger">
      {!configured?<Alert type="warning" showIcon message="Cloud setup is not configured" description="Set VITE_NEON_AUTH_URL and VITE_API_BASE_URL before signing in. Existing local records have not been removed."/>:recoverPassword?<PasswordRecovery token={resetToken} online={online} onBack={()=>{if(resetToken){void db.syncState.update('local',{unlocked:false}).then(()=>closeRecovery());}else closeRecovery();}}/>:identity?<>
        <h2>Connect your ledger</h2><p>Connect this device’s existing records to {identity.email}. Your current records will not be deleted.</p>
        {error&&<Alert type="error" showIcon message={error} style={{marginBottom:12}}/>}
        <Button type="primary" block loading={busy} disabled={!online} onClick={()=>void connect()}>Connect existing records</Button>
        <Button block style={{marginTop:8}} disabled={busy||!online} onClick={()=>{if(window.confirm('Recover confirmed cloud records onto this empty device? The old primary device will stop syncing. Unsynced changes on that device cannot be recovered from the cloud.'))void connect(true);}}>Recover from cloud</Button>
        <Button type="text" block disabled={busy} onClick={()=>{setIdentity(undefined);void authClient().signOut();}}>Back to sign in</Button>
      </>:<>
        <h2>{signup?'Create your account':'Sign in'}</h2><p>{signup?'Create an account to connect your ledger.':'Sign in to unlock your business records.'}</p>
        {!online&&<Alert type="info" message="Internet is required to sign in." style={{marginBottom:12}}/>}
        {error&&<Alert type="error" showIcon message={error} style={{marginBottom:12}}/>}
        <Form<Fields> layout="vertical" onFinish={login} disabled={!online||busy}>
          {signup&&<Form.Item name="name" label="Name" rules={[{required:true,max:100}]}><Input autoComplete="name"/></Form.Item>}
          <Form.Item name="email" label="Email" rules={[{required:true,type:'email'}]}><Input autoComplete="email"/></Form.Item>
          <Form.Item name="password" label="Password" rules={[{required:true,min:8}]}><Input.Password autoComplete={signup?'new-password':'current-password'}/></Form.Item>
          <Button type="primary" htmlType="submit" block loading={busy}>{signup?'Create account':'Sign in'}</Button>
        </Form>
        <Button type="link" block disabled={busy} onClick={()=>{setSignup(!signup);setError('');}}>{signup?'Already registered? Sign in':'Create an account'}</Button>
        {!signup&&<Button type="link" block disabled={busy} onClick={()=>setRecoverPassword(true)}>Forgot password?</Button>}
      </>}
    </Card>}
  </div></ConfigProvider>;
}
