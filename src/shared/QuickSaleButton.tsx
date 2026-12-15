import { PlusOutlined } from '@ant-design/icons';
import { Button } from 'antd';
import { useSyncExternalStore } from 'react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '../app/navigation';
import { usePreferences } from '../app/preferencesContext';
import { isBusy, subscribe } from '../core/activity';

/** One primary action across all pages; no intermediate action menu. */
export function QuickSaleButton() {
  const preferences = usePreferences();
  const navigate = useNavigate();
  const busy = useSyncExternalStore(subscribe, isBusy, () => false);
  if (!preferences) return null;
  return <Button type="primary" className="quick-sale-button" disabled={busy}
    title={busy ? 'Finish the current form first' : 'Record a new sale'}
    onClick={() => navigate(ROUTES.sales + '?new=1')}>
    <PlusOutlined aria-hidden="true" /><span>New sale</span>
  </Button>;
}
