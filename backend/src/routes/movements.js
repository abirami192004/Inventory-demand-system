const router = require('express').Router();
const Joi = require('joi');
const db = require('../db');
const { auth } = require('../middleware/auth');
const { wrap, validate, httpError } = require('../middleware/util');

const schema = Joi.object({
  product_id: Joi.number().integer().required(),
  type: Joi.string().valid('IN', 'SALE', 'ADJUST').required(),
  qty: Joi.number().integer().invalid(0).required(),
  note: Joi.string().trim().max(200).allow('', null),
});

router.get('/', auth, wrap(async (req, res) => {
  const { product_id, type, limit = 100 } = req.query;
  const { rows } = await db.query(
    `SELECT m.*, p.name AS product_name, p.sku, u.name AS user_name
       FROM stock_movements m JOIN products p ON p.id = m.product_id
       LEFT JOIN users u ON u.id = m.user_id
      WHERE ($1::int IS NULL OR m.product_id = $1) AND ($2::text IS NULL OR m.type = $2)
      ORDER BY m.created_at DESC, m.id DESC LIMIT $3`,
    [product_id || null, type || null, Math.min(+limit || 100, 500)]);
  res.json(rows);
}));

// Records a sale, a stock receipt or a correction, and updates stock in one transaction.
router.post('/', auth, validate(schema), wrap(async (req, res) => {
  const { product_id, type, qty, note } = req.body;
  if (type !== 'ADJUST' && qty < 0) throw httpError(400, 'Quantity must be a positive number');
  const delta = type === 'SALE' ? -qty : qty;
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const { rows: [p] } = await client.query('SELECT stock FROM products WHERE id=$1 FOR UPDATE', [product_id]);
    if (!p) throw httpError(404, 'Product not found');
    if (p.stock + delta < 0) throw httpError(400, `Only ${p.stock} in stock`);
    await client.query('UPDATE products SET stock = stock + $1 WHERE id=$2', [delta, product_id]);
    const { rows: [m] } = await client.query(
      'INSERT INTO stock_movements(product_id,type,qty,note,user_id) VALUES($1,$2,$3,$4,$5) RETURNING *',
      [product_id, type, qty, note || null, req.user.id]);
    await client.query('COMMIT');
    res.status(201).json(m);
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}));

module.exports = router;
