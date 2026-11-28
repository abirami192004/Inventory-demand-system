require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { getInsights } = require('./forecast');
const { sendLowStock } = require('./alerts');

if (!process.env.JWT_SECRET || !process.env.DATABASE_URL) {
  console.error('Set JWT_SECRET and DATABASE_URL in backend/.env (copy .env.example)');
  process.exit(1);
}
const uploads = path.join(__dirname, '../uploads');
fs.mkdirSync(uploads, { recursive: true });

const app = express();
app.use(cors({ origin: process.env.CLIENT_URL || true }));
app.use(express.json());
app.use('/uploads', express.static(uploads));

app.use('/api/auth', require('./routes/auth'));
app.use('/api/products', require('./routes/products'));
app.use('/api/suppliers', require('./routes/suppliers'));
app.use('/api/movements', require('./routes/movements'));
app.use('/api/insights', require('./routes/insights'));

app.use((req, res) => res.status(404).json({ error: 'Route not found' }));
app.use(require('./middleware/error'));

const port = process.env.PORT || 5000;
app.listen(port, () => console.log(`API running on http://localhost:${port}`));

// Check for low stock every 6 hours and email if SMTP is configured.
if (process.env.SMTP_HOST) {
  setInterval(() => getInsights().then(sendLowStock).catch((e) => console.error('Alert check failed:', e.message)), 6 * 3600 * 1000);
}
