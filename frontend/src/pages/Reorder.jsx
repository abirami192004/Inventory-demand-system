import { useEffect, useState } from 'react';
import { api, download } from '../api';
import { Err, Status } from '../ui.jsx';

export default function Reorder({ user }) {
  const [items, setItems] = useState([]);
  const [onlyOrder, setOnlyOrder] = useState(true);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => { api('/insights/reorder').then(setItems).catch((e) => setErr(e.message)); }, []);

  const grab = (path, name) => download(path, name).catch((e) => setErr(e.message));
  async function sendAlert() {
    setErr(''); setMsg('');
    try {
      const r = await api('/insights/alerts/send', { method: 'POST' });
      setMsg(r.sent ? `Email sent for ${r.count} products` : r.reason);
    } catch (e) { setErr(e.message); }
  }
  const shown = onlyOrder ? items.filter((i) => i.suggested_qty > 0) : items;

  return (
    <>
      <div className="head">
        <h1>Reorder plan</h1>
        <div className="actions">
          <button className="btn btn-outline-secondary btn-sm" onClick={() => grab('/insights/report/stock.xlsx', 'stock-report.xlsx')}>Download Excel</button>
          <button className="btn btn-outline-secondary btn-sm" onClick={() => grab('/insights/report/reorder.pdf', 'reorder-list.pdf')}>Download PDF</button>
          {user.role === 'admin' && <button className="btn btn-primary btn-sm" onClick={sendAlert}>Email low-stock alert</button>}
        </div>
      </div>
      <p className="muted lead-in">Reorder point = average daily sales × supplier lead time + safety stock. Suggested quantity covers the lead time plus 30 days of demand.</p>
      <Err msg={err} />
      {msg && <div className="alert alert-info py-2">{msg}</div>}
      <label className="check"><input type="checkbox" checked={onlyOrder} onChange={(e) => setOnlyOrder(e.target.checked)} /> Show only products to order</label>
      <div className="table-responsive">
        <table className="table align-middle">
          <thead><tr><th>Product</th><th>Supplier</th><th className="text-end">In stock</th><th className="text-end">Sold/day</th><th className="text-end">Reorder at</th><th className="text-end">Days left</th><th>Status</th><th className="text-end">Order</th><th>Class</th></tr></thead>
          <tbody>
            {shown.length === 0 && <tr><td colSpan={9} className="muted">Nothing needs ordering right now.</td></tr>}
            {shown.map((p) => (
              <tr key={p.id}>
                <td>{p.name}<small className="d-block muted">{p.sku}</small></td><td>{p.supplier_name || '–'}</td>
                <td className="text-end">{p.stock}</td><td className="text-end">{p.avg_daily}</td><td className="text-end">{p.reorder_point}</td>
                <td className="text-end">{p.days_left ?? '–'}</td><td><Status s={p.status} /></td>
                <td className="text-end"><b>{p.suggested_qty || '–'}</b></td><td title="ABC class by revenue">{p.abc}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
