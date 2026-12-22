import { Card } from 'antd';
import { BarChartOutlined } from '@ant-design/icons';
import { CardTitle } from '../../../shared/CardTitle';
import { formatMoney } from '../../../core/money';
export function RevenueChart({ points }: { points: readonly { day: string; revenueMinor: number ;}[]; }) {
  const max = Math.max(1, ...points.map(p => p.revenueMinor));
  return <Card className="surface-card" title={<CardTitle icon={<BarChartOutlined />} title="Revenue trend" subtitle={`Last ${points.length} days · sales after discounts`} />}>
    <div className="revenue-chart" aria-hidden="true">{points.map((p, i) => <div key={p.day} className="revenue-column" title={`${p.day}: ${formatMoney(p.revenueMinor)}`}><div className="revenue-track"><div className="revenue-bar" style={{ height: `${p.revenueMinor / max * 100}%` }} /></div><span>{points.length <= 7 || i === 0 || i === points.length - 1 ? p.day.slice(8) : ''}</span></div>)}</div>
    <details className="revenue-details"><summary>View daily sales</summary><div className="revenue-table-scroll" role="region" aria-label="Daily sales revenue" tabIndex={0}><table className="revenue-table"><thead><tr><th scope="col">Date</th><th scope="col">Revenue</th></tr></thead><tbody>{points.map(p => <tr key={p.day}><td>{p.day}</td><td>{formatMoney(p.revenueMinor)}</td></tr>)}</tbody></table></div></details>
  </Card>;
}
