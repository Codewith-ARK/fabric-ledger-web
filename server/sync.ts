import { and, eq, sql, inArray } from 'drizzle-orm';
import { createHash } from 'node:crypto';
import { businesses, processedOperations } from './database/schema';
import { getDatabase, type DatabaseTransaction } from './database/connection';
import { repositories, replaceSnapshot, readSnapshot } from './database/repositories';
import { createInventoryService } from '../src/features/inventory/application/inventoryService';
import { createSalesService } from '../src/features/sales/application/salesService';
import { parseBackup } from '../src/features/backup/validation';
import { bootstrapSchema, operationClock, pushSchema, type Operation } from '../src/infrastructure/sync/protocol';
export class SyncConflict extends Error {}
async function ownerScope(tx: DatabaseTransaction, ownerId: string) {
  await tx.execute(sql`select set_config('fabric.owner_id', ${ownerId}, true)`);
}
async function businessScope(tx: DatabaseTransaction, businessId: string) {
  await tx.execute(sql`select set_config('fabric.business_id', ${businessId}, true)`);
}
export async function bootstrap(ownerId: string, input: unknown) {
  const {deviceId,backup,dashboard,recover,automatic}=bootstrapSchema.parse(input);
  return getDatabase().transaction(async tx => {
    await ownerScope(tx,ownerId);
    // Owner uniqueness serializes initial claims. Existing business is never overwritten.
    const existing=(await tx.select().from(businesses).where(eq(businesses.ownerId,ownerId)).for('update'))[0];
    const parsed=parseBackup(backup);
    const empty = Object.values(parsed.data).every(rows => rows.length === 0);
    // Automatic initialization uses an empty local ledger. Never overwrite legacy data.
    if (automatic && !empty) throw new SyncConflict('Existing local records must be migrated explicitly.');
    const initialDigest=createHash('sha256').update(JSON.stringify({data:parsed.data,dashboard})).digest('hex');
    if(existing) {
      if(recover || automatic) {
        if(!empty) throw new SyncConflict('Recover only onto an empty ledger. Export the records on this device first.');
        await businessScope(tx,existing.id);
        const data=await readSnapshot(tx,existing.id);
        const recovered=parseBackup({format:'fabric-ledger',version:2,exportedAt:new Date().toISOString(),data});
        await tx.update(businesses).set({deviceId}).where(eq(businesses.id,existing.id));
        return {sequence:existing.sequence,backup:recovered,dashboard:existing.dashboard};
      }
      if(existing.deviceId!==deviceId) throw new SyncConflict('This account is already connected to a primary device. Recover from cloud on an empty device if needed.');
      if(existing.initialDigest!==initialDigest || existing.sequence!==0) throw new SyncConflict('The original import differs from the local records. Export a backup before requesting support.');
      return {sequence:existing.sequence};
    }
    if(recover && !automatic) throw new SyncConflict('There are no cloud records for this account yet.');
    const businessId=crypto.randomUUID();
    await tx.insert(businesses).values({id:businessId,ownerId,deviceId,dashboard,initialDigest});
    await businessScope(tx,businessId);
    if (!empty) await replaceSnapshot(tx,businessId,parsed.data);
    return automatic ? {sequence:0,backup:parsed,dashboard} : {sequence:0};
  });
}
async function execute(tx: DatabaseTransaction,businessId: string,op: Operation) {
  const {uuid,now}=operationClock(op);
  const repo=repositories(tx,businessId);
  const inventory=createInventoryService(repo.inventory,uuid,now), sales=createSalesService(repo.sales,uuid,now);
  const command=op.command;
  switch(command.kind) {
    case 'stock.create': return inventory.createStock(command.input);
    case 'stock.rename': return inventory.renameStock(command.id,command.name);
    case 'stock.active': return inventory.setStockActive(command.id,command.active);
    case 'stock.move': return inventory.recordMovement(command.input);
    case 'article.save': return inventory.saveTemplate(command.input);
    case 'article.active': return inventory.setTemplateActive(command.id,command.active);
    case 'sale.create': await sales.recordSale(command.identity,command.draft); return;
    case 'sale.edit': await sales.editSale(command.identity,command.draft); return;
    case 'sale.cancel': await sales.cancelSale(command.identity); return;
    case 'preferences.save': return repo.savePreferences(command.value);
    case 'dashboard.save': await tx.update(businesses).set({dashboard:command.value}).where(eq(businesses.id,businessId)); return;
    case 'backup.restore': return replaceSnapshot(tx,businessId,parseBackup(command.backup).data);
  }
}
const digest = (op: Operation) => createHash('sha256').update(JSON.stringify(op)).digest('hex');
export async function push(ownerId: string,input: unknown) {
  const {deviceId,operations}=pushSchema.parse(input);
  return getDatabase().transaction(async tx => {
    await ownerScope(tx,ownerId);
    const business=(await tx.select().from(businesses).where(eq(businesses.ownerId,ownerId)).for('update'))[0];
    if(!business || business.deviceId!==deviceId) throw new SyncConflict('This device is not authorized to write to this business.');
    await businessScope(tx,business.id);
    let sequence=business.sequence;
    for(let i=1;i<operations.length;i++) if(operations[i]!.seq!==operations[i-1]!.seq+1) throw new SyncConflict('Operations are out of order.');
    const retries=operations.filter(op=>op.seq<=sequence);
    const previous=retries.length?await tx.select().from(processedOperations).where(and(eq(processedOperations.businessId,business.id),inArray(processedOperations.seq,retries.map(op=>op.seq)))):[];
    const saved=new Map(previous.map(row=>[row.seq,row]));
    const committed: typeof processedOperations.$inferInsert[]=[];
    for(const op of operations) {
      if(op.seq<=sequence) {
        const old=saved.get(op.seq);
        if(!old || old.id!==op.id || old.digest!==digest(op)) throw new SyncConflict('A previously synchronized operation does not match.');
        continue;
      }
      if(op.seq!==sequence+1) throw new SyncConflict('An earlier operation is missing.');
      try { await execute(tx,business.id,op); }
      catch(error) { if(error instanceof Error && !('code' in error)) throw new SyncConflict('A local operation could not be applied safely. Export a backup before requesting support.'); throw error; }
      committed.push({businessId:business.id,seq:op.seq,id:op.id,digest:digest(op)});
      sequence=op.seq;
    }
    if(committed.length) {
      await tx.insert(processedOperations).values(committed);
      await tx.update(businesses).set({sequence}).where(eq(businesses.id,business.id));
    }
    return {sequence:operations.at(-1)!.seq};
  });
}
