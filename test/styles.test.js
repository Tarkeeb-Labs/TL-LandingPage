const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { FONTS } = require('../lib/schema');

test('every selectable script font has a matching style rule', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'public', 'styles.css'), 'utf8');
  for (const [key, { family }] of Object.entries(FONTS)) {
    assert.ok(css.includes(`.font-${key} { font-family: ${family};`), key);
  }
});
