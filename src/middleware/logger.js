const fs = require('fs');
const path = require('path');

/**
 * Logs every request after the response is sent:
 * [timestamp] METHOD /url STATUS - Xms
 * Request bodies and headers are never logged.
 *
 * options.enabled  - turn logging off (used by tests)
 * options.toFile   - also append lines to <logDir>/app.log
 * options.write    - custom output function (default: console.log)
 */
function createLogger({ enabled = true, toFile = false, logDir, write = console.log } = {}) {
  let fileStream = null;
  if (enabled && toFile && logDir) {
    fs.mkdirSync(logDir, { recursive: true });
    fileStream = fs.createWriteStream(path.join(logDir, 'app.log'), { flags: 'a' });
  }

  return function logger(req, res, next) {
    if (!enabled) return next();

    const start = process.hrtime.bigint();
    res.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
      const line = `[${new Date().toISOString()}] ${req.method} ${req.originalUrl} ${res.statusCode} - ${Math.round(durationMs)}ms`;
      write(line);
      if (fileStream) fileStream.write(line + '\n');
    });
    next();
  };
}

module.exports = { createLogger };
