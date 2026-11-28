const router = require('express').Router();
const Joi = require('joi');
const db = require('../db');
const { auth, admin } = require('../middleware/auth');
const { wrap, validate, httpError } = require('../middleware/util');

const schema = Joi.object({
  name: Joi.string().trim().max(120).required(),
  email: Joi.string().email().allow('', null),
  phone: Joi.string().trim().max(30).allow('', null),
});

router.get('/', auth, wrap(async (req, res) => {
  res.json((await db.query('SELECT * FROM suppliers ORDER BY name')).rows);
}));
router.post('/', auth, admin, validate(schema), wrap(async (req, res) => {
  const { name, email, phone } = req.body;
  res.status(201).json((await db.query('INSERT INTO suppliers(name,email,phone) VALUES($1,$2,$3) RETURNING *', [name, email, phone])).rows[0]);
}));
router.put('/:id', auth, admin, validate(schema), wrap(async (req, res) => {
  const { name, email, phone } = req.body;
  const { rows: [s] } = await db.query('UPDATE suppliers SET name=$1,email=$2,phone=$3 WHERE id=$4 RETURNING *', [name, email, phone, req.params.id]);
  if (!s) throw httpError(404, 'Supplier not found');
  res.json(s);
}));
router.delete('/:id', auth, admin, wrap(async (req, res) => {
  const { rowCount } = await db.query('DELETE FROM suppliers WHERE id=$1', [req.params.id]);
  if (!rowCount) throw httpError(404, 'Supplier not found');
  res.status(204).end();
}));

module.exports = router;
