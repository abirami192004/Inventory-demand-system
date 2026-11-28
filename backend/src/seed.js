// Creates the tables and loads demo data: 2 users, 3 suppliers, 12 products, 90 days of sales.
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const db = require('./db');

// sku, name, category, cost, price, avg daily demand, stock, lead days, safety stock
const PRODUCTS = [
  ['SKU-1001', 'Cotton T-shirt', 'Apparel', 180, 399, 14, 40, 7, 20],
  ['SKU-1002', 'Denim jeans', 'Apparel', 520, 1199, 6, 160, 10, 15],
  ['SKU-1003', 'Running shoes', 'Footwear', 900, 1999, 4, 14, 14, 10],
  ['SKU-1004', 'Steel water bottle', 'Home', 150, 349, 9, 300, 5, 30],
  ['SKU-1005', 'LED desk lamp', 'Home', 400, 899, 3, 0, 12, 8],
  ['SKU-1006', 'USB-C cable', 'Electronics', 60, 199, 25, 500, 4, 60],
  ['SKU-1007', 'Wireless mouse', 'Electronics', 350, 799, 7, 90, 8, 15],
  ['SKU-1008', 'Bluetooth speaker', 'Electronics', 1100, 2499, 3, 600, 15, 10],
  ['SKU-1009', 'A5 notebook', 'Stationery', 25, 60, 40, 150, 5, 50],
  ['SKU-1010', 'Gel pen pack', 'Stationery', 30, 80, 30, 900, 4, 40],
  ['SKU-1011', 'Yoga mat', 'Fitness', 300, 749, 0, 55, 9, 10],
  ['SKU-1012', 'Backpack 25L', 'Travel', 450, 999, 5, 70, 9, 12],
];

(async () => {
  await db.query(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
  await db.query('TRUNCATE users, suppliers, products, stock_movements RESTART IDENTITY CASCADE');

  await db.query('INSERT INTO users(name,email,password_hash,role) VALUES ($1,$2,$3,$4),($5,$6,$7,$8)', [
    'Admin', 'admin@demo.com', await bcrypt.hash('admin123', 10), 'admin',
    'Store Clerk', 'user@demo.com', await bcrypt.hash('user123', 10), 'user',
  ]);
  await db.query(`INSERT INTO suppliers(name,email,phone) VALUES
    ('Northline Wholesale','orders@northline.example','+91 98000 00001'),
    ('Brightway Traders','sales@brightway.example','+91 98000 00002'),
    ('Kestrel Supply Co','hello@kestrel.example','+91 98000 00003')`);

  const pid = [], type = [], qty = [], ts = [];
  for (const [i, p] of PRODUCTS.entries()) {
    const { rows: [row] } = await db.query(
      `INSERT INTO products(sku,name,category,supplier_id,unit_cost,unit_price,stock,lead_time_days,safety_stock)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`, [p[0], p[1], p[2], (i % 3) + 1, p[3], p[4], p[6], p[7], p[8]]);
    for (let d = 89; d >= 0; d--) {
      const weekend = [0, 6].includes(new Date(Date.now() - d * 864e5).getDay()) ? 1.3 : 1;
      const n = Math.round(p[5] * weekend * (0.6 + Math.random() * 0.8));
      if (n > 0) { pid.push(row.id); type.push('SALE'); qty.push(n); ts.push(new Date(Date.now() - d * 864e5).toISOString()); }
    }
  }
  await db.query(
    `INSERT INTO stock_movements(product_id,type,qty,created_at)
     SELECT * FROM unnest($1::int[], $2::text[], $3::int[], $4::timestamptz[])`, [pid, type, qty, ts]);

  console.log('Seeded. Sign in with admin@demo.com / admin123 or user@demo.com / user123');
  await db.end();
})().catch((e) => { console.error(e); process.exit(1); });
