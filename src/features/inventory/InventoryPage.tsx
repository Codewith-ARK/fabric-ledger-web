import { Alert, App, Button, Card, Result, Space, Spin, Tabs } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePreferences } from '../../app/preferencesContext';
import { ROUTES } from '../../app/navigation';
import { PageHeading } from '../../shared/PageHeading';
import { inventoryService } from '../../infrastructure/repositories/inventoryRepository';
import { useInventory } from './application/useInventory';
import { InventoryEditor, type Editor } from './components/InventoryEditor';
import { StockList } from './components/StockList';
import { TemplateList } from './components/TemplateList';
import { MovementList } from './components/MovementList';

export function InventoryPage() {
  const data = useInventory();
  const preferences = usePreferences();
  const navigate = useNavigate();
  const { message } = App.useApp();
  const [editor, setEditor] = useState<Editor>();
  const [pending, setPending] = useState<string>();
  const busy = useRef(false);
  async function setActive(kind: 'stock' | 'template', id: string, active: boolean) {
    if (busy.current) return;
    busy.current = true;
    setPending(id);
    try {
      if (kind === 'stock') await inventoryService.setStockActive(id, active);
      else await inventoryService.setTemplateActive(id, active);
      void message.success(active ? 'Restored.' : 'Archived.');
    } catch (cause) { void message.error(cause instanceof Error ? cause.message : 'Unable to update record.'); }
    finally { busy.current = false; setPending(undefined); }
  }
  if (!preferences) return <Result status="info" title="Set up your business" subTitle="Choose a measurement unit before entering fabric stock." extra={<Button type="primary" onClick={() => navigate(ROUTES.preferences)}>Open preferences</Button>} />;
  if (!data) return <Spin />;
  if (data.status === 'error') return <Result status="error" title="Unable to load inventory" subTitle="Your records have not been reset." extra={<Button onClick={() => window.location.reload()}>Retry</Button>} />;
  const unit = preferences.measurementUnit;
  const negativeCount = data.rows.filter(row => row.balanceUm < 0).length;
  const hasActiveStock = data.rows.some(row => row.isActive);
  return <Space direction="vertical" size="large" className="full-width">
    <PageHeading title="Inventory" description="Manage fabric stock and fixed-length article templates." />
    {negativeCount > 0 && <Alert type="warning" showIcon message={negativeCount + ' stock item(s) have negative balances.'} description="Negative inventory is allowed. Record incoming stock or an adjustment when appropriate." />}
    <Card><Tabs items={[
      { key: 'stock', label: 'Stock', children: <Space direction="vertical" className="full-width" size="middle"><Button type="primary" icon={<PlusOutlined />} onClick={() => setEditor({ kind: 'stock-create', id: crypto.randomUUID(), unit })}>New stock</Button><StockList rows={data.rows} unit={unit} open={setEditor} setActive={(id, active) => { void setActive('stock', id, active); }} pending={pending} /></Space> },
      { key: 'templates', label: 'Templates', children: <Space direction="vertical" className="full-width" size="middle"><Button type="primary" icon={<PlusOutlined />} disabled={!hasActiveStock} onClick={() => setEditor({ kind: 'template-create', id: crypto.randomUUID(), unit })}>New template</Button>{!hasActiveStock && <Alert type="info" showIcon message="Create or restore fabric stock first." />}<TemplateList templates={data.templates} rows={data.rows} unit={unit} open={setEditor} setActive={(id, active) => { void setActive('template', id, active); }} pending={pending} /></Space> },
      { key: 'movements', label: 'Movements', children: <MovementList movements={data.movements} rows={data.rows} unit={unit} timezone={preferences.timezone} /> },
    ]} /></Card>
    {editor && <InventoryEditor editor={editor} items={data.rows} onClose={() => setEditor(undefined)} onSaved={() => { setEditor(undefined); void message.success('Saved on this device.'); }} />}
  </Space>;
}
