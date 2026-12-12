const AppError = require('../utils/AppError');
const { sendError } = require('../utils/response');

/**
 * Central error handler. Converts every error into the standard error response.
 * Stack traces are only shown for 5xx errors when NODE_ENV is "development".
 */
function createErrorHandler({ env = 'production' } = {}) {
  // Express recognises error handlers by their 4 arguments.
  // eslint-disable-next-line no-unused-vars
  return function errorHandler(err, req, res, next) {
    let error = err;

    if (err.type === 'entity.parse.failed') {
      error = new AppError(400, 'INVALID_JSON', 'Request body contains invalid JSON.');
    } else if (err.type === 'entity.too.large') {
      error = new AppError(413, 'PAYLOAD_TOO_LARGE', 'Request body is too large.');
    } else if (!(err instanceof AppError) && err.status >= 400 && err.status < 500) {
      // Other client errors raised by Express/body-parser (bad URL encoding, unsupported charset...).
      error = new AppError(400, 'BAD_REQUEST', 'The request could not be processed.');
    } else if (!(err instanceof AppError)) {
      console.error('Unexpected error:', err);
      error = new AppError(500, 'INTERNAL_ERROR', 'An unexpected error occurred.');
    }

    if (error.statusCode >= 500 && err instanceof AppError) {
      console.error(`${error.code}: ${error.message}`);
    }

    return sendError(res, {
      statusCode: error.statusCode,
      message: error.message,
      code: error.code,
      details: error.details,
      stack: env === 'development' && error.statusCode >= 500 ? err.stack : undefined,
    });
  };
}

module.exports = { createErrorHandler };
