exports.wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

exports.validate = (schema) => (req, res, next) => {
  const { value, error } = schema.validate(req.body, { abortEarly: false, stripUnknown: true });
  if (error) return res.status(400).json({ error: error.details.map((d) => d.message).join('; ') });
  req.body = value;
  next();
};

exports.httpError = (status, message) => Object.assign(new Error(message), { status });
