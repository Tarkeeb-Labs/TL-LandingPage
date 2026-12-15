const path = require('node:path');
const { createApp } = require('./lib/app');
const { createStore } = require('./lib/store');
const { readConfig } = require('./lib/config');

const config = readConfig(process.env);
const store = createStore({ dir: config.dataDir, defaultFile: path.join(__dirname, 'content.default.json') });
const server = createApp({ store, password: config.password });

server.listen(config.port, config.host, () => {
  const base = `http://${config.host.includes(':') ? `[${config.host}]` : config.host}:${server.address().port}`;
  console.log(`Site:  ${base}/`);
  console.log(config.password ? `Admin: ${base}/admin` : 'Admin login is off. Set ADMIN_PASSWORD to turn it on.');
});
