const router = require('express').Router();
const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');
const { auth, admin } = require('../middleware/auth');
const { wrap } = require('../middleware/util');
const { getInsights, slim, DAYS } = require('../forecast');
const { sendLowStock } = require('../alerts');

const day = (offset) => new Date(Date.now() + offset * 864e5).toISOString().slice(5, 10);
const urgency = { out: 0, reorder: 1, dead: 2, overstock: 3, ok: 4 };

router.get('/dashboard', auth, wrap(async (req, res) => {
  const items = await getInsights();
  const total = Array(DAYS).fill(0);
  items.forEach((i) => i.series.forEach((v, k) => { total[k] += v; }));

  const forecast = Math.round(items.reduce((a, i) => a + i.avg_daily, 0));
  const chart = [];
  for (let k = DAYS - 30; k < DAYS; k++) chart.push({ date: day(k - (DAYS - 1)), actual: total[k] });
  chart[chart.length - 1].forecast = total[DAYS - 1]; // join the two lines
  for (let n = 1; n <= 7; n++) chart.push({ date: day(n), forecast });

  const attention = items.filter((i) => ['out', 'reorder'].includes(i.status)).sort((a, b) => (a.days_left ?? -1) - (b.days_left ?? -1));
  res.json({
    kpis: {
      products: items.length,
      stockValue: items.reduce((a, i) => a + i.stock * i.unit_cost, 0),
      reorder: attention.length,
      sold30: total.slice(DAYS - 30).reduce((a, b) => a + b, 0),
    },
    chart,
    attention: attention.slice(0, 8).map(slim),
    topSellers: [...items].sort((a, b) => b.sold_60d - a.sold_60d).slice(0, 5).map(slim),
  });
}));

router.get('/reorder', auth, wrap(async (req, res) => {
  const items = (await getInsights()).map(slim).sort((a, b) => urgency[a.status] - urgency[b.status] || (a.days_left ?? 9999) - (b.days_left ?? 9999));
  res.json(items);
}));

router.post('/alerts/send', auth, admin, wrap(async (req, res) => {
  res.json(await sendLowStock(await getInsights()));
}));

router.get('/report/stock.xlsx', auth, wrap(async (req, res) => {
  const items = await getInsights();
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Stock');
  ws.columns = [
    { header: 'SKU', key: 'sku', width: 12 }, { header: 'Product', key: 'name', width: 28 },
    { header: 'Category', key: 'category', width: 14 }, { header: 'Supplier', key: 'supplier_name', width: 20 },
    { header: 'In stock', key: 'stock', width: 10 }, { header: 'Avg sold/day', key: 'avg_daily', width: 13 },
    { header: 'Reorder point', key: 'reorder_point', width: 14 }, { header: 'Days left', key: 'days_left', width: 10 },
    { header: 'Status', key: 'status', width: 12 }, { header: 'Order qty', key: 'suggested_qty', width: 10 },
    { header: 'ABC', key: 'abc', width: 6 }, { header: 'Stock value', key: 'value', width: 14 },
  ];
  items.forEach((i) => ws.addRow({ ...i, value: i.stock * i.unit_cost }));
  ws.getRow(1).font = { bold: true };
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="stock-report.xlsx"');
  await wb.xlsx.write(res);
  res.end();
}));

router.get('/report/reorder.pdf', auth, wrap(async (req, res) => {
  const items = (await getInsights()).filter((i) => i.suggested_qty > 0);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="reorder-list.pdf"');
  const doc = new PDFDocument({ margin: 40 });
  doc.pipe(res);
  doc.fontSize(18).text('Reorder list');
  doc.fontSize(10).fillColor('#555').text(`Generated ${new Date().toLocaleDateString()}`).moveDown();
  doc.fillColor('#000');
  if (!items.length) doc.text('Nothing needs reordering right now.');
  items.forEach((i) => doc.fontSize(11).text(
    `${i.sku}  ${i.name}  |  in stock ${i.stock}  |  order ${i.suggested_qty}  |  supplier: ${i.supplier_name || 'not set'}`));
  doc.end();
}));

module.exports = router;
