import { Alert, Button, Form, Input } from 'antd';
import { useState } from 'react';
import { authClient } from './client';
export function PasswordRecovery({token,online,onBack}:{token:string|null;online:boolean;onBack:()=>void}) {
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[sent,setSent]=useState(false);
  async function submit(values:{email?:string;password?:string}) {
    if(!online||busy)return;
    setBusy(true);setError('');
    try {
      const result=token ? await authClient().resetPassword({token,newPassword:values.password??''}) : await authClient().requestPasswordReset({email:values.email??'',redirectTo:window.location.origin+'/?reset=1'});
      if(result.error)throw Error(result.error.message??'Could not complete password recovery.');
      setSent(true);
    }catch(cause){setError(cause instanceof Error?cause.message:'Could not complete password recovery.');}
    finally{setBusy(false);}
  }
  return <><h2>{token?'Choose a new password':'Reset your password'}</h2>
    {error&&<Alert type="error" showIcon message={error} style={{marginBottom:12}}/>}
    {sent?<Alert type="success" message={token?'Password updated. Sign in again.':'If the account exists, a reset link will be sent.'}/>:<Form className="auth-form" layout="vertical" onFinish={submit} disabled={!online||busy}>
      {token?<Form.Item name="password" label="New password" rules={[{required:true,min:8}]}><Input.Password autoComplete="new-password"/></Form.Item>:<Form.Item name="email" label="Email" rules={[{required:true,type:'email'}]}><Input autoComplete="email"/></Form.Item>}
      <Button type="primary" htmlType="submit" size="large" loading={busy} block>{token?'Update password':'Send reset link'}</Button>
    </Form>}
    <div className="auth-switch"><Button type="link" disabled={busy} onClick={onBack}>Back to sign in</Button></div>
  </>;
}
