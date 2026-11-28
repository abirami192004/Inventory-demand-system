import { useEffect, useState } from 'react';
import { ResponsiveContainer, ComposedChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { api } from '../api';
import { Err, Status, money } from '../ui.jsx';

export default function Dashboard() {
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => { api('/insights/dashboard').then(setD).catch((e) => setErr(e.message)); }, []);
  if (err) return <Err msg={err} />;
  if (!d) return <p>Loading…</p>;
  const k = d.kpis;

  return (
    <>
      <h1>Stock position today</h1>
      <div className="strip">
        <div><b>{k.products}</b><span>Products tracked</span></div>
        <div><b>{money(k.stockValue)}</b><span>Stock value at cost</span></div>
        <div className={k.reorder ? 'warn' : ''}><b>{k.reorder}</b><span>Need reordering</span></div>
        <div><b>{k.sold30}</b><span>Units sold in 30 days</span></div>
      </div>

      <div className="split">
        <section>
          <h2>Units sold per day, with 7-day forecast</h2>
          <ResponsiveContainer width="100%" height={280}>
            <ComposedChart data={d.chart}>
              <CartesianGrid stroke="#dfe4e2" vertical={false} />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} interval={4} />
              <YAxis tick={{ fontSize: 11 }} width={36} />
              <Tooltip />
              <Line type="monotone" dataKey="actual" name="Sold" stroke="#0f6b72" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="forecast" name="Forecast" stroke="#c77700" strokeWidth={2} strokeDasharray="5 4" dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </section>

        <section>
          <h2>Needs attention</h2>
          {d.attention.length === 0 && <p className="muted">Nothing is running low. Check back after the next sales.</p>}
          <ul className="attn">
            {d.attention.map((p) => (
              <li key={p.id}>
                <div><b>{p.name}</b><small>{p.stock} left{p.days_left != null ? `, about ${p.days_left} days of stock` : ''}</small></div>
                <div className="text-end"><Status s={p.status} /><small>Order {p.suggested_qty}</small></div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section>
        <h2>Best sellers, last 60 days</h2>
        <table className="table">
          <thead><tr><th>Product</th><th>Category</th><th className="text-end">Units sold</th><th className="text-end">Revenue</th></tr></thead>
          <tbody>
            {d.topSellers.map((p) => (
              <tr key={p.id}><td>{p.name}</td><td>{p.category}</td><td className="text-end">{p.sold_60d}</td><td className="text-end">{money(p.revenue_60d)}</td></tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
