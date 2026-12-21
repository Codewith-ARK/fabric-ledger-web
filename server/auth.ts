import { createRemoteJWKSet, jwtVerify } from 'jose';
let keys: ReturnType<typeof createRemoteJWKSet> | undefined;
export async function authenticate(request: Request): Promise<string | undefined> {
  const header=request.headers.get('authorization');
  if(!header?.startsWith('Bearer ')) return;
  const url=process.env.NEON_AUTH_JWKS_URL, base=process.env.NEON_AUTH_BASE_URL;
  if(!url || !base) throw Error('Neon Auth must be enabled for this branch.');
  keys ??= createRemoteJWKSet(new URL(url));
  try {
    const {payload}=await jwtVerify(header.slice(7),keys,{issuer:new URL(base).origin,algorithms:['EdDSA'],requiredClaims:['sub','exp']});
    return typeof payload.sub==='string' && payload.sub.length<=200 ? payload.sub : undefined;
  } catch { return; }
}
