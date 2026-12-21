#!/usr/bin/env python3
"""Apply the cumulative v0.8 overlay to the reviewed v0.6.0 checkout. No network or package installation."""
import argparse, json, pathlib, re, subprocess, sys
from collections import OrderedDict

BASE = '6f3792f752efa760353e95a25fa37ba3a35ee9ba'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('repo', type=pathlib.Path)
parser.add_argument('--check', action='store_true', help='Validate anchors without writing')
args = parser.parse_args()
root = args.repo.resolve()
source = pathlib.Path(__file__).resolve().parent / 'files'
changes = OrderedDict()

def read(path):
    return changes.get(path) if path in changes else (root / path).read_text(encoding='utf-8')

def replace(path, old, new):
    content = read(path)
    if content.count(old) != 1: raise ValueError(f'{path}: expected one anchor: {old[:120]!r}, got {content.count(old)}')
    changes[path] = content.replace(old, new, 1)

def replace_between(path, start, end, new):
    content = read(path)
    if content.count(start) != 1 or content.count(end) != 1: raise ValueError(f'{path}: missing or ambiguous section boundary')
    a, b = content.index(start), content.index(end)
    if a >= b: raise ValueError(f'{path}: section order changed')
    changes[path] = content[:a] + new + content[b:]

try:
    head = subprocess.check_output(['git', '-C', str(root), 'rev-parse', 'HEAD'], text=True, stderr=subprocess.DEVNULL).strip()
    if head != BASE: raise ValueError(f'Checkout must be at reviewed commit {BASE}, found {head}. Do not overwrite a newer version.')
    if subprocess.check_output(['git', '-C', str(root), 'status', '--porcelain', '--untracked-files=no'], text=True).strip(): raise ValueError('Tracked files have uncommitted changes; commit or stash them before upgrading.')
    package = json.loads(read('package.json'))
    if package['version'] != '0.6.0': raise ValueError('Expected version 0.6.0')
    package['version'] = '0.7.0'
    changes['package.json'] = json.dumps(package, indent=2) + '\n'

    # Data router enables route blockers; the existing route tree is unchanged.
    p = 'src/main.tsx'
    replace(p, "import { BrowserRouter } from 'react-router-dom';", "import { createBrowserRouter, RouterProvider } from 'react-router-dom';")
    replace(p, '<BrowserRouter><App /></BrowserRouter>', '<RouterProvider router={router} />')
    replace(p, "const root = document.getElementById('root');", "const router = createBrowserRouter([{ path: '/*', element: <App /> }]);\nconst root = document.getElementById('root');")
    p = 'src/app/App.tsx'
    replace(p, "import { buildTheme } from './theme';", "import { buildTheme } from './theme';\nimport { useVisualViewport } from '../shared/useVisualViewport';")
    replace(p, 'export function App() {', 'export function App() {\n  useVisualViewport();')
    replace(p, "{!preferences && <Alert className=\"page-notice\" type=\"info\" showIcon message=\"Set up your business in Preferences.\" />}", '')
    replace(p, 'import { Alert, App as AntApp,', 'import { App as AntApp,')

    # FAB remains centered on mobile and in sidebar on desktop. Route to setup when required.
    p = 'src/shared/QuickSaleButton.tsx'
    replace(p, "import { isBusy, subscribe } from '../core/activity';", "import { isBusy, subscribe } from '../core/activity';\nimport { useInventory } from '../features/inventory/application/useInventory';")
    replace(p, 'const navigate = useNavigate();', 'const navigate = useNavigate();\n  const inventory = useInventory();\n  const ready = inventory?.status === \'ready\';')
    replace(p, '  if (!preferences) return null;', '''  const hasStock = ready && inventory.rows.some(row => row.isActive);
  const hasTemplate = ready && inventory.templates.some(template => template.isActive && inventory.rows.some(row => row.isActive && row.id === template.inventoryItemId));
  const destination = !preferences ? ROUTES.preferences + '?setup=1' : !hasStock ? ROUTES.inventory + '?tab=stock&setup=1' : !hasTemplate ? ROUTES.inventory + '?tab=templates&setup=1' : ROUTES.sales + '?new=1';''')
    replace(p, 'disabled={busy}', 'disabled={busy || (!!preferences && !ready)}')
    replace(p, 'onClick={() => navigate(ROUTES.sales + \'?new=1\')}', 'onClick={() => navigate(destination)}')

    # Dashboard filters and actionable records.
    p = 'src/features/dashboard/DashboardPage.tsx'
    replace(p, "import { Alert, Button, Card, Tag, Typography }", "import { Alert, Button, Card, Segmented, Tag, Typography }")
    replace(p, 'AppstoreOutlined, HistoryOutlined, InboxOutlined, RocketOutlined, SafetyCertificateOutlined', 'AppstoreOutlined, HistoryOutlined, SafetyCertificateOutlined')
    replace(p, "import { businessDate, filterSales, summarizeSales } from './domain/reporting';", "import { DASHBOARD_PERIODS, periodReport, type DashboardPeriod } from './domain/periods';\nimport { RevenueChart } from './components/RevenueChart';\nimport { SetupGuide } from '../../shared/SetupGuide';")
    replace(p, '  const today = businessDate(now, timezone);\n  const summary = sales?.status === \'ready\' ? summarizeSales(filterSales(sales.rows, today, today, timezone)) : undefined;', "  const [period, setPeriod] = useState<DashboardPeriod>('Today');\n  const report = sales?.status === 'ready' ? periodReport(sales.rows, now, timezone, period) : undefined;\n  const summary = report?.summary;")
    replace_between(p, '    {!preferences && <div className="callout-banner is-accent">', '    <section className="today-panel"', '''    {inventory?.status === 'ready' && <SetupGuide configured={!!preferences} stockReady={inventory.rows.some(row => row.isActive)} templatesReady={inventory.templates.some(t => t.isActive && inventory.rows.some(row => row.isActive && row.id === t.inventoryItemId))} />}
    <Segmented<DashboardPeriod> aria-label="Dashboard period" options={DASHBOARD_PERIODS} value={period} onChange={setPeriod} block />
''')
    replace(p, 'aria-label="Today\'s sales summary"', 'aria-label="Sales summary"')
    replace(p, "Today&apos;s revenue", "{period === 'Today' ? 'Today’s revenue' : 'Revenue · last ' + period}")
    replace(p, '<span>Sales today</span>', '<span>{period === \'Today\' ? \'Sales today\' : \'Sales\'}</span>')
    replace_between(p, '    {preferences && inventory?.status === \'ready\' && activeTemplates === 0', '    {showBackup', '    {report && <RevenueChart points={report.trend} />}\n')
    replace(p, 'navigate(ROUTES.preferences)}>Backup', "navigate(ROUTES.preferences + '#backup')}>Backup")
    replace(p, '<li key={row.sale.id} className="recent-sale-row">', '<li key={row.sale.id}><button type="button" className="recent-sale-row record-link" aria-label={\'View sale \' + row.sale.id.slice(0, 8)} onClick={() => navigate(ROUTES.sales + \'?sale=\' + encodeURIComponent(row.sale.id))}>')
    replace(p, '            </li>;\n          })}', '            </button></li>;\n          })}')
    replace(p, '<li key={row.id}><span>{row.name}</span><strong>{formatLength(row.balanceUm, preferences.measurementUnit)}</strong></li>', '<li key={row.id}><button type="button" className="record-link discrepancy-link" onClick={() => navigate(ROUTES.inventory + \'?tab=stock&status=negative&stock=\' + encodeURIComponent(row.id))}><span>{row.name}</span><strong>{formatLength(row.balanceUm, preferences.measurementUnit)}</strong></button></li>')

    # Inventory search, filters, guided navigation and targeted stock history.
    p = 'src/features/inventory/InventoryPage.tsx'
    replace(p, 'Button, Card, Result, Spin, Tabs', 'Button, Card, Input, Result, Segmented, Spin, Tabs')
    replace(p, "import { useNavigate } from 'react-router-dom';", "import { useNavigate, useSearchParams } from 'react-router-dom';\nimport { filterStock, filterTemplates, type StockStatus, type TemplateStatus } from './domain/listFilters';")
    replace(p, '  const navigate = useNavigate();', '''  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [stockSearch, setStockSearch] = useState('');
  const [templateSearch, setTemplateSearch] = useState('');
  const [templateStatus, setTemplateStatus] = useState<TemplateStatus>('active');
  const rawTab = params.get('tab');
  const tab = rawTab === 'templates' || rawTab === 'movements' ? rawTab : 'stock';
  const rawStatus = params.get('status');
  const stockStatus: StockStatus = rawStatus === 'negative' || rawStatus === 'archived' || rawStatus === 'all' ? rawStatus : 'active';
  const focusedStock = params.get('stock');
  const setup = params.get('setup') === '1';
  function setQuery(values: Record<string, string | null>) {
    setParams(previous => { const next = new URLSearchParams(previous); for (const [key, value] of Object.entries(values)) { if (value === null) next.delete(key); else next.set(key, value); } return next; }, {replace: true});
  }''')
    replace(p, '  return <div className="page-stack">', '''  const hasTemplate = data.templates.some(t => t.isActive && data.rows.some(r => r.isActive && r.id === t.inventoryItemId));
  const visibleStock = filterStock(data.rows, stockSearch, stockStatus, focusedStock);
  const visibleTemplates = filterTemplates(data.templates, data.rows, templateSearch, templateStatus);
  return <div className="page-stack">''')
    replace(p, '    <Card className="surface-card inventory-card">', '''    {setup && <Alert type="info" showIcon message={hasTemplate ? 'Ready to record your first sale' : hasActiveStock ? 'Next: configure your article lengths' : 'Add your first fabric stock'} action={hasTemplate ? <Button type="primary" onClick={() => navigate(ROUTES.sales + '?new=1')}>Record sale</Button> : hasActiveStock && tab !== 'templates' ? <Button onClick={() => setQuery({tab:'templates', stock:null})}>Configure articles</Button> : undefined} />}
    <Card className="surface-card inventory-card">''')
    replace(p, '<Tabs className="inventory-tabs" items={[', '<Tabs className="inventory-tabs" activeKey={tab} onChange={key => setQuery({tab:key, stock:null})} items={[')
    replace(p, '<StockList rows={data.rows}', '''<div className="ledger-filters"><Input allowClear placeholder="Search fabric stock" aria-label="Search fabric stock" value={stockSearch} onChange={e => setStockSearch(e.target.value)} /><Segmented<StockStatus> block aria-label="Stock status" value={stockStatus} options={[{label:'Active',value:'active'},{label:'Negative',value:'negative'},{label:'Archived',value:'archived'},{label:'All',value:'all'}]} onChange={value => setQuery({status:value, stock:null})} />{focusedStock && <Button onClick={() => setQuery({stock:null})}>Show all matching stock</Button>}</div>
          <StockList onHistory={id => setQuery({tab:'movements', stock:id})} rows={visibleStock}''')
    replace(p, '<TemplateList templates={data.templates}', '''<div className="ledger-filters"><Input allowClear placeholder="Search articles or fabric" aria-label="Search article templates" value={templateSearch} onChange={e => setTemplateSearch(e.target.value)} /><Segmented<TemplateStatus> block aria-label="Template status" value={templateStatus} options={[{label:'Active',value:'active'},{label:'Archived',value:'archived'},{label:'All',value:'all'}]} onChange={setTemplateStatus} /></div>
          <TemplateList templates={visibleTemplates}''')
    replace(p, '<MovementList movements={data.movements}', '<MovementList key={focusedStock ?? \'all\'} initialStock={focusedStock ?? undefined} movements={data.movements}')
    replace(p, 'onSaved={() => { setEditor(undefined); void message.success(\'Saved on this device.\'); }}', 'onSaved={() => { if (editor.kind === \'stock-create\') { setStockSearch(\'\'); setQuery({status:\'active\',stock:null}); } if (editor.kind === \'template-create\') { setTemplateSearch(\'\'); setTemplateStatus(\'active\'); } setEditor(undefined); void message.success(\'Saved on this device.\'); }}')
    p = 'src/features/inventory/components/StockList.tsx'
    replace(p, 'pending }: { rows:', 'pending, onHistory }: { onHistory: (id: string) => void; rows:')
    replace(p, '<Typography.Text strong className="entity-name">{item.name}</Typography.Text>', '<Button type="link" className="entity-name record-name" onClick={() => onHistory(item.id)}>{item.name}</Button>')
    replace(p, 'List, Tag, Typography', 'List, Tag')
    p = 'src/features/inventory/components/MovementList.tsx'
    replace(p, 'rows, unit, timezone }: { movements:', 'rows, unit, timezone, initialStock }: { initialStock?: string; movements:')
    replace(p, 'useState<string>();', 'useState<string | undefined>(initialStock);')

    # Sales details and filtered exports.
    p = 'src/features/sales/SalesPage.tsx'
    replace(p, 'EditOutlined, HistoryOutlined, MoreOutlined, ShoppingOutlined', 'DownloadOutlined, EditOutlined, HistoryOutlined, MoreOutlined, ShoppingOutlined')
    replace(p, "import { SaleEditor } from './components/SaleEditor';", "import { SaleEditor } from './components/SaleEditor';\nimport { SaleDetail } from './components/SaleDetail';\nimport { salesCsv } from './domain/exports';\nimport { downloadText } from '../../shared/downloadText';")
    replace(p, "  const creating = new URLSearchParams(location.search).get('new') === '1';", "  const params = new URLSearchParams(location.search);\n  const creating = params.get('new') === '1';\n  const detailId = params.get('sale');")
    replace(p, '  const summary = summarizeSales(rows);', '  const summary = summarizeSales(rows);\n  const detail = sales.rows.find(row => row.sale.id === detailId);')
    replace(p, '<div className="sales-filters">', '''<div className="sales-filters">
        <Button icon={<DownloadOutlined />} disabled={invalidRange || !rows.length} onClick={() => downloadText('\\uFEFF' + salesCsv(rows, unit), `fabric-sales-${today}.csv`, 'text/csv;charset=utf-8')}>Export CSV</Button>''')
    replace(p, '<strong className="sale-amount">{formatMoney(netAmount(row.revision), row.revision.currency)}</strong>', '<button type="button" className="sale-amount record-link" aria-label={\'View sale \' + row.sale.id.slice(0,8)} onClick={() => navigate(ROUTES.sales + \'?sale=\' + encodeURIComponent(row.sale.id))}>{formatMoney(netAmount(row.revision), row.revision.currency)}</button>')
    replace(p, '    {(editing || (creating && available))', '''    {detail && !editing && !creating && <SaleDetail key={detail.sale.id} row={detail} business={preferences.businessName} unit={unit} timezone={preferences.timezone} onClose={() => navigate(ROUTES.sales, {replace:true})} onEdit={() => { setEditing(detail); navigate(ROUTES.sales, {replace:true}); }} />}
    {detailId && !detail && <Alert type="info" message="Sale not found" action={<Button onClick={() => navigate(ROUTES.sales, {replace:true})}>Clear</Button>} />}
    {(editing || (creating && available))''')

    replace(p, 'onClose={closeEditor} onSaved=', 'onClose={closeEditor} onDiscardNavigation={() => setEditing(undefined)} onSaved=')

    # Protect edits and navigate directly to backup section.
    p = 'src/features/inventory/components/InventoryEditor.tsx'
    replace(p, "import { useUpdateGuard } from '../../../shared/useUpdateGuard';", "import { useUpdateGuard } from '../../../shared/useUpdateGuard';\nimport { useUnsavedDraft } from '../../../shared/useUnsavedDraft';")
    replace(p, '  const [saving, setSaving] = useState(false);', '  const [saving, setSaving] = useState(false);\n  const [dirty, setDirty] = useState(false);\n  const guard = useUnsavedDraft(dirty, saving, onClose);')
    replace(p, '      onSaved();', '      guard.release(); setDirty(false); onSaved();')
    replace(p, 'if (!busy.current) onClose();', 'if (!busy.current && guard.allowDiscard()) onClose();')
    replace(p, 'onFinish={submit} disabled={saving}', 'onFinish={submit} onValuesChange={() => setDirty(true)} disabled={saving}')
    p = 'src/features/preferences/PreferencesPage.tsx'
    replace(p, "import { useUpdateGuard } from '../../shared/useUpdateGuard';", "import { useUpdateGuard } from '../../shared/useUpdateGuard';\nimport { useUnsavedDraft } from '../../shared/useUnsavedDraft';\nimport { useLocation, useNavigate } from 'react-router-dom';")
    replace(p, "import { useState } from 'react';", "import { useEffect, useState } from 'react';")
    replace(p, '  const initialValues:', '''  const guard = useUnsavedDraft(dirty, saving);
  const location = useLocation(); const navigate = useNavigate();
  useEffect(() => { if (location.hash === '#backup') document.getElementById('backup')?.scrollIntoView({block:'start'}); }, [location.hash]);
  const initialValues:''')
    replace(p, "setDirty(false); void message.success('Preferences saved on this device.');", "guard.release(); setDirty(false); void message.success('Preferences saved on this device.');")
    # No forced redirect after preferences save: user can continue to setup directly.
    replace(p, '<BackupPanel />', '<div id="backup" className="backup-anchor"><BackupPanel /></div>')
    replace(p, '{dirty && !saving && <span className="unsaved-hint" role="status">Unsaved changes</span>}', '{dirty && !saving && <span className="unsaved-hint" role="status">Unsaved changes</span>}{existing && !dirty && new URLSearchParams(location.search).get(\'setup\') === \'1\' && <Button type="link" onClick={() => navigate(\'/inventory?tab=stock&setup=1\')}>Continue to inventory</Button>}')

    # Keep exact original design rules and cascade; split on original section comments.
    p = 'src/app/styles.css'; css = read(p)
    sections = [
        ('tokens.css', '/* Fabric Ledger design system'), ('base.css', '/* Skip link */'),
        ('shell.css', '/* App shell */'), ('controls.css', '/* Global motion + Ant controls */'),
        ('shared.css', '/* Shared page pieces */'), ('dashboard.css', '/* Dashboard */'),
        ('inventory.css', '/* Inventory */'), ('sales.css', '/* Sales */'),
        ('sheets.css', '/* Modals: bottom sheets'), ('sale-editor.css', '/* Sale editor */'),
        ('preferences.css', '/* Preferences */'), ('responsive.css', '@media (max-width: 519px)'),
        ('accessibility.css', '/* Reduced motion */')]
    starts = [css.index(marker) for _, marker in sections]
    if starts != sorted(starts) or starts[0] != 0: raise ValueError('CSS section ordering changed')
    for index, (name, _) in enumerate(sections): changes['src/app/styles/' + name] = css[starts[index]:starts[index+1] if index+1<len(starts) else len(css)]
    changes[p] = ''.join(f'@import "./styles/{name}";\n' for name, _ in sections) + '@import "./styles/usability.css";\n'

    # Keep the proven offline test, update only the new article input selector.
    p = 'tests/e2e/offline.spec.ts'
    replace(p, "name: 'Quantity 1', exact: true", "name: 'Quantity of Shirt · 3 m · Cotton', exact: true")

    # Overlay new source and the intentionally replaced sale editor.
    for file in sorted(source.rglob('*')):
        if file.is_file():
            path = file.relative_to(source).as_posix()
            if path != 'src/features/sales/components/SaleEditor.tsx' and (root / path).exists(): raise ValueError(f'New path already exists: {path}')
            if path in changes: raise ValueError(f'Duplicate change: {path}')
            changes[path] = file.read_text(encoding='utf-8')
    changes['README.md'] = read('README.md').replace('v0.6.0', 'v0.7.0', 1) + '\n## v0.7 usability\n\nUnified article quantities, guided setup, inventory search and status filters, dashboard periods and daily revenue chart, linked sale details, CSV and receipt export, draft guards and modular styles. Run `npm run validate` and `npm run test:e2e` after installing dependencies and Chromium. Actual iOS/Android keyboard and assistive technology testing remains required. No database schema changes.\n'
    changes['docs/ARCHITECTURE.md'] = read('docs/ARCHITECTURE.md') + '\n## v0.7 presentation changes\n\nThe sale draft hook separates UI state and checked preview calculations from rendering; the existing sales service remains the sole write path. A data router guards unsaved drafts. Setup progress is derived from persisted records. CSV and receipt exports are read-only. CSS is split at existing section boundaries with its original cascade preserved. The database schema and transaction services remain unchanged.\n'
    # v0.8: preserve prior improvements, add direct fabric sales and hierarchy refinements.
    package = json.loads(read('package.json'))
    package['version'] = '0.8.0'
    package['dependencies']['@fontsource-variable/inter'] = '5.3.2'
    changes['package.json'] = json.dumps(package, indent=2) + '\n'
    replace('src/main.tsx', "import 'antd/dist/reset.css';", "import 'antd/dist/reset.css';\nimport '@fontsource-variable/inter';")
    p = 'src/app/theme.ts'
    replace_between(p, 'const FONT_FAMILY = ', '\n\n/** Shared Ant Design', 'const FONT_FAMILY = \'"Inter Variable", Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif\';')
    p = 'src/app/styles/tokens.css'
    replace(p, 'font-family: "Segoe UI Variable Text", "Segoe UI", ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, Roboto, "Helvetica Neue", Arial, sans-serif;', 'font-family: "Inter Variable", Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;')
    changes['src/app/styles.css'] += '@import "./styles/polish.css";\n'
    # Allow selling raw cloth without a template, with exact canonical lengths and existing stock ledger.
    p = 'src/core/measurement.ts'
    changes[p] = read(p) + '\nexport function fromMicrometers(value: number, unit: MeasurementUnit): number {\n  if (!Number.isSafeInteger(value)) throw new RangeError(\'Invalid stored length\');\n  return value / FACTORS[unit];\n}\n'
    p = 'src/features/sales/domain/model.ts'
    replace(p, 'templateId: string;', 'templateId?: string;')
    p = 'src/features/sales/domain/rules.ts'
    replace(p, 'export interface DraftLine { templateId: string; quantity: number; originalLineId?: string }', 'export interface DraftLine { templateId?: string; inventoryItemId?: string; lengthUm?: number; quantity: number; originalLineId?: string }')
    replace(p, "if (!draft.lines.length) throw new Error('Add at least one article.');", "if (!draft.lines.length) throw new Error('Add an article or a fabric length.');")
    replace(p, "    if (!line.templateId || !Number.isSafeInteger(line.quantity) || line.quantity < 1) throw new Error('Select an article and enter a positive whole quantity.');", '''    if (!Number.isSafeInteger(line.quantity) || line.quantity < 1) throw new Error('Enter a positive whole quantity.');
    if (line.templateId) {
      if (line.inventoryItemId !== undefined || line.lengthUm !== undefined) throw new Error('Article length is fixed by its template.');
    } else if (line.templateId !== undefined || !line.inventoryItemId || !Number.isSafeInteger(line.lengthUm) || (line.lengthUm ?? 0) <= 0 || line.quantity !== 1) {
      throw new Error('Select fabric and enter a positive length.');
    }''')
    replace(p, 'total + BigInt(item.quantity)', 'total + BigInt(item.templateId ? item.quantity : 0)')
    p = 'src/features/sales/application/salesService.ts'
    replace(p, "      result.push({ ...original, id: uuid(), revisionId, quantity: line.quantity });\n    } else {\n      const template = await tx.getTemplate(line.templateId);", '''      if (original.templateId) {
        result.push({ ...original, id: uuid(), revisionId, quantity: line.quantity });
      } else {
        if (original.inventoryItemId !== line.inventoryItemId || line.lengthUm === undefined) throw new Error('Remove and re-add fabric to change its stock.');
        result.push({ ...original, id: uuid(), revisionId, lengthUmSnapshot: line.lengthUm, quantity: 1 });
      }
    } else if (line.templateId) {
      const template = await tx.getTemplate(line.templateId);''')
    replace(p, 'lengthUmSnapshot: template.lengthUm, quantity: line.quantity });\n    }', '''lengthUmSnapshot: template.lengthUm, quantity: line.quantity });
    } else {
      const stock = line.inventoryItemId ? await tx.getStock(line.inventoryItemId) : undefined;
      if (!stock?.isActive || line.lengthUm === undefined) throw new Error('Select active fabric and enter a length.');
      result.push({ id: uuid(), revisionId, inventoryItemId: stock.id, articleNameSnapshot: stock.name, lengthUmSnapshot: line.lengthUm, quantity: 1 });
    }''')
    p = 'src/features/backup/model.ts'
    replace(p, 'export const BACKUP_VERSION = 1;', 'export const BACKUP_VERSION = 2;')
    replace(p, 'version: typeof BACKUP_VERSION;', 'version: 1 | typeof BACKUP_VERSION;')
    p = 'src/features/backup/validation.ts'
    replace(p, 'revisionId: id, templateId: id, inventoryItemId:', 'revisionId: id, templateId: id.optional(), inventoryItemId:')
    replace(p, 'version: z.literal(BACKUP_VERSION)', 'version: z.union([z.literal(1), z.literal(BACKUP_VERSION)])')
    replace(p, '  validateRelationships(parsed.data.data);', '''  if (parsed.data.version === 1 && parsed.data.data.saleItems.some(row => row.templateId === undefined)) throw new Error('Version 1 backups cannot contain direct fabric sales.');
  validateRelationships(parsed.data.data);''')
    p = 'src/features/backup/relationships.ts'
    replace(p, "  for (const item of data.saleItems) assert(revisions.has(item.revisionId) && templates.has(item.templateId) && stocks.has(item.inventoryItemId), 'sale item has missing references.');", '''  for (const item of data.saleItems) {
    assert(revisions.has(item.revisionId) && stocks.has(item.inventoryItemId), 'sale item has missing references.');
    if (item.templateId !== undefined) assert(templates.has(item.templateId), 'sale item has missing template.');
    else assert(item.quantity === 1, 'fabric line quantity must be one.');
  }''')
    # Direct fabric does not count as a garment piece. Display and export its measured length instead.
    p = 'src/features/sales/domain/exports.ts'
    replace(p, 'export function salesCsv(', '''export function saleLineLabel(item: SaleView['items'][number], unit: MeasurementUnit, csv = false): string {
  return item.templateId ? `${item.articleNameSnapshot} × ${item.quantity}${csv ? ' (' : ' · '}${formatLength(item.lengthUmSnapshot, unit)}${csv ? ' / piece)' : ' / piece'}` : `${item.articleNameSnapshot} · ${formatLength(item.lengthUmSnapshot, unit)} fabric`;
}
export function salesCsv(''')
    replace(p, '`${i.articleNameSnapshot} × ${i.quantity} (${formatLength(i.lengthUmSnapshot, unit)} / piece)`', 'saleLineLabel(i, unit, true)')
    replace(p, '`${i.articleNameSnapshot} × ${i.quantity} · ${formatLength(i.lengthUmSnapshot, unit)} per piece`', 'i.templateId ? `${i.articleNameSnapshot} × ${i.quantity} · ${formatLength(i.lengthUmSnapshot, unit)} per piece` : saleLineLabel(i, unit)')
    # One-tap article shortcuts and an optional setup path for merchants selling only fabric.
    p = 'src/shared/QuickSaleButton.tsx'
    replace(p, "  const hasTemplate = ready && inventory.templates.some(template => template.isActive && inventory.rows.some(row => row.isActive && row.id === template.inventoryItemId));\n", '')
    replace(p, " : !hasTemplate ? ROUTES.inventory + '?tab=templates&setup=1' : ROUTES.sales + '?new=1'", " : ROUTES.sales + '?new=1'")
    p = 'src/shared/SetupGuide.tsx'
    replace(p, '  if (!next) return null;', '  if (!next || (configured && stockReady)) return null;')
    replace(p, '    <Button type="primary" onClick={() => navigate(next.path)}>{next.action}</Button>', '''    <div className="setup-actions"><Button type="primary" onClick={() => navigate(next.path)}>{next.action}</Button>{configured && stockReady && !templatesReady && <Button onClick={() => navigate(ROUTES.sales+'?new=1&mode=fabric')}>Sell fabric instead</Button>}</div>''')
    replace(p, "help: 'Enter fixed lengths for the articles you sell.'", "help: 'Optional if you sell fabric by length only.'")
    p = 'src/features/dashboard/DashboardPage.tsx'
    replace(p, "import { SetupGuide } from '../../shared/SetupGuide';", "import { SetupGuide } from '../../shared/SetupGuide';\nimport { SaleShortcuts } from '../../shared/SaleShortcuts';")
    replace(p, '    {report && <RevenueChart points={report.trend} />}', '    <SaleShortcuts />\n    {report && <RevenueChart points={report.trend} />}')
    replace(p, '<Tag bordered={false} className={`status-tag ${completed ? \'is-completed\' : \'is-cancelled\'}`}>{completed ? \'Completed\' : \'Cancelled\'}</Tag>', '<span className={completed ? "plain-status" : "plain-status is-cancelled"}>{completed ? "Completed" : "Cancelled"}</span>')
    replace(p, 'Card, Segmented, Tag, Typography', 'Card, Segmented, Typography')
    p = 'src/features/sales/SalesPage.tsx'
    replace(p, "import { salesCsv } from './domain/exports';", "import { salesCsv, saleLineLabel } from './domain/exports';\nimport { SaleShortcuts } from '../../shared/SaleShortcuts';")
    replace(p, '  const available = inventory.templates.some(template => template.isActive && inventory.rows.some(row => row.id === template.inventoryItemId && row.isActive));', '  const available = inventory.rows.some(row => row.isActive);')
    replace(p, 'Create an active article template to record new sales.', 'Add fabric stock before recording a sale.')
    replace(p, 'Add fabric stock and a fixed-length article template first.', 'Article templates are optional; sell fabric directly if needed.')
    replace(p, '    <Card className="surface-card sales-history-card"', '    <SaleShortcuts />\n    <Card className="surface-card sales-history-card"')
    # Two occurrences: the sales list and revision history. Both must use the raw-aware label.
    content = read(p)
    old = '{item.articleNameSnapshot} × {item.quantity} · {formatLength(item.lengthUmSnapshot, unit)} / piece'
    if content.count(old) != 2: raise ValueError('Expected two sale item display sites')
    changes[p] = content.replace(old, '{saleLineLabel(item, unit)}')
    replace(p, "import { formatLength } from '../../core/measurement';\n", '')
    replace(p, '<SaleEditor key={editing?.revision.id ?? \'new\'} existing={editing}', '<SaleEditor key={editing?.revision.id ?? (params.get(\'template\') ?? params.get(\'mode\') ?? \'new\')} initialTemplate={params.get(\'template\') ?? undefined} initialMode={params.get(\'mode\') === \'fabric\' ? \'Fabric\' : undefined} existing={editing}')
    # Quick-create links invoke existing inventory forms, without a second write path.
    p = 'src/features/inventory/InventoryPage.tsx'
    replace(p, "import { useRef, useState } from 'react';", "import { useEffect, useRef, useState } from 'react';")
    replace(p, '  const busy = useRef(false);', '''  const busy = useRef(false);
  const requestedCreate = params.get('create');
  useEffect(() => {
    if (!preferences || data?.status !== 'ready' || !requestedCreate) return;
    if (!editor) {
      if (requestedCreate === 'stock') setEditor({kind:'stock-create', id:crypto.randomUUID(), unit:preferences.measurementUnit});
      else if (requestedCreate === 'template' && data.rows.some(row=>row.isActive)) setEditor({kind:'template-create', id:crypto.randomUUID(), unit:preferences.measurementUnit});
    }
    setParams(previous=>{const next=new URLSearchParams(previous);next.delete('create');return next;},{replace:true});
  }, [preferences, data, requestedCreate, editor, setParams]);''')
    # Preference sections collapse advanced installation details; backup actions remain visible.
    p = 'src/features/preferences/PreferencesPage.tsx'
    replace(p, '<aside className="prefs-aside">', '<aside className="prefs-aside"><details className="advanced-preferences"><summary>Installation and app information</summary>')
    replace(p, '      </aside>', '      </details></aside>')
    p = 'src/features/sales/domain/rules.ts'
    changes[p] = read(p) + "\nexport function fabricLength(items: readonly SaleItem[]): number {\n  return checkedBalance(items.reduce((total, item) => total + BigInt(item.templateId ? 0 : item.lengthUmSnapshot), 0n));\n}\n"
    p = 'src/features/dashboard/domain/periods.ts'
    replace(p, "import type { SaleView } from '../../sales/domain/rules';", "import { fabricLength, type SaleView } from '../../sales/domain/rules';\nimport { checkedBalance } from '../../inventory/domain/rules';")
    replace(p, 'return {start, end, summary: summarizeSales(selected), trend:', 'return {start, end, summary: summarizeSales(selected), fabricLengthUm: checkedBalance(selected.filter(row => row.revision.status === \'COMPLETED\').reduce((sum,row) => sum + BigInt(fabricLength(row.items)), 0n)), trend:')
    p = 'src/features/dashboard/DashboardPage.tsx'
    replace(p, 'import { netAmount, pieces }', 'import { fabricLength, netAmount, pieces }')
    replace(p, "{pieces(row.items)} {pieces(row.items) === 1 ? 'piece' : 'pieces'}", "{pieces(row.items) > 0 ? pieces(row.items) + (pieces(row.items) === 1 ? ' piece' : ' pieces') : 'Fabric'}{fabricLength(row.items) > 0 && preferences ? ' · ' + formatLength(fabricLength(row.items), preferences.measurementUnit) : ''}")
    replace(p, '<span>Pieces sold</span><strong>{summary?.pieceCount ?? \'—\'}</strong></div>', '<span>Pieces sold</span><strong>{summary?.pieceCount ?? \'—\'}</strong></div>{report && report.fabricLengthUm > 0 && preferences && <div className="today-stat"><span>Fabric sold</span><strong>{formatLength(report.fabricLengthUm, preferences.measurementUnit)}</strong></div>}')
    p = 'src/features/sales/SalesPage.tsx'
    replace(p, 'import { netAmount, pieces, type SaleView }', 'import { fabricLength, netAmount, pieces, type SaleView }')
    replace(p, "import { formatMoney } from '../../core/money';", "import { formatMoney } from '../../core/money';\nimport { formatLength } from '../../core/measurement';")
    replace(p, '<span>{pieces(row.items)} pieces</span>', '<span>{pieces(row.items)} pieces{fabricLength(row.items) > 0 ? \' · \' + formatLength(fabricLength(row.items), unit) + \' fabric\' : \'\'}</span>')
    # Finish setup and preferences hierarchy.
    replace('src/shared/SetupGuide.tsx', ', templatesReady }: { configured: boolean; stockReady: boolean; templatesReady: boolean }', ' }: { configured: boolean; stockReady: boolean }')
    replace('src/shared/SetupGuide.tsx', "    {label: 'Article templates', help: 'Optional if you sell fabric by length only.', done: templatesReady, path: ROUTES.inventory + '?tab=templates&setup=1', action: 'Configure articles'},\n", '')
    replace('src/shared/SetupGuide.tsx', '  if (!next || (configured && stockReady)) return null;', '  if (!next) return null;')
    replace('src/shared/SetupGuide.tsx', '<div className="setup-actions"><Button type="primary" onClick={() => navigate(next.path)}>{next.action}</Button>{configured && stockReady && !templatesReady && <Button onClick={() => navigate(ROUTES.sales+\'?new=1&mode=fabric\')}>Sell fabric instead</Button>}</div>', '<Button type="primary" onClick={() => navigate(next.path)}>{next.action}</Button>')
    replace('src/features/dashboard/DashboardPage.tsx', ' templatesReady={inventory.templates.some(t => t.isActive && inventory.rows.some(row => row.isActive && row.id === t.inventoryItemId))}', '')
    replace('src/features/inventory/InventoryPage.tsx', "'Next: configure your article lengths'", "'Fabric is ready. Configure articles or sell fabric directly.'")
    replace('src/features/inventory/InventoryPage.tsx', "hasActiveStock && tab !== 'templates' ? <Button onClick={() => setQuery({tab:'templates', stock:null})}>Configure articles</Button> : undefined", 'hasActiveStock ? <div className="setup-actions">{tab !== \'templates\' && <Button onClick={() => setQuery({tab:\'templates\', stock:null})}>Configure articles</Button>}<Button onClick={() => navigate(ROUTES.sales+\'?new=1&mode=fabric\')}>Sell fabric</Button></div> : undefined')
    replace('src/features/inventory/components/TemplateList.tsx', "import type { Editor } from './InventoryEditor';", "import type { Editor } from './InventoryEditor';\nimport { ArticleIcon } from '../../../shared/ArticleIcon';")
    replace('src/features/inventory/components/TemplateList.tsx', '<Typography.Text strong className="entity-name">{template.name}</Typography.Text>', '<ArticleIcon name={template.name}/><Typography.Text strong className="entity-name">{template.name}</Typography.Text>')
    replace('src/features/backup/BackupPanel.tsx', 'Button, Card, Modal, Tag', 'Button, Card, Modal')
    replace('src/features/backup/BackupPanel.tsx', '<Alert type="warning" showIcon message="Your business data lives on this device" description="Browser data can be cleared or lost. Keep a separate backup file; persistent storage is not a substitute for backup." />', '<p className="backup-note"><strong>{due ? \'Backup recommended\' : \'Keep your records safe\'}</strong><span>Records are stored on this device. Export a backup regularly and keep a copy somewhere safe.</span></p>')
    replace('src/features/backup/BackupPanel.tsx', '      {due && <Alert type="info" showIcon message="Backup recommended" description="Export at least weekly and after significant transactions." />}\n', '')
    replace('src/features/backup/BackupPanel.tsx', '<div className="backup-fact"><span className="backup-fact-label">Persistent storage</span><Tag bordered={false} className={`storage-pill${persistent === true ? \' is-granted\' : \'\'}`}>{persistent === true ? \'Granted\' : persistent === false ? \'Not granted\' : \'Unavailable or unknown\'}</Tag></div>', '')
    replace('src/features/backup/BackupPanel.tsx', '<Button type="text" className="backup-persist" icon={<SafetyCertificateOutlined aria-hidden="true" />} disabled={busy || persistent === true || !navigator.storage?.persist} onClick={() => { void work(async () => { setPersistent(await navigator.storage.persist()); }); }}>Request persistent storage</Button>', '')
    replace('src/features/backup/BackupPanel.tsx', '      <input ref={fileInput}', '      <details className="storage-details"><summary>Storage settings</summary><p>Persistent storage: {persistent === true ? \'Granted\' : persistent === false ? \'Not granted\' : \'Unavailable or unknown\'}. This is not a substitute for a backup.</p><Button type="text" className="backup-persist" icon={<SafetyCertificateOutlined aria-hidden="true" />} disabled={busy || persistent === true || !navigator.storage?.persist} onClick={() => { void work(async () => { setPersistent(await navigator.storage.persist()); }); }}>Request persistent storage</Button></details>\n      <input ref={fileInput}')
    # Keep the status change and actual layout visible in tests; old offline test remains intact.
    changes['README.md'] = read('README.md').replace('v0.7.0', 'v0.8.0', 1)
    changes['README.md'] += '\n## v0.8 focused polish\n\nInter is bundled locally; refresh the dependency lockfile. Neutral status text, equal desktop columns, compact preferences, article shortcut icons and direct fabric sales. Raw cloth is a stock-linked length (not a template), counts toward sales and revenue but not garment pieces. Existing rows remain compatible. Backup v2 accepts legacy v1 backups; do not downgrade after recording raw fabric. No new IndexedDB store or index. Run full CI and real-device tests.\n'
    changes['docs/ARCHITECTURE.md'] += '\n## v0.8 direct fabric and shortcuts\n\nA sale item with no templateId is a raw fabric length: stock ID, canonical micrometers, quantity one. Article items still require their fixed template snapshots. Raw corrections change the length on the saved stock; replace the line to change stock. Both use the existing atomic reconciliation. Pieces count only template items. Existing IndexedDB records and schema are unchanged; backups export v2 and accept v1 only with template lines. No downgrade to older readers after recording raw fabric.\n'
    tracked = set(subprocess.check_output(['git', '-C', str(root), 'ls-files', '-z'], text=True).split('\0'))
    for path in changes:
        if (root / path).exists() and path not in tracked: raise ValueError(f'Untracked file would be overwritten: {path}')
    for path in changes:
        print(('Would update' if args.check else 'Updating') + ' ' + path)
    if not args.check:
        for path, content in changes.items():
            dest = root / path; dest.parent.mkdir(parents=True, exist_ok=True); dest.write_text(content, encoding='utf-8')
    print(f'{len(changes)} files validated. ' + ('No files written.' if args.check else 'Upgrade applied; run project validation before committing.'))
except (ValueError, OSError, subprocess.CalledProcessError) as exc:
    sys.exit(f'Upgrade stopped: {exc}')
