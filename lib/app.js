const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { createAuth } = require('./auth');
const { renderPage, FONT_URL } = require('./render');
const { SCHEMA } = require('./schema');
const { ConflictError, ValidationError } = require('./store');

const PUBLIC = path.join(__dirname, '..', 'public');
const TYPES = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
};
const BINARY = new Set(['image/x-icon', 'image/png']);
// Only these files are ever served from disk.
const FILES = new Map(Object.entries({
  '/styles.css': 'styles.css',
  '/script.js': 'script.js',
  '/search.js': 'search.js',
  '/logo.svg': 'logo.svg',
  '/favicon.svg': 'favicon.svg',
  '/favicon.ico': 'favicon.ico',
  '/apple-touch-icon.png': 'apple-touch-icon.png',
  '/admin': 'admin/index.html',
  '/admin/admin.js': 'admin/admin.js',
  '/admin/admin.css': 'admin/admin.css',
}));
const MAX_BODY = 1024 * 1024;

const HEADERS = {
  'content-security-policy': "default-src 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'cache-control': 'no-store',
};

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function send(res, status, type, body, extra = {}) {
  const contentType = BINARY.has(type) ? type : `${type}; charset=utf-8`;
  res.writeHead(status, { ...HEADERS, 'content-type': contentType, ...extra });
  res.end(body);
}
const json = (res, status, data, extra) => send(res, status, 'application/json', JSON.stringify(data), extra);

function readJson(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      // Keep draining an oversized body so the client can read the 413.
      if (size <= MAX_BODY) chunks.push(chunk);
    });
    req.on('error', reject);
    req.on('end', () => {
      if (size > MAX_BODY) return reject(new HttpError(413, 'That is too much content.'));
      try {
        const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (body === null || typeof body !== 'object') throw new Error('not an object');
        return resolve(body);
      } catch {
        return reject(new HttpError(400, 'The request was not valid JSON.'));
      }
    });
  });
}

const sessionToken = (req) => /(?:^|;\s*)session=([a-f0-9]+)/.exec(req.headers.cookie || '')?.[1];

// Refuse writes sent by other websites.
function checkWrite(req) {
  if (!/^application\/json\b/i.test(req.headers['content-type'] || '')) {
    throw new HttpError(415, 'Send JSON.');
  }
  const { origin, host } = req.headers;
  if (origin && (!URL.canParse(origin) || new URL(origin).host !== host)) {
    throw new HttpError(403, 'Request from another site refused. If you use a proxy, it must pass the Host header through.');
  }
}

function sessionCookie(req, token, maxAge) {
  const https = req.headers['x-forwarded-proto'] === 'https';
  return `session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${https ? '; Secure' : ''}`;
}

function createApp({ store, password, now }) {
  const auth = createAuth({ password, now });
  const requireLogin = (req) => {
    if (!auth.check(sessionToken(req))) throw new HttpError(401, 'Please log in.');
  };

  const routes = {
    'GET /api/session': (req, res) => json(res, 200, { authenticated: auth.check(sessionToken(req)), enabled: auth.enabled }),
    'POST /api/login': async (req, res) => {
      checkWrite(req);
      const body = await readJson(req);
      if (!auth.enabled) throw new HttpError(503, 'Admin login is off. Set ADMIN_PASSWORD and restart the server.');
      const result = auth.login(body.password, req.socket.remoteAddress);
      if (result.status === 429) throw new HttpError(429, 'Too many wrong attempts. Wait 15 minutes.');
      if (result.status !== 200) throw new HttpError(401, 'Wrong password.');
      json(res, 200, { ok: true }, { 'set-cookie': sessionCookie(req, result.token, result.maxAge) });
    },
    'POST /api/logout': async (req, res) => {
      checkWrite(req);
      await readJson(req);
      auth.logout(sessionToken(req));
      json(res, 200, { ok: true }, { 'set-cookie': sessionCookie(req, '', 0) });
    },
    'GET /api/content': (req, res) => {
      requireLogin(req);
      json(res, 200, { ...store.read(), schema: SCHEMA, fontUrl: FONT_URL });
    },
    'PUT /api/content': async (req, res) => {
      requireLogin(req);
      checkWrite(req);
      const body = await readJson(req);
      json(res, 200, store.save(body.content, body.version));
    },
  };

  return http.createServer(async (req, res) => {
    try {
      const pathname = req.url.split('?')[0];
      const method = req.method === 'HEAD' ? 'GET' : req.method;
      const key = `${method} ${pathname}`;
      if (Object.hasOwn(routes, key)) return await routes[key](req, res);
      const file = method === 'GET' && FILES.get(pathname);
      if (file) return send(res, 200, TYPES[path.extname(file)], fs.readFileSync(path.join(PUBLIC, file)));
      if (method === 'GET' && !pathname.startsWith('/api/')) {
        const query = new URLSearchParams(req.url.slice(pathname.length));
        const page = renderPage(store.read().content, { path: pathname, query });
        if (page) return send(res, 200, 'text/html', page);
      }
      return json(res, 404, { error: 'Not found.' });
    } catch (error) {
      if (error instanceof HttpError) return json(res, error.status, { error: error.message });
      if (error instanceof ValidationError) return json(res, 422, { error: 'Some fields need attention.', errors: error.errors });
      if (error instanceof ConflictError) return json(res, 409, { error: 'The content was changed somewhere else. Reload before saving.' });
      console.error(error);
      return json(res, 500, { error: 'Something went wrong on the server.' });
    }
  });
}

module.exports = { createApp };
