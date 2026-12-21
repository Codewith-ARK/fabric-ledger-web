import { ZodError } from 'zod';
import { authenticate } from '../server/auth';
import { bootstrap,push,SyncConflict } from '../server/sync';
import { MAX_REQUEST_BYTES } from '../src/infrastructure/sync/protocol';
// Only two authenticated endpoints. No scheduler, health probe, polling or public SQL access.
export default {
  async fetch(request: Request): Promise<Response> {
    const origin=request.headers.get('origin');
    const allowed=(process.env.ALLOWED_ORIGINS??'').split(',').map(s=>s.trim());
    const headers=new Headers({'Cache-Control':'no-store','Vary':'Origin','Access-Control-Allow-Headers':'authorization, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Max-Age':'600'});
    if(origin && !allowed.includes(origin)) return new Response(null,{status:403,headers});
    if(origin) headers.set('Access-Control-Allow-Origin',origin);
    const reply=(body:unknown,status=200)=>Response.json(body,{status,headers});
    if(request.method==='OPTIONS') return new Response(null,{status:204,headers});
    const path=new URL(request.url).pathname.replace(/\/$/,'');
    if(request.method!=='POST' || !['/api/v1/bootstrap','/api/v1/sync/push'].includes(path)) return reply({error:'Not found'},404);
    try {
      const owner=await authenticate(request);
      if(!owner) return reply({error:'Sign in again to synchronize.'},401);
      const length=Number(request.headers.get('content-length')??0);
      if(length>MAX_REQUEST_BYTES) return reply({error:'Import is too large.'},413);
      // Enforce size even if content-length is absent or incorrect.
      const reader=request.body?.getReader();
      if(!reader) return reply({error:'Missing body'},400);
      let size=0; const chunks:Uint8Array[]=[];
      for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_REQUEST_BYTES){await reader.cancel();return reply({error:'Import is too large.'},413);}chunks.push(value);}
      const input=JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown;
      return reply(path.endsWith('/bootstrap')?await bootstrap(owner,input):await push(owner,input));
    } catch(error) {
      if(error instanceof SyncConflict) return reply({error:error.message},409);
      if(error instanceof ZodError || error instanceof SyntaxError) return reply({error:'Invalid request.'},400);
      // Do not log tokens, connection strings, or request data.
      console.error('Fabric Ledger API failed',error instanceof Error?error.name:'UnknownError');
      return reply({error:'Cloud service unavailable. Local records are safe.'},503);
    }
  }
};
