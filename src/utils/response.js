// Helpers that keep every API response in the same shape.

function sendSuccess(res, { statusCode = 200, message, data, pagination }) {
  const body = { success: true, message, data };
  if (pagination) body.pagination = pagination;
  return res.status(statusCode).json(body);
}

function sendError(res, { statusCode = 500, message, code, details, stack }) {
  const error = { code };
  if (details) error.details = details;
  if (stack) error.stack = stack;
  return res.status(statusCode).json({ success: false, message, error });
}

module.exports = { sendSuccess, sendError };
