// Forwards errors from async route handlers to the central error handler.
// (Express 4 does not catch rejected promises by itself.)
function asyncHandler(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

module.exports = asyncHandler;
