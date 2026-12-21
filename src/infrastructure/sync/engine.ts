import { db } from '../database/database';
import { cloudPost,CloudError,getIdentity } from '../auth/client';
import { SYNC_BATCH_SIZE } from './protocol';
import { SYNC_EVENT } from './queue';
export type SyncStatus = 'idle'|'saving'|'pending'|'attention'|'auth';
let status: SyncStatus='idle';
let detail='';
const listeners=new Set<()=>void>();
export const syncStatus=()=>status;
export const syncDetail=()=>detail;
export function subscribeSync(listener:()=>void){listeners.add(listener);return()=>{listeners.delete(listener);};}
function report(value:SyncStatus,message=''){status=value;detail=message;for(const listener of listeners)listener();}
let running=false;
let timer: ReturnType<typeof setTimeout>|undefined;
let failures=0;
let enabled=false;
let requested=false;
let blocked=false;
let tokenCache:{id:string;token:string;until:number}|undefined;
function schedule(delay=1000){if(!enabled||blocked)return;if(timer)clearTimeout(timer);timer=setTimeout(()=>{timer=undefined;void flush();},delay);}
async function flush(){
  if(!enabled||blocked)return;
  if(running){requested=true;return;}
  if(!navigator.onLine){report('pending');return;}
  running=true;requested=false;
  try{
    let state=await db.syncState.get('local');
    if(!state?.initialized||!state.unlocked)return;
    // No pending changes: no session request, API request, or database wake-up.
    if(state.queued===state.acknowledged){report('idle');failures=0;return;}
    report('saving');
    if(!tokenCache||tokenCache.until<Date.now()||tokenCache.id!==state.ownerId){
      const identity=await getIdentity();
      if(!identity||identity.id!==state.ownerId){blocked=true;report('auth','Sign in again to back up pending changes.');return;}
      tokenCache={id:identity.id,token:identity.token,until:Date.now()+60_000};
    }
    while(enabled&&navigator.onLine){
      state=await db.syncState.get('local');
      if(!state?.unlocked||state.ownerId!==tokenCache.id)return;
      const operations=await db.outbox.orderBy('seq').limit(SYNC_BATCH_SIZE).toArray();
      if(!operations.length){if(state.queued!==state.acknowledged)throw new CloudError('A pending change is missing. Keep your local records and contact support.',409);report('idle');failures=0;return;}
      // Large, explicit backup restores are sent alone. Ordinary commands stay bounded.
      const restore=operations.findIndex(op=>op.command.kind==='backup.restore');
      const batch=restore===0?operations.slice(0,1):restore>0?operations.slice(0,restore):operations;
      if(batch[0]!.seq!==state.acknowledged+1)throw new CloudError('A pending change is missing.',409);
      const result=await cloudPost('/api/v1/sync/push',{deviceId:state.deviceId,operations:batch},tokenCache.token);
      if(result.sequence!==batch.at(-1)!.seq)throw new CloudError('Cloud and device sequence differ. Local records are retained.',409);
      await db.transaction('rw',db.syncState,db.outbox,async()=>{
        const current=await db.syncState.get('local');
        if(!current||current.deviceId!==state!.deviceId)throw Error('Account changed during sync.');
        await db.outbox.where('seq').belowOrEqual(result.sequence).delete();
        await db.syncState.update('local',{acknowledged:Math.max(current.acknowledged,result.sequence)});
      });
      failures=0;
      // Refresh short-lived credentials before a long queue continues.
      if(tokenCache.until<Date.now()){requested=true;return;}
    }
    report('pending');
  }catch(error){
    if(error instanceof CloudError && error.status===401){tokenCache=undefined;if(failures===0){failures++;schedule(1500);}else{blocked=true;report('auth','Sign in again to sync your changes.');}}
    else if(error instanceof CloudError && [400,403,409,413].includes(error.status)){blocked=true;report('attention',error.message);}
    else{failures++;report(failures>=3?'attention':'pending',failures>=3?'Cloud sync is temporarily unavailable. Your records are still on this device.':'');if(failures<=4)schedule(Math.min(60_000,2000*2**failures));}
  }finally{running=false;if(requested&&!blocked)schedule(1000);}
}
export function requestSync(){schedule();}
export function retrySync(){blocked=false;failures=0;tokenCache=undefined;schedule(0);}
export function startSync(){
  enabled=true;blocked=false;
  const wake=()=>{if(!blocked){failures=0;schedule();}};
  const visible=()=>{if(document.visibilityState==='visible')wake();};
  window.addEventListener(SYNC_EVENT,wake);window.addEventListener('online',wake);document.addEventListener('visibilitychange',visible);
  schedule(0);
  return()=>{enabled=false;tokenCache=undefined;if(timer)clearTimeout(timer);window.removeEventListener(SYNC_EVENT,wake);window.removeEventListener('online',wake);document.removeEventListener('visibilitychange',visible);};
}
