const config = require('./config/config');
const { createApp } = require('./app');

const app = createApp();

app.listen(config.port, () => {
  console.log(`TaskFlow API listening on http://localhost:${config.port} (${config.env})`);
});
