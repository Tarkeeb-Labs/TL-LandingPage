const test = require('node:test');
const assert = require('node:assert');
const { readConfig } = require('../lib/config');

test('defaults to this machine only on port 3000', () => {
  const config = readConfig({});
  assert.strictEqual(config.host, '127.0.0.1');
  assert.strictEqual(config.port, 3000);
  assert.strictEqual(config.password, '');
});

test('a short password is refused', () => {
  assert.throws(() => readConfig({ ADMIN_PASSWORD: 'short' }), /at least 12/);
});

test('the example password is only allowed on this machine', () => {
  const ADMIN_PASSWORD = 'local-test-only-change-me';
  assert.strictEqual(readConfig({ ADMIN_PASSWORD }).password, ADMIN_PASSWORD);
  assert.throws(() => readConfig({ ADMIN_PASSWORD, HOST: '0.0.0.0' }), /example password/);
});

test('a bad port is refused', () => {
  assert.throws(() => readConfig({ PORT: 'abc' }), /PORT/);
});
