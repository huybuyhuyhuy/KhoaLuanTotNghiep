export function validateBody(schema) {
  return (req, res, next) => {
    const errors = [];
    for (const [key, validator] of Object.entries(schema)) {
      const result = validator(req.body?.[key]);
      if (result !== true) errors.push(result);
    }

    if (errors.length) {
      return res.fail('Dữ liệu không hợp lệ', 400, errors);
    }

    next();
  };
}
