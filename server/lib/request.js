class RequestError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

function requireInput(ok, message) {
  if (!ok) throw new RequestError(400, message);
}

function positiveId(value, label = 'ID') {
  const id = typeof value === 'string' && /^[0-9]+$/.test(value) ? Number(value) : value;
  requireInput(Number.isInteger(id) && id > 0 && id <= 2147483647, `Invalid ${label}.`);
  return id;
}

function textValue(value, label, min = 1, max = 255) {
  const text = typeof value === 'string' ? value.trim() : '';
  requireInput(text.length >= min && text.length <= max, `Enter a valid ${label}.`);
  return text;
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error instanceof RequestError) {
    return res.status(error.status).json({ success: false, message: error.message, ...error.details });
  }
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, message: 'Send a valid JSON body.' });
  }
  if (error.code === 'P2025') {
    return res.status(404).json({ success: false, message: 'The requested record no longer exists.' });
  }
  if (['P2002', 'P2003', 'P2014', 'P2034'].includes(error.code)) {
    return res.status(409).json({ success: false, message: 'This change conflicts with existing records. Refresh and try again.' });
  }
  console.error(`${req.method} ${req.path}:`, error);
  return res.status(500).json({ success: false, message: 'The server could not complete this request.' });
}

module.exports = { RequestError, requireInput, positiveId, textValue, errorHandler };
