import { db } from '../database/database';
import { localBackup, replaceInsideTransaction } from '../repositories/backupRepository';
import { createBackupService } from '../../features/backup/backupService';
import { defaultDashboardPreferences,normalizeDashboardPreferences } from '../../features/dashboard/domain/dashboardPreferences';
import { cloudPost, type getIdentity } from '../auth/client';
import { parseBackup } from '../../features/backup/validation';
import { dashboardSchema } from './protocol';
export async function initializeAccount(identity: NonNullable<Awaited<ReturnType<typeof getIdentity>>>, recover=false) {
  let state=await db.syncState.get('local');
  if(state && state.ownerId!==identity.id) throw Error('This browser contains another account’s records. Use a separate browser profile.');
  if(state?.initialized) {
    await db.syncState.update('local',{unlocked:true,email:identity.email});
    return;
  }
  if(!state) {
    let dashboard=defaultDashboardPreferences();
    try { const saved=localStorage.getItem('fabric-ledger:dashboard-display:v1'); if(saved) dashboard=normalizeDashboardPreferences(JSON.parse(saved)); } catch { /* use defaults */ }
    state={id:'local',ownerId:identity.id,email:identity.email,deviceId:crypto.randomUUID(),initialized:false,unlocked:false,queued:0,acknowledged:0,dashboard};
    // Persist identity before uploading; retry after lost response must reuse device ID.
    await db.syncState.add(state);
  }
  const backup=await createBackupService(localBackup).exportBackup();
  if(recover&&Object.values(backup.data).some(rows=>rows.length))throw Error('Recover only onto an empty ledger. Export this device’s records first.');
  const result=await cloudPost('/api/v1/bootstrap',{deviceId:state.deviceId,backup,dashboard:state.dashboard,recover},identity.token);
  if(recover){
    const restored=parseBackup(result.backup);
    const dashboard=dashboardSchema.parse(result.dashboard);
    await db.transaction('rw',db.tables,async()=>{
      await replaceInsideTransaction(db,restored.data);
      await db.syncState.update('local',{initialized:true,unlocked:true,queued:result.sequence,acknowledged:result.sequence,dashboard});
    });
    return;
  }
  if(result.sequence!==0) throw Error('Cloud records already exist. Local records have not been replaced.');
  await db.syncState.update('local',{initialized:true,unlocked:true});
}
