const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { createApp } = require('../lib/app');
const { createStore } = require('../lib/store');
const { DEFAULT_FILE, tempDir } = require('./helpers');

const PASSWORD = 'test-password-for-suite';

async function start(t, options = {}) {
  const store = createStore({ dir: tempDir(), defaultFile: DEFAULT_FILE });
  const server = createApp({ store, password: PASSWORD, ...options });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return `http://127.0.0.1:${server.address().port}`;
}

const send = (base, url, method, body, headers = {}) => fetch(base + url, {
  method,
  headers: { 'content-type': 'application/json', ...headers },
  body: body === undefined ? undefined : JSON.stringify(body),
});

async function login(base) {
  const res = await send(base, '/api/login', 'POST', { password: PASSWORD });
  assert.strictEqual(res.status, 200);
  return res.headers.get('set-cookie').split(';')[0];
}

const getContent = async (base, cookie) => (await fetch(`${base}/api/content`, { headers: { cookie } })).json();

// fetch() normalises paths and forbids some headers, so use http for raw requests.
const raw = (base, path, headers = {}) => new Promise((resolve, reject) => {
  const { hostname, port } = new URL(base);
  http.get({ hostname, port, path, headers }, (res) => { res.resume(); resolve(res.statusCode); }).on('error', reject);
});

test('serves the landing page and its assets with security headers', async (t) => {
  const base = await start(t);
  const page = await fetch(`${base}/`);
  assert.strictEqual(page.status, 200);
  assert.match(page.headers.get('content-type'), /text\/html; charset=utf-8/);
  assert.match(page.headers.get('content-security-policy'), /script-src 'self'/);
  assert.strictEqual(page.headers.get('x-content-type-options'), 'nosniff');
  assert.match(await page.text(), /href="\/use-cases"/);
  for (const url of ['/about', '/use-cases', '/use-cases?sector=defence', '/use-cases/shruti?tab=details', '/contact']) {
    assert.strictEqual((await fetch(base + url)).status, 200, url);
  }
  for (const asset of ['/styles.css', '/script.js', '/search.js', '/admin', '/admin/admin.js', '/admin/admin.css']) {
    assert.strictEqual((await fetch(base + asset)).status, 200, asset);
  }
});

test('serves the logo and icons unaltered with their content types', async (t) => {
  const base = await start(t);
  for (const [url, type] of [
    ['/logo.svg', 'image/svg+xml; charset=utf-8'],
    ['/favicon.svg', 'image/svg+xml; charset=utf-8'],
    ['/favicon.ico', 'image/x-icon'],
    ['/apple-touch-icon.png', 'image/png'],
  ]) {
    const res = await fetch(base + url);
    assert.strictEqual(res.status, 200, url);
    assert.strictEqual(res.headers.get('content-type'), type, url);
    const onDisk = fs.readFileSync(path.join(__dirname, '..', 'public', url));
    assert.deepStrictEqual(Buffer.from(await res.arrayBuffer()), onDisk, url);
  }
});

test('does not serve files outside the public list', async (t) => {
  const base = await start(t);
  for (const path of ['/server.js', '/.env', '/data/content.json', '/../package.json', '/%2e%2e/package.json', '/admin/../../lib/auth.js', '/__proto__', '/constructor']) {
    assert.strictEqual(await raw(base, path), 404, path);
  }
});

test('content API needs a login', async (t) => {
  const base = await start(t);
  assert.strictEqual((await fetch(`${base}/api/content`)).status, 401);
  assert.strictEqual((await send(base, '/api/content', 'PUT', {})).status, 401);
  assert.strictEqual((await fetch(`${base}/api/content`, { headers: { cookie: 'session=forged' } })).status, 401);
});

test('a wrong password is refused', async (t) => {
  const base = await start(t);
  const res = await send(base, '/api/login', 'POST', { password: 'nope' });
  assert.strictEqual(res.status, 401);
  assert.strictEqual(res.headers.get('set-cookie'), null);
});

test('the session cookie is HttpOnly and SameSite=Strict, Secure behind HTTPS', async (t) => {
  const base = await start(t);
  const plain = (await send(base, '/api/login', 'POST', { password: PASSWORD })).headers.get('set-cookie');
  assert.match(plain, /HttpOnly/);
  assert.match(plain, /SameSite=Strict/);
  assert.doesNotMatch(plain, /Secure/);
  const secure = (await send(base, '/api/login', 'POST', { password: PASSWORD }, { 'x-forwarded-proto': 'https' })).headers.get('set-cookie');
  assert.match(secure, /Secure/);
});

test('repeated failures lock out further attempts for a while', async (t) => {
  let clock = 1_000_000;
  const base = await start(t, { now: () => clock });
  for (let i = 0; i < 5; i += 1) {
    assert.strictEqual((await send(base, '/api/login', 'POST', { password: 'nope' })).status, 401);
  }
  assert.strictEqual((await send(base, '/api/login', 'POST', { password: PASSWORD })).status, 429);
  clock += 16 * 60 * 1000;
  assert.strictEqual((await send(base, '/api/login', 'POST', { password: PASSWORD })).status, 200);
});

test('sessions expire', async (t) => {
  let clock = 1_000_000;
  const base = await start(t, { now: () => clock });
  const cookie = await login(base);
  clock += 9 * 60 * 60 * 1000;
  assert.strictEqual((await fetch(`${base}/api/content`, { headers: { cookie } })).status, 401);
});

test('logout ends the session', async (t) => {
  const base = await start(t);
  const cookie = await login(base);
  assert.strictEqual((await send(base, '/api/logout', 'POST', {}, { cookie })).status, 200);
  assert.strictEqual((await fetch(`${base}/api/content`, { headers: { cookie } })).status, 401);
});

test('a save shows up on the public page', async (t) => {
  const base = await start(t);
  const cookie = await login(base);
  const { content, version, schema } = await getContent(base, cookie);
  assert.ok(schema.useCases);
  content.useCases.items.push({ title: 'Added from admin', description: 'D', destination: 'tarkeeb', destinationName: '', link: '', linkLabel: '' });
  const res = await send(base, '/api/content', 'PUT', { content, version }, { cookie });
  assert.strictEqual(res.status, 200);
  assert.match(await (await fetch(`${base}/use-cases`)).text(), /Added from admin/);
});

test('invalid content returns 422 with field paths', async (t) => {
  const base = await start(t);
  const cookie = await login(base);
  const { content, version } = await getContent(base, cookie);
  content.hero.title = '';
  const res = await send(base, '/api/content', 'PUT', { content, version }, { cookie });
  assert.strictEqual(res.status, 422);
  assert.strictEqual((await res.json()).errors[0].path, 'hero.title');
});

test('a stale save returns 409', async (t) => {
  const base = await start(t);
  const cookie = await login(base);
  const { content } = await getContent(base, cookie);
  const res = await send(base, '/api/content', 'PUT', { content, version: 'old' }, { cookie });
  assert.strictEqual(res.status, 409);
});

test('writes from another origin or without a JSON body type are refused', async (t) => {
  const base = await start(t);
  const cookie = await login(base);
  const { content, version } = await getContent(base, cookie);
  const cross = await send(base, '/api/content', 'PUT', { content, version }, { cookie, origin: 'https://evil.example' });
  assert.strictEqual(cross.status, 403);
  const form = await send(base, '/api/content', 'PUT', { content, version }, { cookie, 'content-type': 'text/plain' });
  assert.strictEqual(form.status, 415);
  const same = await send(base, '/api/content', 'PUT', { content, version }, { cookie, origin: base });
  assert.strictEqual(same.status, 200);
});

test('malformed and oversized bodies are refused', async (t) => {
  const base = await start(t);
  const bad = await fetch(`${base}/api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{nope' });
  assert.strictEqual(bad.status, 400);
  const nul = await send(base, '/api/login', 'POST', null);
  assert.strictEqual(nul.status, 400);
  const big = await send(base, '/api/login', 'POST', { password: 'a'.repeat(2_000_000) });
  assert.strictEqual(big.status, 413);
});

test('admin login is disabled when no password is configured', async (t) => {
  const base = await start(t, { password: '' });
  const res = await send(base, '/api/login', 'POST', { password: '' });
  assert.strictEqual(res.status, 503);
});
