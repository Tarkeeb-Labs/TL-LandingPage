const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { validate } = require('./schema');

class ConflictError extends Error {}
class ValidationError extends Error {
  constructor(errors) {
    super('Content is not valid');
    this.errors = errors;
  }
}

const versionOf = (raw) => crypto.createHash('sha256').update(raw).digest('hex').slice(0, 16);

function writeAtomic(file, data) {
  const temp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(temp, data, { mode: 0o600 });
  fs.renameSync(temp, file);
}

// All file work is synchronous, so the version check and the write in save()
// cannot be interleaved with another request.
function createStore({ dir, defaultFile, keepBackups = 50 }) {
  const file = path.join(dir, 'content.json');
  const backupDir = path.join(dir, 'backups');
  let sequence = 0;
  fs.mkdirSync(backupDir, { recursive: true });
  if (!fs.existsSync(file)) writeAtomic(file, fs.readFileSync(defaultFile));

  function load() {
    const raw = fs.readFileSync(file, 'utf8');
    return { raw, content: JSON.parse(raw), version: versionOf(raw) };
  }

  function backup(raw) {
    sequence += 1;
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    fs.writeFileSync(path.join(backupDir, `content-${stamp}-${String(sequence).padStart(6, '0')}.json`), raw, { mode: 0o600 });
    const old = fs.readdirSync(backupDir).filter((n) => n.startsWith('content-')).sort().slice(0, -keepBackups);
    for (const name of old) fs.rmSync(path.join(backupDir, name));
  }

  return {
    read() {
      const { content, version } = load();
      return { content, version };
    },
    save(content, expectedVersion) {
      const current = load();
      if (expectedVersion !== current.version) throw new ConflictError('Content changed since it was loaded');
      const { value, errors } = validate(content);
      if (errors.length) throw new ValidationError(errors);
      const raw = `${JSON.stringify(value, null, 2)}\n`;
      backup(current.raw);
      writeAtomic(file, raw);
      return { content: value, version: versionOf(raw) };
    },
  };
}

module.exports = { createStore, ConflictError, ValidationError };
