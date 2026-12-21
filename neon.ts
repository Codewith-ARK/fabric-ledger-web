import { defineConfig } from '@neon/config/v1';
export default defineConfig({ auth:true, functions: { api: { name:'api',source:'./functions/api.ts',env:{ ALLOWED_ORIGINS:{value:process.env.ALLOWED_ORIGINS,required:true} } } } });
