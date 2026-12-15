const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const read = (name) => fs.readFileSync(path.join(__dirname, '..', 'public', name));

test('the SVGs are pure vector paths with nothing external or active', () => {
  for (const name of ['logo.svg', 'favicon.svg']) {
    const svg = read(name).toString('utf8');
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="/, name);
    assert.ok(svg.includes('<path '), name);
    assert.doesNotMatch(svg, /<(script|image|text|style|foreignObject)\b|href=|data:|\son\w+=/i, name);
  }
});

test('the favicon is square', () => {
  const [, , width, height] = read('favicon.svg').toString('utf8').match(/viewBox="([^"]+)"/)[1].split(' ');
  assert.strictEqual(width, height);
});

test('the ICO holds 16, 32 and 48 pixel icons', () => {
  const ico = read('favicon.ico');
  assert.strictEqual(ico.readUInt16LE(2), 1);
  const sizes = Array.from({ length: ico.readUInt16LE(4) }, (_, i) => ico[6 + i * 16]);
  assert.deepStrictEqual(sizes.sort((a, b) => a - b), [16, 32, 48]);
});

test('the touch icon is a 180 pixel PNG', () => {
  const png = read('apple-touch-icon.png');
  assert.strictEqual(png.subarray(1, 4).toString(), 'PNG');
  assert.deepStrictEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [180, 180]);
});
