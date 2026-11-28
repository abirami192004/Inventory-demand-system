const db = require('./db');

const DAYS = 60;    // history window
const ALPHA = 0.2;  // exponential smoothing weight on the most recent day

// Returns every product with demand forecast, reorder point, status and ABC class.
async function getInsights() {
  const { rows: products } = await db.query(
    `SELECT p.*, s.name AS supplier_name
       FROM products p LEFT JOIN suppliers s ON s.id = p.supplier_id ORDER BY p.name`);
  const { rows: sales } = await db.query(
    `SELECT product_id, (current_date - created_at::date) AS ago, SUM(qty)::int AS qty
       FROM stock_movements
      WHERE type = 'SALE' AND created_at::date > current_date - $1::int
      GROUP BY product_id, ago`, [DAYS]);

  const series = new Map(products.map((p) => [p.id, Array(DAYS).fill(0)]));
  for (const r of sales) {
    const s = series.get(r.product_id);
    if (s) s[DAYS - 1 - r.ago] += r.qty;
  }

  const items = products.map((p) => {
    const s = series.get(p.id);
    let level = s[0];
    for (let i = 1; i < DAYS; i++) level = ALPHA * s[i] + (1 - ALPHA) * level;
    const avg = Math.round(level * 100) / 100;
    const sold = s.reduce((a, b) => a + b, 0);
    const price = +p.unit_price;
    const reorderPoint = Math.ceil(avg * p.lead_time_days) + p.safety_stock;
    const daysLeft = avg > 0 ? Math.floor(p.stock / avg) : null;

    let status = 'ok';
    if (p.stock === 0) status = 'out';
    else if (sold === 0) status = 'dead';
    else if (p.stock <= reorderPoint) status = 'reorder';
    else if (daysLeft > 120) status = 'overstock';

    // Order enough to cover lead time plus 30 days of demand, plus safety stock.
    const suggested = status === 'out' || status === 'reorder'
      ? Math.max(1, Math.ceil(avg * (p.lead_time_days + 30) + p.safety_stock - p.stock)) : 0;

    return {
      ...p, unit_cost: +p.unit_cost, unit_price: price, avg_daily: avg,
      reorder_point: reorderPoint, days_left: daysLeft, status,
      suggested_qty: suggested, sold_60d: sold, revenue_60d: sold * price, series: s,
    };
  });

  // ABC analysis: A = items making the first 80% of revenue, B = next 15%, C = the rest.
  const total = items.reduce((a, i) => a + i.revenue_60d, 0) || 1;
  let cum = 0;
  [...items].sort((a, b) => b.revenue_60d - a.revenue_60d).forEach((i) => {
    i.abc = i.revenue_60d === 0 ? 'C' : cum < 0.8 ? 'A' : cum < 0.95 ? 'B' : 'C';
    cum += i.revenue_60d / total;
  });
  return items;
}

const slim = ({ series, ...rest }) => rest;
module.exports = { getInsights, slim, DAYS };
