import { Alert, Button } from 'antd';
import { useSyncExternalStore } from 'react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '../../app/navigation';
import { subscribeSync, syncStatus, syncDetail } from './engine';
export function SyncProblem(){
  const status=useSyncExternalStore(subscribeSync,syncStatus,()=> 'idle' as const);
  const navigate=useNavigate();
  if(status!=='attention'&&status!=='auth')return null;
  return <Alert className="page-notice" type="warning" showIcon message={syncDetail()||'Some records have not synced yet.'} action={<Button size="small" onClick={()=>navigate(ROUTES.preferences)}>Profile</Button>}/>;
}
