import { Alert, App, Button, Input, Modal, Dropdown } from 'antd';
import { CopyOutlined, DownloadOutlined, EditOutlined, HistoryOutlined, MoreOutlined, ShareAltOutlined } from '@ant-design/icons';
import { useState } from 'react';
import type { MeasurementUnit } from '../../../core/measurement';
import { formatMoney } from '../../../core/money';
import { downloadText } from '../../../shared/downloadText';
import { receiptText, saleLineLabel } from '../domain/exports';
import { netAmount, type SaleView } from '../domain/rules';

interface Props {
  row: SaleView; business: string; unit: MeasurementUnit; timezone: string;
  onClose: () => void; onEdit: () => void; onHistory: () => void; onCancelSale: () => void;
}
export function SaleDetail({ row, business, unit, timezone, onClose, onEdit, onHistory, onCancelSale }: Props) {
  const { message } = App.useApp();
  const [error, setError] = useState('');
  const receipt = receiptText(row, business, unit, timezone);
  const completed = row.revision.status === 'COMPLETED';
  const money = (value: number) => formatMoney(value, row.revision.currency);
  const date = new Intl.DateTimeFormat('en-PK', { dateStyle: 'medium', timeStyle: 'short', timeZone: timezone }).format(new Date(row.sale.soldAt));
  async function copy(text = receipt, label = 'Receipt copied.') {
    try { await navigator.clipboard.writeText(text); void message.success(label); }
    catch { setError('Could not copy. You can select the receipt text or download it instead.'); }
  }
  async function share() {
    setError('');
    if (!navigator.share) { await copy(); return; }
    try { await navigator.share({ title: 'Sale receipt', text: receipt }); }
    catch (cause) { if (!(cause instanceof DOMException && cause.name === 'AbortError')) setError('Could not share. Copy or download the receipt instead.'); }
  }
  return <Modal open title="Sale details" rootClassName="app-sheet sale-details-sheet" width={560} centered onCancel={onClose}
    footer={<div className="sale-detail-footer"><Button onClick={onClose}>Close</Button>{completed && <Button type="primary" icon={<EditOutlined />} onClick={onEdit}>Edit sale</Button>}</div>}>
    <div className="sale-detail-content">
      <div className="detail-total">
        <div className="detail-total-main"><span>Order total</span><strong>{money(netAmount(row.revision))}</strong></div>
        <span className={'detail-status' + (completed ? '' : ' is-cancelled')}>{completed ? 'Completed' : 'Cancelled'}</span>
      </div>
      <dl className="sale-detail-facts">
        <div><dt>Date and time</dt><dd><time dateTime={row.sale.soldAt}>{date}</time></dd></div>
        {row.revision.discountAmountMinor > 0 && <><div><dt>Order price</dt><dd>{money(row.revision.orderAmountMinor)}</dd></div><div><dt>Discount</dt><dd>{money(row.revision.discountAmountMinor)}</dd></div></>}
      </dl>
      <section className="detail-section"><h3>Items sold</h3>
        {row.items.length ? <ul className="sale-detail-items">{row.items.map(item => <li key={item.id}>{saleLineLabel(item, unit)}</li>)}</ul> : <p className="field-hint">This sale was cancelled and the fabric was returned to stock. Open sale history to see the original items.</p>}
      </section>
      <div className="detail-actions">
        <Button icon={<ShareAltOutlined />} onClick={() => { void share(); }}>Share receipt</Button>
        <Dropdown trigger={['click']} menu={{ items: [{ key: 'history', label: 'Sale history', icon: <HistoryOutlined />, onClick: onHistory }, ...(completed ? [{ key: 'cancel', label: 'Cancel sale', danger: true, onClick: onCancelSale }] : [])] }}><Button aria-label="More sale actions" icon={<MoreOutlined />}>More</Button></Dropdown>
      </div>
      <details className="receipt-panel detail-disclosure"><summary>View or download receipt</summary><div className="detail-disclosure-body"><Input.TextArea readOnly aria-label="Receipt text" value={receipt} autoSize={{ minRows: 6, maxRows: 12 }} /><div className="receipt-actions"><Button icon={<CopyOutlined />} onClick={() => { void copy(); }}>Copy</Button><Button icon={<DownloadOutlined />} onClick={() => downloadText(receipt, `sale-${row.sale.id.slice(0, 8)}.txt`, 'text/plain;charset=utf-8')}>Download</Button></div></div></details>
      <details className="detail-disclosure"><summary>Order information</summary><dl className="sale-detail-facts detail-disclosure-body"><div><dt>Order number</dt><dd className="order-identifier">{row.sale.id} <Button type="text" size="small" icon={<CopyOutlined />} aria-label="Copy order number" onClick={() => { void copy(row.sale.id, 'Order number copied.'); }} /></dd></div><div><dt>Version</dt><dd>{row.revision.revisionNumber}</dd></div><div><dt>Order price</dt><dd>{money(row.revision.orderAmountMinor)}</dd></div><div><dt>Discount</dt><dd>{money(row.revision.discountAmountMinor)}</dd></div></dl></details>
      {error && <Alert type="warning" message={error} showIcon />}
    </div>
  </Modal>;
}
