const path = require('node:path');

const EXAMPLE_PASSWORD = 'local-test-only-change-me';
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);

function readConfig(env) {
  const host = env.HOST || '127.0.0.1';
  const port = Number(env.PORT || 3000);
  const password = env.ADMIN_PASSWORD || '';
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('PORT must be a number from 0 to 65535.');
  if (password && password.length < 12) throw new Error('ADMIN_PASSWORD must be at least 12 characters.');
  if (password === EXAMPLE_PASSWORD && !LOCAL_HOSTS.has(host)) {
    throw new Error('Change the example password before making the site reachable from other machines.');
  }
  const dataDir = path.resolve(env.DATA_DIR || path.join(__dirname, '..', 'data'));
  return { host, port, password, dataDir };
}

module.exports = { readConfig };
