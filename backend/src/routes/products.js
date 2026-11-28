const router = require('express').Router();
const Joi = require('joi');
const multer = require('multer');
const path = require('path');
const { parse } = require('csv-parse/sync');
const db = require('../db');
const { auth, admin } = require('../middleware/auth');
const { wrap, validate, httpError } = require('../middleware/util');
const { getInsights, slim } = require('../forecast');

const schema = Joi.object({
  sku: Joi.string().trim().max(40).required(),
  name: Joi.string().trim().max(120).required(),
  category: Joi.string().trim().max(60).default('General'),
  supplier_id: Joi.number().integer().allow(null).default(null),
  unit_cost: Joi.number().min(0).default(0),
  unit_price: Joi.number().min(0).default(0),
  stock: Joi.number().integer().min(0).default(0),
  lead_time_days: Joi.number().integer().min(0).default(7),
  safety_stock: Joi.number().integer().min(0).default(0),
});
// Stock is changed through stock movements, never by editing the product.
const updateSchema = schema.fork(['stock'], (s) => s.strip());

const cols = (b) => [b.sku, b.name, b.category, b.supplier_id, b.unit_cost, b.unit_price, b.stock, b.lead_time_days, b.safety_stock];

const csvUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024 } });
const imgUpload = multer({
  storage: multer.diskStorage({
    destination: path.join(__dirname, '../../uploads'),
    filename: (req, f, cb) => cb(null, `p${req.params.id}-${Date.now()}${path.extname(f.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, f, cb) => cb(/^image\/(png|jpe?g|webp)$/.test(f.mimetype) ? null : new Error('Upload a PNG, JPG or WebP image'), true),
});

router.get('/', auth, wrap(async (req, res) => {
  const { q = '', category = '', status = '', page = 1, limit = 15 } = req.query;
  let items = (await getInsights()).map(slim);
  const s = q.toLowerCase();
  if (s) items = items.filter((i) => i.name.toLowerCase().includes(s) || i.sku.toLowerCase().includes(s));
  if (category) items = items.filter((i) => i.category === category);
  if (status) items = items.filter((i) => (status === 'attention' ? ['out', 'reorder'].includes(i.status) : i.status === status));
  const lim = Math.min(+limit || 15, 500);
  const pg = Math.max(+page || 1, 1);
  res.json({ items: items.slice((pg - 1) * lim, pg * lim), total: items.length, page: pg, pages: Math.max(1, Math.ceil(items.length / lim)) });
}));

router.get('/categories', auth, wrap(async (req, res) => {
  res.json((await db.query('SELECT DISTINCT category FROM products ORDER BY category')).rows.map((r) => r.category));
}));

// CSV columns: sku,name,category,supplier_id,unit_cost,unit_price,stock,lead_time_days,safety_stock
// Existing SKUs are updated (stock is left alone); new SKUs are inserted.
router.post('/import', auth, admin, csvUpload.single('file'), wrap(async (req, res) => {
  if (!req.file) throw httpError(400, 'Choose a CSV file to import');
  let rows;
  try { rows = parse(req.file.buffer, { columns: true, skip_empty_lines: true, trim: true, bom: true }); }
  catch { throw httpError(400, 'That file is not a valid CSV'); }
  let imported = 0;
  const errors = [];
  for (const [i, row] of rows.entries()) {
    const { value, error } = schema.validate(row, { stripUnknown: true });
    if (error) { errors.push({ row: i + 2, error: error.message }); continue; }
    await db.query(
      `INSERT INTO products(sku,name,category,supplier_id,unit_cost,unit_price,stock,lead_time_days,safety_stock)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT (sku) DO UPDATE SET name=EXCLUDED.name, category=EXCLUDED.category,
         unit_cost=EXCLUDED.unit_cost, unit_price=EXCLUDED.unit_price,
         lead_time_days=EXCLUDED.lead_time_days, safety_stock=EXCLUDED.safety_stock`, cols(value));
    imported++;
  }
  res.json({ imported, errors });
}));

router.post('/', auth, admin, validate(schema), wrap(async (req, res) => {
  const { rows: [p] } = await db.query(
    `INSERT INTO products(sku,name,category,supplier_id,unit_cost,unit_price,stock,lead_time_days,safety_stock)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`, cols(req.body));
  res.status(201).json(p);
}));

router.put('/:id', auth, admin, validate(updateSchema), wrap(async (req, res) => {
  const b = req.body;
  const { rows: [p] } = await db.query(
    `UPDATE products SET sku=$1,name=$2,category=$3,supplier_id=$4,unit_cost=$5,unit_price=$6,
       lead_time_days=$7,safety_stock=$8 WHERE id=$9 RETURNING *`,
    [b.sku, b.name, b.category, b.supplier_id, b.unit_cost, b.unit_price, b.lead_time_days, b.safety_stock, req.params.id]);
  if (!p) throw httpError(404, 'Product not found');
  res.json(p);
}));

router.post('/:id/image', auth, admin, imgUpload.single('image'), wrap(async (req, res) => {
  if (!req.file) throw httpError(400, 'Choose an image to upload');
  const { rows: [p] } = await db.query('UPDATE products SET image_path=$1 WHERE id=$2 RETURNING *', [`/uploads/${req.file.filename}`, req.params.id]);
  if (!p) throw httpError(404, 'Product not found');
  res.json(p);
}));

router.delete('/:id', auth, admin, wrap(async (req, res) => {
  const { rowCount } = await db.query('DELETE FROM products WHERE id=$1', [req.params.id]);
  if (!rowCount) throw httpError(404, 'Product not found');
  res.status(204).end();
}));

module.exports = router;
