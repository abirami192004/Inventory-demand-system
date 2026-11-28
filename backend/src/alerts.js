const nodemailer = require('nodemailer');

exports.sendLowStock = async (items) => {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, ALERT_EMAIL_FROM, ALERT_EMAIL_TO } = process.env;
  if (!SMTP_HOST || !ALERT_EMAIL_TO) return { sent: false, reason: 'Email is not configured in .env' };
  const low = items.filter((i) => i.status === 'out' || i.status === 'reorder');
  if (!low.length) return { sent: false, reason: 'No products need reordering' };
  const transport = nodemailer.createTransport({
    host: SMTP_HOST, port: +SMTP_PORT || 587,
    auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
  });
  await transport.sendMail({
    from: ALERT_EMAIL_FROM || SMTP_USER, to: ALERT_EMAIL_TO,
    subject: `${low.length} product(s) need reordering`,
    text: low.map((i) => `${i.sku}  ${i.name}: ${i.stock} in stock, order ${i.suggested_qty}`).join('\n'),
  });
  return { sent: true, count: low.length };
};
