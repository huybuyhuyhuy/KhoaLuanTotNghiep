export default function responseHandler(req, res, next) {
  res.success = (message, data = null, meta = null, statusCode = 200) => {
    const payload = { success: true, message };
    if (data !== null) payload.data = data;
    if (meta !== null) payload.meta = meta;
    return res.status(statusCode).json(payload);
  };

  res.fail = (message, statusCode = 400, errors = null) => {
    const payload = { success: false, message };
    if (errors !== null) payload.errors = errors;
    return res.status(statusCode).json(payload);
  };

  next();
}
