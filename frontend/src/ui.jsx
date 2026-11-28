// Change CURRENCY to match your market.
const CURRENCY = { locale: 'en-IN', code: 'INR' };
export const money = (n) =>
  new Intl.NumberFormat(CURRENCY.locale, { style: 'currency', currency: CURRENCY.code, maximumFractionDigits: 0 }).format(n || 0);

const STATUS = {
  out: ['Out of stock', 'st-out'],
  reorder: ['Reorder now', 'st-reorder'],
  dead: ['No sales in 60 days', 'st-dead'],
  overstock: ['Overstocked', 'st-over'],
  ok: ['Healthy', 'st-ok'],
};
export const Status = ({ s }) => <span className={`status ${STATUS[s][1]}`}>{STATUS[s][0]}</span>;
export const Err = ({ msg }) => (msg ? <div className="alert alert-danger py-2" role="alert">{msg}</div> : null);
