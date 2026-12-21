import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';
function createDatabase() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is missing');
  const pool = new Pool({ connectionString: url, max: 2, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 10_000, allowExitOnIdle: true });
  pool.on('error', () => console.error('Idle database connection closed.'));
  return drizzle(pool, { schema });
}
let database: ReturnType<typeof createDatabase> | undefined;
export function getDatabase() { return database ??= createDatabase(); }
export type DatabaseTransaction = Parameters<Parameters<ReturnType<typeof createDatabase>['transaction']>[0]>[0];
