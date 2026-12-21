import { createAuthClient } from '@neon/auth';
import type { DashboardPreferences } from '../../features/dashboard/domain/dashboardPreferences';
const url = import.meta.env.VITE_NEON_AUTH_URL as string | undefined;
const apiUrl = import.meta.env.VITE_API_BASE_URL as string | undefined;
export const configured = !!url && !!apiUrl;
let client: ReturnType<typeof createAuthClient> | undefined;
export function authClient() {
  if (!url) throw Error('VITE_NEON_AUTH_URL is missing.');
  return client ??= createAuthClient(url);
}
export class CloudError extends Error { constructor(message: string, public status: number) { super(message); } }
export async function getIdentity() {
  const {data,error}=await authClient().getSession();
  if(error) throw Error('Could not verify the session.');
  if(!data?.user?.id || !data.session?.token) return undefined;
  return {id:data.user.id,email:data.user.email,token:data.session.token};
}
export async function cloudPost(path: string,body: unknown,token: string): Promise<{sequence:number;backup?:unknown;dashboard?:DashboardPreferences}> {
  if(!apiUrl) throw Error('VITE_API_BASE_URL is missing.');
  const response=await fetch(apiUrl.replace(/\/$/,'')+path,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},body:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(60_000)});
  const result=await response.json().catch(()=>null) as {sequence?:number;error?:string;backup?:unknown;dashboard?:DashboardPreferences}|null;
  if(!response.ok) throw new CloudError(result?.error??'Cloud service unavailable.',response.status);
  if(!Number.isSafeInteger(result?.sequence) || result!.sequence!<0) throw Error('Invalid synchronization confirmation.');
  return {sequence:result!.sequence!,backup:result?.backup,dashboard:result?.dashboard};
}
