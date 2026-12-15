const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { createStore, ConflictError, ValidationError } = require('../lib/store');
const { DEFAULT_FILE, defaultContent, tempDir } = require('./helpers');

const makeStore = (options = {}) => {
  const dir = tempDir();
  return { dir, store: createStore({ dir, defaultFile: DEFAULT_FILE, ...options }) };
};
const backups = (dir) => fs.readdirSync(path.join(dir, 'backups'));

test('first read seeds the content file from the defaults', () => {
  const { dir, store } = makeStore();
  assert.deepStrictEqual(store.read().content, defaultContent());
  assert.ok(fs.existsSync(path.join(dir, 'content.json')));
});

test('save persists across store instances', () => {
  const { dir, store } = makeStore();
  const { content, version } = store.read();
  content.hero.title = 'New title';
  const saved = store.save(content, version);
  assert.notStrictEqual(saved.version, version);
  const reopened = createStore({ dir, defaultFile: DEFAULT_FILE }).read();
  assert.strictEqual(reopened.content.hero.title, 'New title');
  assert.strictEqual(reopened.version, saved.version);
});

test('saving from a stale version is refused', () => {
  const { store } = makeStore();
  const first = store.read();
  first.content.hero.title = 'One';
  store.save(first.content, first.version);
  first.content.hero.title = 'Two';
  assert.throws(() => store.save(first.content, first.version), ConflictError);
  assert.strictEqual(store.read().content.hero.title, 'One');
});

test('invalid content is refused and nothing changes', () => {
  const { store } = makeStore();
  const { content, version } = store.read();
  content.hero.title = '';
  assert.throws(() => store.save(content, version), (error) => {
    assert.ok(error instanceof ValidationError);
    assert.strictEqual(error.errors[0].path, 'hero.title');
    return true;
  });
  assert.strictEqual(store.read().version, version);
});

test('each save keeps the previous version as a backup, up to the limit', () => {
  const { dir, store } = makeStore({ keepBackups: 3 });
  for (let i = 0; i < 5; i += 1) {
    const { content, version } = store.read();
    content.hero.title = `Title ${i}`;
    store.save(content, version);
  }
  const files = backups(dir).sort();
  assert.strictEqual(files.length, 3);
  const newest = JSON.parse(fs.readFileSync(path.join(dir, 'backups', files.at(-1)), 'utf8'));
  assert.strictEqual(newest.hero.title, 'Title 3');
});

test('a corrupt content file raises instead of being overwritten', () => {
  const { dir, store } = makeStore();
  fs.writeFileSync(path.join(dir, 'content.json'), '{ broken');
  assert.throws(() => store.read());
  assert.strictEqual(fs.readFileSync(path.join(dir, 'content.json'), 'utf8'), '{ broken');
});
