// Explicit operator action only. Never imported by Vite, Functions or CI.
import { readFile } from 'node:fs/promises';
import { Client } from 'pg';
const url = process.env.DATABASE_URL_UNPOOLED;
if (!url) throw new Error('Set DATABASE_URL_UNPOOLED in .env.local or the terminal environment.');
if (!process.argv.includes('--apply')) throw new Error('Review server/database/migrations/0001_initial.sql, then run npm run db:migrate -- --apply.');
const client = new Client({ connectionString: url, connectionTimeoutMillis: 10000 });
try {
  await client.connect();
  await client.query(await readFile(new URL('../server/database/migrations/0001_initial.sql', import.meta.url), 'utf8'));
  console.log('Fabric Ledger initial schema applied.');
} finally { await client.end(); }
