import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { Err } from '../ui.jsx';

const LABEL = { SALE: 'Sale', IN: 'Stock received', ADJUST: 'Correction' };

export default function Movements() {
  const [products, setProducts] = useState([]);
  const [log, setLog] = useState([]);
  const [f, setF] = useState({ product_id: '', type: 'SALE', qty: 1, note: '' });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = useCallback(() => { api('/movements').then(setLog).catch((e) => setErr(e.message)); }, []);
  useEffect(() => {
    load();
    api('/products?limit=500').then((r) => setProducts(r.items)).catch((e) => setErr(e.message));
  }, [load]);

  async function submit(e) {
    e.preventDefault();
    setErr(''); setMsg('');
    try {
      await api('/movements', { method: 'POST', body: { ...f, product_id: +f.product_id, qty: +f.qty } });
      setMsg(`${LABEL[f.type]} recorded`);
      setF({ ...f, qty: 1, note: '' });
      load();
      api('/products?limit=500').then((r) => setProducts(r.items));
    } catch (e2) { setErr(e2.message); }
  }
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const picked = products.find((p) => p.id === +f.product_id);

  return (
    <>
      <h1>Stock log</h1>
      <form className="editor" onSubmit={submit}>
        <h2>Record a movement</h2>
        <Err msg={err} />
        {msg && <div className="alert alert-success py-2">{msg}</div>}
        <div className="grid">
          <label>Product
            <select className="form-select" value={f.product_id} onChange={set('product_id')} required>
              <option value="">Choose a product</option>
              {products.map((p) => <option key={p.id} value={p.id}>{p.sku} · {p.name}</option>)}
            </select>
          </label>
          <label>Type
            <select className="form-select" value={f.type} onChange={set('type')}>
              <option value="SALE">Sale</option><option value="IN">Stock received</option><option value="ADJUST">Correction (use − to remove)</option>
            </select>
          </label>
          <label>Quantity<input className="form-control" type="number" step="1" value={f.qty} onChange={set('qty')} required /></label>
          <label>Note<input className="form-control" value={f.note} onChange={set('note')} placeholder="Optional" /></label>
        </div>
        {picked && <small className="muted d-block mt-2">{picked.stock} currently in stock</small>}
        <button className="btn btn-primary btn-sm mt-3">Record {LABEL[f.type].toLowerCase()}</button>
      </form>

      <div className="table-responsive">
        <table className="table">
          <thead><tr><th>When</th><th>Product</th><th>Type</th><th className="text-end">Qty</th><th>By</th><th>Note</th></tr></thead>
          <tbody>
            {log.map((m) => (
              <tr key={m.id}>
                <td>{new Date(m.created_at).toLocaleString()}</td><td>{m.sku} · {m.product_name}</td>
                <td>{LABEL[m.type]}</td><td className="text-end">{m.qty}</td><td>{m.user_name || '–'}</td><td>{m.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
