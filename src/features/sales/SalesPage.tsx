import { Alert, App, Button, Card, Empty, Input, List, Modal, Result, Space, Spin, Tag, Typography } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { usePreferences } from '../../app/preferencesContext';
import { ROUTES } from '../../app/navigation';
import { PageHeading } from '../../shared/PageHeading';
import { formatLength } from '../../core/measurement';
import { formatMoney } from '../../core/money';
import { useInventory } from '../inventory/application/useInventory';
import { filterSales, summarizeSales } from '../dashboard/domain/reporting';
import { useSales } from './application/useSales';
import { netAmount, pieces, type SaleView } from './domain/rules';
import { SaleEditor } from './components/SaleEditor';
import { salesService } from '../../infrastructure/repositories/salesRepository';

export function SalesPage() {
  const preferences = usePreferences(); const sales = useSales(); const inventory = useInventory();
  const navigate = useNavigate(); const location = useLocation(); const { message, modal } = App.useApp();
  const [editor, setEditor] = useState<{ existing?: SaleView } | undefined>(() => new URLSearchParams(location.search).get('new') === '1' ? {} : undefined);
  const [historyId, setHistoryId] = useState<string>();
  const [from, setFrom] = useState(''); const [to, setTo] = useState('');
  const busy = useRef(false);
  if (!preferences) return <Result status="info" title="Set up your business" extra={<Button onClick={() => navigate(ROUTES.preferences)}>Preferences</Button>} />;
  if (!sales || !inventory) return <Spin />;
  if (sales.status === 'error' || inventory.status === 'error') return <Result status="error" title="Unable to load sales" subTitle="Your records have not been reset." />;
  const unit = preferences.measurementUnit;
  const available = inventory.templates.some(template => template.isActive && inventory.rows.some(row => row.id === template.inventoryItemId && row.isActive));
  const invalidRange = !!from && !!to && from > to;
  const rows = invalidRange ? [] : filterSales(sales.rows, from, to, preferences.timezone);
  const summary = summarizeSales(rows);
  const history = sales.revisions.filter(rev => rev.saleId === historyId).sort((a, b) => b.revisionNumber - a.revisionNumber);
  function closeEditor() { setEditor(undefined); if (location.search) navigate(ROUTES.sales, { replace: true }); }
  function cancel(row: SaleView) {
    modal.confirm({ title: 'Cancel this sale?', content: 'Its current fabric consumption will be restored. The historical record is retained.', okText: 'Cancel sale', okButtonProps: { danger: true }, cancelText: 'Keep sale', async onOk() {
      if (busy.current) return;
      busy.current = true;
      try { await salesService.cancelSale({ saleId: row.sale.id, operationId: crypto.randomUUID(), expectedRevisionId: row.revision.id }); void message.success('Sale cancelled and stock restored.'); }
      catch (cause) { void message.error(cause instanceof Error ? cause.message : 'Unable to cancel sale.'); }
      finally { busy.current = false; }
    } });
  }
  return <Space direction="vertical" className="full-width" size="large">
    <PageHeading title="Sales" description="Record orders and manage transaction history." />
    <Button type="primary" icon={<PlusOutlined />} disabled={!available} onClick={() => setEditor({})}>New sale</Button>
    {!available && <Alert type="info" showIcon message="Create an active article template to record new sales." action={<Button size="small" onClick={() => navigate(ROUTES.inventory)}>Inventory</Button>} />}
    <Card title="Sales history"><Space direction="vertical" className="full-width">
      <Space wrap><label>From <Input type="date" aria-label="From date" value={from} onChange={event => setFrom(event.target.value)} /></label><label>To <Input type="date" aria-label="To date" value={to} onChange={event => setTo(event.target.value)} /></label><Button onClick={() => { setFrom(''); setTo(''); }}>Clear dates</Button></Space>
      {invalidRange ? <Alert type="error" message="From date must be before or equal to To date." /> : <Typography.Text strong>{summary.count} sales · {summary.pieceCount} pieces · {formatMoney(summary.revenueMinor)}</Typography.Text>}
      <List rowKey={row => row.sale.id} dataSource={rows} locale={{ emptyText: <Empty description="No sales in this period" /> }} renderItem={row => <List.Item key={row.sale.id}>
        <Space direction="vertical" className="full-width" size="small">
          <Space wrap><Typography.Text strong>{formatMoney(netAmount(row.revision), row.revision.currency)}</Typography.Text><Tag color={row.revision.status === 'COMPLETED' ? 'green' : 'default'}>{row.revision.status === 'COMPLETED' ? 'Completed' : 'Cancelled'}</Tag><Typography.Text type="secondary">{new Date(row.sale.soldAt).toLocaleString('en-PK', { timeZone: preferences.timezone })}</Typography.Text></Space>
          <Typography.Text type="secondary">{row.sale.id.slice(0, 8)} · Revision {row.revision.revisionNumber} · {pieces(row.items)} pieces · Discount {formatMoney(row.revision.discountAmountMinor)}</Typography.Text>
          {row.items.map(item => <Typography.Text key={item.id}>{item.articleNameSnapshot} × {item.quantity} · {formatLength(item.lengthUmSnapshot, unit)} / piece</Typography.Text>)}
          <Button size="small" onClick={() => setHistoryId(row.sale.id)}>Revision history</Button>
          {row.revision.status === 'COMPLETED' && <Space wrap><Button size="small" onClick={() => setEditor({ existing: row })}>Edit</Button><Button size="small" danger onClick={() => cancel(row)}>Cancel sale</Button></Space>}
        </Space>
      </List.Item>} />
    </Space></Card>
    {editor && (available || editor.existing) && <SaleEditor existing={editor.existing} templates={inventory.templates} stock={inventory.rows} unit={unit} onClose={closeEditor} onSaved={result => { closeEditor(); void message.success('Sale saved on this device.'); if (result.negativeStockIds.length) void message.warning('Some recorded stock balances are negative.'); }} />}
    <Modal open={!!historyId} title="Sale revision history" footer={<Button onClick={() => setHistoryId(undefined)}>Close</Button>} onCancel={() => setHistoryId(undefined)}><List rowKey="id" dataSource={history} renderItem={rev => <List.Item><Space direction="vertical" className="full-width"><Typography.Text strong>Revision {rev.revisionNumber} · {rev.status}</Typography.Text><Typography.Text>{formatMoney(netAmount(rev))} · {new Date(rev.createdAt).toLocaleString('en-PK', { timeZone: preferences.timezone })}</Typography.Text>{sales.items.filter(item => item.revisionId === rev.id).map(item => <Typography.Text key={item.id}>{item.articleNameSnapshot} × {item.quantity} · {formatLength(item.lengthUmSnapshot, unit)} / piece</Typography.Text>)}</Space></List.Item>} /></Modal>
  </Space>;
}
