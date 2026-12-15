const crypto = require('node:crypto');

const SESSION_MS = 8 * 60 * 60 * 1000;
const LOCK_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;

const digest = (value) => crypto.createHash('sha256').update(value).digest();

// Sessions and failure counts live in memory: a restart logs everyone out.
function createAuth({ password, now = Date.now }) {
  const sessions = new Map();
  const failures = new Map();

  return {
    enabled: Boolean(password),
    login(candidate, client) {
      const recent = failures.get(client);
      if (recent && now() - recent.since >= LOCK_MS) failures.delete(client);
      const record = failures.get(client);
      if (record && record.count >= MAX_FAILURES) return { status: 429 };
      if (typeof candidate !== 'string' || !crypto.timingSafeEqual(digest(candidate), digest(password))) {
        failures.set(client, { count: (record?.count || 0) + 1, since: record?.since ?? now() });
        return { status: 401 };
      }
      failures.delete(client);
      for (const [token, expires] of sessions) if (expires <= now()) sessions.delete(token);
      const token = crypto.randomBytes(32).toString('hex');
      sessions.set(token, now() + SESSION_MS);
      return { status: 200, token, maxAge: SESSION_MS / 1000 };
    },
    check(token) {
      const expires = sessions.get(token);
      return expires !== undefined && expires > now();
    },
    logout(token) {
      sessions.delete(token);
    },
  };
}

module.exports = { createAuth };
