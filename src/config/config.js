const path = require('path');

// Central configuration read from environment variables with safe defaults.
const config = {
  port: Number(process.env.PORT) || 3000,
  env: process.env.NODE_ENV || 'development',
  dataDir: path.resolve(process.env.DATA_DIR || path.join(__dirname, '..', '..', 'data')),
  logToFile: process.env.LOG_TO_FILE === 'true',
  logDir: path.resolve(__dirname, '..', '..', 'logs'),
  bodyLimit: '100kb',
};

module.exports = config;
