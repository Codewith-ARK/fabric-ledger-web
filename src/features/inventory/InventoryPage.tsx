import { Alert, App, Button, Card, Input, Result, Segmented, Spin, Tabs } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { usePreferences } from '../../app/preferencesContext';
import { ROUTES } from '../../app/navigation';
import { PageHeading } from '../../shared/PageHeading';
import { inventoryService } from '../../infrastructure/repositories/inventoryRepository';
import { useInventory } from './application/useInventory';
import { filterStock, filterTemplates, type StockStatus, type TemplateStatus } from './domain/listFilters';
import { InventoryEditor, type Editor } from './components/InventoryEditor';
import { StockList } from './components/StockList';
import { TemplateList } from './components/TemplateList';
import { MovementList } from './components/MovementList';

function TabLabel({ label, count }: { label: string; count: number ;}) {
  return <span className="tab-label"><span>{label}</span><span className="tab-count" aria-hidden="true">{count}</span></span>;
}
export function InventoryPage() {
  const data = useInventory(), preferences = usePreferences(), navigate = useNavigate();
  const { message } = App.useApp();
  const [params, setParams] = useSearchParams();
  const [stockSearch, setStockSearch] = useState(''), [templateSearch, setTemplateSearch] = useState('');
  const [templateStatus, setTemplateStatus] = useState<TemplateStatus>('active');
  const [editor, setEditor] = useState<Editor>(), [pending, setPending] = useState<string>();
  const busy = useRef(false);
  const rawTab = params.get('tab'), tab = rawTab === 'templates' || rawTab === 'movements' ? rawTab : 'stock';
  const rawStatus = params.get('status');
  const stockStatus: StockStatus = rawStatus === 'negative' || rawStatus === 'archived' || rawStatus === 'all' ? rawStatus : 'active';
  const focusedStock = params.get('stock'), setup = params.get('setup') === '1', create = params.get('create');
  const hasActiveStock = data?.status === 'ready' && data.rows.some(row => row.isActive);
  // Deep links from Dashboard and Quick sale reuse the same inventory editor.
  useEffect(() => {
    if (!preferences || data?.status !== 'ready' || !create) return;
    if (create === 'stock' || (create === 'template' && hasActiveStock)) {
      setEditor({ kind: create === 'stock' ? 'stock-create' : 'template-create', id: crypto.randomUUID(), unit: preferences.measurementUnit });
    }
    setParams(old => { const next = new URLSearchParams(old); next.delete('create'); return next; }, { replace: true });
  }, [create, preferences, data?.status, hasActiveStock, setParams]);
  function setQuery(values: Record<string, string | null>) { setParams(old => { const next = new URLSearchParams(old); for (const [key, value] of Object.entries(values)) { if (value === null) next.delete(key); else next.set(key, value); } return next; }, { replace: true }); }
  async function setActive(kind: 'stock' | 'template', id: string, active: boolean) {
    if (busy.current) return; busy.current = true; setPending(id);
    try { if (kind === 'stock') await inventoryService.setStockActive(id, active); else await inventoryService.setTemplateActive(id, active); void message.success(active ? 'Restored.' : 'Archived.'); }
    catch (cause) { void message.error(cause instanceof Error ? cause.message : 'Could not update this item.'); }
    finally { busy.current = false; setPending(undefined); }
  }
  if (!preferences) return <Result status="info" title="Set up your business" subTitle="Choose your business name and fabric unit first." extra={<Button type="primary" onClick={() => navigate(ROUTES.preferences + '?setup=1')}>Open Profile</Button>} />;
  if (!data) return <div className="page-loading"><Spin size="large" /><span>Loading inventory…</span></div>;
  if (data.status === 'error') return <Result status="error" title="Could not load inventory" subTitle="Your records have not been reset." extra={<Button onClick={() => window.location.reload()}>Retry</Button>} />;
  const unit = preferences.measurementUnit;
  const hasTemplate = data.templates.some(t => t.isActive && data.rows.some(r => r.isActive && r.id === t.inventoryItemId));
  function newFabric() { setEditor({ kind: 'stock-create', id: crypto.randomUUID(), unit }); }
  function newArticle() { setEditor({ kind: 'template-create', id: crypto.randomUUID(), unit }); }
  return <div className="page-stack inventory-page">
    <PageHeading title="Inventory" description="Manage your fabric, articles and stock history." />
    {setup && <Alert type="info" showIcon message={!hasActiveStock ? 'Add your first fabric stock' : hasTemplate ? 'Ready to record your first sale' : 'Your fabric is ready. Add articles if you sell fixed-length pieces.'} action={hasActiveStock ? <div className="setup-actions">{!hasTemplate && tab !== 'templates' && <Button onClick={() => setQuery({ tab: 'templates', stock: null })}>Configure articles</Button>}<Button type="primary" onClick={() => navigate(ROUTES.sales + '?new=1' + (!hasTemplate ? '&mode=fabric' : ''))}>Record sale</Button></div> : undefined} />}
    <Card className="surface-card inventory-card">
      <Tabs className="inventory-tabs" activeKey={tab} onChange={key => setQuery({ tab: key, stock: null })} items={[
        {          
key: 'stock', label: <TabLabel label="Stock" count={data.rows.length} />, children: <div className="tab-panel">
            <div className="section-toolbar"><div className="section-toolbar-copy"><strong>Fabric stock</strong><span>See how much fabric you have.</span></div><Button type="primary" icon={<PlusOutlined />} onClick={newFabric}>New fabric</Button></div>
            <div className="ledger-filters"><Input allowClear placeholder="Search fabric" aria-label="Search fabric stock" value={stockSearch} onChange={e => setStockSearch(e.target.value)} /><Segmented<StockStatus> block aria-label="Stock status" value={stockStatus} options={[{ label: 'Active', value: 'active' }, { label: 'Negative', value: 'negative' }, { label: 'Archived', value: 'archived' }, { label: 'All', value: 'all' }]} onChange={value => setQuery({ status: value, stock: null })} />{focusedStock && <Button onClick={() => setQuery({ stock: null })}>Show all matching stock</Button>}</div>
            <StockList rows={filterStock(data.rows, stockSearch, stockStatus, focusedStock)} unit={unit} open={setEditor} onHistory={id => setQuery({ tab: 'movements', stock: id })} setActive={(id, active) => { void setActive('stock', id, active); }} pending={pending} />
          </div>        
},
        {          
key: 'templates', label: <TabLabel label="Articles" count={data.templates.length} />, children: <div className="tab-panel">
            <div className="section-toolbar"><div className="section-toolbar-copy"><strong>Articles</strong><span>Save the usual fabric length for each piece.</span></div><Button type="primary" icon={<PlusOutlined />} disabled={!hasActiveStock} onClick={newArticle}>New article</Button></div>
            {!hasActiveStock && <Alert type="info" showIcon message="Add or restore fabric first." />}
            <div className="ledger-filters"><Input allowClear placeholder="Search articles or fabric" aria-label="Search articles" value={templateSearch} onChange={e => setTemplateSearch(e.target.value)} /><Segmented<TemplateStatus> block aria-label="Article status" value={templateStatus} options={[{ label: 'Active', value: 'active' }, { label: 'Archived', value: 'archived' }, { label: 'All', value: 'all' }]} onChange={setTemplateStatus} /></div>
            <TemplateList templates={filterTemplates(data.templates, data.rows, templateSearch, templateStatus)} rows={data.rows} unit={unit} open={setEditor} setActive={(id, active) => { void setActive('template', id, active); }} pending={pending} />
          </div>        
},
        { key: 'movements', label: <TabLabel label="Stock history" count={data.movements.length} />, children: <div className="tab-panel"><div className="section-toolbar"><div className="section-toolbar-copy"><strong>Stock history</strong><span>All stock changes, newest first.</span></div></div><MovementList key={focusedStock ?? 'all'} initialStock={focusedStock ?? undefined} movements={data.movements} rows={data.rows} unit={unit} timezone={preferences.timezone} /></div> },
      ]} />
    </Card>
    {editor && <InventoryEditor editor={editor} items={data.rows} onClose={() => setEditor(undefined)} onSaved={() => { if (editor.kind === 'stock-create') { setStockSearch(''); setQuery({ tab: 'stock', status: 'active', stock: null }); } if (editor.kind === 'template-create') { setTemplateSearch(''); setTemplateStatus('active'); setQuery({ tab: 'templates' }); } setEditor(undefined); void message.success('Saved on this device.'); }} />}
  </div>;
}
