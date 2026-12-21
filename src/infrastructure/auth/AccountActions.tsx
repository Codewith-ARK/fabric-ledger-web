import { Alert, App, Button } from 'antd';
import { useLiveQuery } from 'dexie-react-hooks';
import { useState,useSyncExternalStore } from 'react';
import { db } from '../database/database';
import { authClient } from './client';
import { syncStatus,syncDetail,subscribeSync,retrySync } from '../sync/engine';
import { isBusy } from '../../core/activity';
export function AccountActions(){
  const state=useLiveQuery(()=>db.syncState.get('local'),[]);
  const status=useSyncExternalStore(subscribeSync,syncStatus,()=> 'idle' as const);
  const {modal,message}=App.useApp();const [busy,setBusy]=useState(false);
  async function logout(){
    if(isBusy())throw Error('Save or close open forms first.');
    setBusy(true);
    try{
      // Lock first; retain every pending operation. Never expose the prior account to another user.
      await db.syncState.update('local',{unlocked:false});
      if(navigator.onLine)await authClient().signOut().catch(()=>undefined);
    }catch{void message.error('Unable to lock the account.');}finally{setBusy(false);}
  }
  return <div style={{marginTop:16,display:'grid',gap:10}}>
    {state&&<span className="field-hint">{state.email}</span>}
    {status==='attention'&&<Alert type="warning" showIcon message={syncDetail()} action={<Button size="small" onClick={retrySync}>Retry</Button>}/>}
    {status==='auth'&&<Alert type="warning" showIcon message="Sign in again to sync your changes." action={<Button size="small" onClick={()=>{void logout();}}>Sign in again</Button>}/>}
    <Button danger loading={busy} onClick={()=>modal.confirm({title:'Sign out?',content:'Pending records stay on this device and will sync when you sign in again.',okText:'Sign out',onOk:logout})}>Sign out</Button>
  </div>;
}
