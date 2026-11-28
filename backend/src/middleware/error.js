module.exports = (err, req, res, next) => {
  if (err.code === '23505') return res.status(409).json({ error: 'That value already exists (duplicate SKU or email)' });
  if (err.code === '23503') return res.status(409).json({ error: 'This record is still used by other records' });
  if (err.name === 'MulterError') return res.status(400).json({ error: err.message });
  const status = err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({ error: status === 500 ? 'Something went wrong on the server' : err.message });
};
