import { Alert, App, Button, Card, Result, Spin, Tabs } from 'antd';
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

function TabLabel({ label, count }: { label: string; count: number }) {
  return <span className="tab-label"><span>{label}</span><span className="tab-count" aria-hidden="true">{count}</span></span>;
}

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
  if (!data) return <div className="page-loading"><Spin size="large" /><span>Loading inventory…</span></div>;
  if (data.status === 'error') return <Result status="error" title="Unable to load inventory" subTitle="Your records have not been reset." extra={<Button onClick={() => window.location.reload()}>Retry</Button>} />;
  const unit = preferences.measurementUnit;
  const negativeCount = data.rows.filter(row => row.balanceUm < 0).length;
  const hasActiveStock = data.rows.some(row => row.isActive);
  return <div className="page-stack">
    <PageHeading title="Inventory" description="Manage fabric stock, fixed-length article templates and stock movements." />
    {negativeCount > 0 && <Alert type="warning" showIcon message={`${negativeCount} stock ${negativeCount === 1 ? 'item has' : 'items have'} a negative balance`} description="Negative inventory is allowed. Record incoming stock or an adjustment when appropriate." />}
    <Card className="surface-card inventory-card">
      <Tabs className="inventory-tabs" items={[
        { key: 'stock', label: <TabLabel label="Stock" count={data.rows.length} />, children: <div className="tab-panel">
          <div className="section-toolbar"><div className="section-toolbar-copy"><strong>Fabric stock</strong><span>Balances update as sales and stock movements are recorded.</span></div><Button type="primary" icon={<PlusOutlined aria-hidden="true" />} onClick={() => setEditor({ kind: 'stock-create', id: crypto.randomUUID(), unit })}>New stock</Button></div>
          <StockList rows={data.rows} unit={unit} open={setEditor} setActive={(id, active) => { void setActive('stock', id, active); }} pending={pending} />
        </div> },
        { key: 'templates', label: <TabLabel label="Templates" count={data.templates.length} />, children: <div className="tab-panel">
          <div className="section-toolbar"><div className="section-toolbar-copy"><strong>Article templates</strong><span>Fixed lengths used when adding articles to a sale.</span></div><Button type="primary" icon={<PlusOutlined aria-hidden="true" />} disabled={!hasActiveStock} onClick={() => setEditor({ kind: 'template-create', id: crypto.randomUUID(), unit })}>New template</Button></div>
          {!hasActiveStock && <Alert className="tab-alert" type="info" showIcon message="Create or restore fabric stock first." />}
          <TemplateList templates={data.templates} rows={data.rows} unit={unit} open={setEditor} setActive={(id, active) => { void setActive('template', id, active); }} pending={pending} />
        </div> },
        { key: 'movements', label: <TabLabel label="Movements" count={data.movements.length} />, children: <div className="tab-panel">
          <div className="section-toolbar"><div className="section-toolbar-copy"><strong>Stock movements</strong><span>Every change to fabric stock, newest first.</span></div></div>
          <MovementList movements={data.movements} rows={data.rows} unit={unit} timezone={preferences.timezone} />
        </div> },
      ]} />
    </Card>
    {editor && <InventoryEditor editor={editor} items={data.rows} onClose={() => setEditor(undefined)} onSaved={() => { setEditor(undefined); void message.success('Saved on this device.'); }} />}
  </div>;
}
