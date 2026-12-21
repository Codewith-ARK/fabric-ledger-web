import { PlusOutlined } from '@ant-design/icons';
import { Button } from 'antd';
import { useSyncExternalStore } from 'react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '../app/navigation';
import { usePreferences } from '../app/preferencesContext';
import { isBusy, subscribe } from '../core/activity';
import { useInventory } from '../features/inventory/application/useInventory';

/** One primary action across all pages; no intermediate action menu. */
export function QuickSaleButton() {
  const preferences = usePreferences();
  const navigate = useNavigate();
  const inventory = useInventory();
  const ready = inventory?.status === 'ready';
  const busy = useSyncExternalStore(subscribe, isBusy, () => false);
  const hasStock = ready && inventory.rows.some(row => row.isActive);
  const destination = !preferences ? ROUTES.preferences + '?setup=1' : !hasStock ? ROUTES.inventory + '?tab=stock&setup=1' : ROUTES.sales + '?new=1';
  return <Button type="primary" className="quick-sale-button" disabled={busy || (!!preferences && !ready)}
    title={busy ? 'Finish the current form first' : 'Record a new sale'}
    onClick={() => navigate(destination)}>
    <PlusOutlined aria-hidden="true" /><span>New sale</span>
  </Button>;
}
