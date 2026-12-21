import { defineConfig } from 'drizzle-kit';
// Schema generation is offline. Deployment of SQL is deliberately manual.
export default defineConfig({ dialect:'postgresql',schema:'./server/database/schema.ts',out:'./server/database/generated',dbCredentials:{url:process.env.DATABASE_URL_UNPOOLED??''},schemaFilter:['fabric'] });
