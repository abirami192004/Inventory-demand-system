const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Joi = require('joi');
const db = require('../db');
const { auth } = require('../middleware/auth');
const { wrap, validate, httpError } = require('../middleware/util');

const sign = (u) => jwt.sign({ id: u.id, role: u.role, name: u.name }, process.env.JWT_SECRET, { expiresIn: '8h' });
const pub = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role });

router.post('/register', validate(Joi.object({
  name: Joi.string().trim().min(2).max(80).required(),
  email: Joi.string().email().lowercase().required(),
  password: Joi.string().min(6).max(100).required(),
})), wrap(async (req, res) => {
  const { name, email, password } = req.body;
  const { rows: [u] } = await db.query(
    `INSERT INTO users(name,email,password_hash) VALUES($1,$2,$3) RETURNING *`,
    [name, email, await bcrypt.hash(password, 10)]);
  res.status(201).json({ token: sign(u), user: pub(u) });
}));

router.post('/login', validate(Joi.object({
  email: Joi.string().email().lowercase().required(),
  password: Joi.string().required(),
})), wrap(async (req, res) => {
  const { rows: [u] } = await db.query('SELECT * FROM users WHERE email=$1', [req.body.email]);
  if (!u || !(await bcrypt.compare(req.body.password, u.password_hash))) throw httpError(401, 'Email or password is incorrect');
  res.json({ token: sign(u), user: pub(u) });
}));

router.get('/me', auth, wrap(async (req, res) => {
  const { rows: [u] } = await db.query('SELECT * FROM users WHERE id=$1', [req.user.id]);
  if (!u) throw httpError(401, 'Account no longer exists');
  res.json(pub(u));
}));

module.exports = router;
