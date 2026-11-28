import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { Err, Status, money } from '../ui.jsx';

const EMPTY = { sku: '', name: '', category: '', supplier_id: '', unit_cost: 0, unit_price: 0, stock: 0, lead_time_days: 7, safety_stock: 0 };

export default function Products({ user }) {
  const isAdmin = user.role === 'admin';
  const [data, setData] = useState({ items: [], total: 0, page: 1, pages: 1 });
  const [cats, setCats] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [filter, setFilter] = useState({ q: '', category: '', status: '', page: 1 });
  const [form, setForm] = useState(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = useCallback(() => {
    const qs = new URLSearchParams(Object.entries(filter).filter(([, v]) => v)).toString();
    api(`/products?${qs}`).then(setData).catch((e) => setErr(e.message));
    api('/products/categories').then(setCats).catch(() => {});
  }, [filter]);
  useEffect(load, [load]);
  useEffect(() => { api('/suppliers').then(setSuppliers).catch(() => {}); }, []);

  const setF = (k) => (e) => setFilter({ ...filter, [k]: e.target.value, page: 1 });
  const setField = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function save(e) {
    e.preventDefault();
    setErr(''); setMsg('');
    try {
      const body = { ...form, supplier_id: form.supplier_id || null };
      if (form.id) await api(`/products/${form.id}`, { method: 'PUT', body });
      else await api('/products', { method: 'POST', body });
      setForm(null); setMsg('Product saved'); load();
    } catch (e2) { setErr(e2.message); }
  }
  async function remove(p) {
    if (!confirm(`Delete ${p.name}? Its stock history is deleted too.`)) return;
    try { await api(`/products/${p.id}`, { method: 'DELETE' }); setMsg('Product deleted'); load(); }
    catch (e) { setErr(e.message); }
  }
  async function importCsv(e) {
    const file = e.target.files[0];
    if (!file) return;
    setErr(''); setMsg('');
    const fd = new FormData(); fd.append('file', file);
    try {
      const r = await api('/products/import', { method: 'POST', form: fd });
      setMsg(`Imported ${r.imported} products` + (r.errors.length ? `. ${r.errors.length} rows skipped: ${r.errors.slice(0, 3).map((x) => `row ${x.row} (${x.error})`).join('; ')}` : ''));
      load();
    } catch (e2) { setErr(e2.message); }
    e.target.value = '';
  }

  return (
    <>
      <div className="head">
        <h1>Products</h1>
        {isAdmin && (
          <div className="actions">
            <label className="btn btn-outline-secondary btn-sm mb-0">Import CSV<input type="file" accept=".csv" hidden onChange={importCsv} /></label>
            <button className="btn btn-primary btn-sm" onClick={() => setForm(EMPTY)}>Add product</button>
          </div>
        )}
      </div>
      <Err msg={err} />
      {msg && <div className="alert alert-success py-2">{msg}</div>}

      {form && (
        <form className="editor" onSubmit={save}>
          <h2>{form.id ? 'Edit product' : 'New product'}</h2>
          <div className="grid">
            <label>SKU<input className="form-control" value={form.sku} onChange={setField('sku')} required /></label>
            <label>Name<input className="form-control" value={form.name} onChange={setField('name')} required /></label>
            <label>Category<input className="form-control" value={form.category} onChange={setField('category')} placeholder="General" /></label>
            <label>Supplier
              <select className="form-select" value={form.supplier_id || ''} onChange={setField('supplier_id')}>
                <option value="">None</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
            <label>Unit cost<input className="form-control" type="number" min="0" step="0.01" value={form.unit_cost} onChange={setField('unit_cost')} /></label>
            <label>Selling price<input className="form-control" type="number" min="0" step="0.01" value={form.unit_price} onChange={setField('unit_price')} /></label>
            {!form.id && <label>Opening stock<input className="form-control" type="number" min="0" value={form.stock} onChange={setField('stock')} /></label>}
            <label>Lead time (days)<input className="form-control" type="number" min="0" value={form.lead_time_days} onChange={setField('lead_time_days')} /></label>
            <label>Safety stock<input className="form-control" type="number" min="0" value={form.safety_stock} onChange={setField('safety_stock')} /></label>
          </div>
          <div className="actions mt-3">
            <button className="btn btn-primary btn-sm">Save product</button>
            <button type="button" className="btn btn-link btn-sm" onClick={() => setForm(null)}>Cancel</button>
          </div>
        </form>
      )}

      <div className="filters">
        <input className="form-control" placeholder="Search name or SKU" value={filter.q} onChange={setF('q')} />
        <select className="form-select" value={filter.category} onChange={setF('category')}>
          <option value="">All categories</option>{cats.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select className="form-select" value={filter.status} onChange={setF('status')}>
          <option value="">Any status</option>
          <option value="attention">Needs reordering</option>
          <option value="overstock">Overstocked</option>
          <option value="dead">No recent sales</option>
          <option value="ok">Healthy</option>
        </select>
      </div>

      <div className="table-responsive">
        <table className="table align-middle">
          <thead><tr><th>SKU</th><th>Product</th><th>Category</th><th className="text-end">Stock</th><th className="text-end">Sold/day</th><th className="text-end">Days left</th><th>Status</th><th className="text-end">Price</th>{isAdmin && <th />}</tr></thead>
          <tbody>
            {data.items.length === 0 && <tr><td colSpan={9} className="muted">No products match these filters.</td></tr>}
            {data.items.map((p) => (
              <tr key={p.id}>
                <td>{p.sku}</td><td>{p.name}</td><td>{p.category}</td>
                <td className="text-end">{p.stock}</td><td className="text-end">{p.avg_daily}</td>
                <td className="text-end">{p.days_left ?? '–'}</td><td><Status s={p.status} /></td>
                <td className="text-end">{money(p.unit_price)}</td>
                {isAdmin && (
                  <td className="text-end text-nowrap">
                    <button className="btn btn-link btn-sm" onClick={() => setForm({ ...p, supplier_id: p.supplier_id || '' })}>Edit</button>
                    <button className="btn btn-link btn-sm text-danger" onClick={() => remove(p)}>Delete</button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="pager">
        <button className="btn btn-outline-secondary btn-sm" disabled={data.page <= 1} onClick={() => setFilter({ ...filter, page: data.page - 1 })}>Previous</button>
        <span>Page {data.page} of {data.pages} ({data.total} products)</span>
        <button className="btn btn-outline-secondary btn-sm" disabled={data.page >= data.pages} onClick={() => setFilter({ ...filter, page: data.page + 1 })}>Next</button>
      </div>
    </>
  );
}
