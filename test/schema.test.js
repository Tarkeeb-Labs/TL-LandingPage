const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { validate, isSafeLink, FONTS } = require('../lib/schema');
const { defaultContent } = require('./helpers');

const pathsOf = (result) => result.errors.map((e) => e.path);

test('default content is valid and unchanged by validation', () => {
  const result = validate(defaultContent());
  assert.deepStrictEqual(result.errors, []);
  assert.deepStrictEqual(result.value, defaultContent());
});

test('default slideshow words match the spec byte for byte', () => {
  const spec = fs.readFileSync(path.join(__dirname, '..', 'tarkeeb-landing-prompt.md'), 'utf8');
  const source = spec.match(/```js\n(const DEVA[\s\S]*?)```/)[1];
  const words = vm.runInNewContext(`${source}; WORDS`);
  const seeded = defaultContent().slideshow.words;
  assert.strictEqual(seeded.length, 22);
  words.forEach(([language, code, word, family, direction = 'ltr'], i) => {
    const item = seeded[i];
    assert.deepStrictEqual(
      [item.language, item.code, item.word, FONTS[item.font].family, item.direction],
      [language, code, word, family, direction],
    );
  });
});

test('default nav links to the three pages', () => {
  assert.deepStrictEqual(
    defaultContent().header.nav.map((n) => n.href),
    ['/about', '/use-cases', '/team', '/contact'],
  );
});

test('safe links are accepted', () => {
  for (const href of ['#contact', '/products/a', 'https://example.com/x?y=1', 'http://example.com', 'mailto:a@b.in', 'tel:+911234567890']) {
    assert.ok(isSafeLink(href), href);
  }
});

test('dangerous or malformed links are rejected', () => {
  for (const href of ['javascript:alert(1)', 'JavaScript:alert(1)', ' javascript:alert(1)', 'java\tscript:alert(1)', 'data:text/html,x', 'vbscript:x', '//evil.com', '/\\evil.com', 'example.com', 'https://', '']) {
    assert.ok(!isSafeLink(href), JSON.stringify(href));
  }
});

test('an unsafe nav link is reported at its path', () => {
  const content = defaultContent();
  content.header.nav[1].href = 'javascript:alert(1)';
  assert.deepStrictEqual(pathsOf(validate(content)), ['header.nav.1.href']);
});

test('a missing required field is reported', () => {
  const content = defaultContent();
  content.hero.title = '   ';
  assert.deepStrictEqual(pathsOf(validate(content)), ['hero.title']);
});

test('a use case may leave the link empty', () => {
  for (const destination of ['product', 'project', 'tarkeeb']) {
    const content = defaultContent();
    content.useCases.items = [{ ...content.useCases.items[0], destination, link: '' }];
    assert.deepStrictEqual(validate(content).errors, []);
  }
});

test('unknown keys are dropped', () => {
  const content = defaultContent();
  content.hacked = true;
  content.hero.extra = 'x';
  const { value } = validate(content);
  assert.ok(!('hacked' in value));
  assert.ok(!('extra' in value.hero));
});

test('wrong types are reported instead of coerced', () => {
  const content = defaultContent();
  content.about.visible = 'yes';
  content.header.nav = 'none';
  content.hero.title = 42;
  assert.deepStrictEqual(pathsOf(validate(content)).sort(), ['about.visible', 'header.nav', 'hero.title']);
});

test('non-object input is rejected', () => {
  for (const input of [null, [], 'x', 5]) {
    assert.ok(validate(input).errors.length > 0);
  }
});

test('an option outside the list is rejected', () => {
  const content = defaultContent();
  content.slideshow.words[0].font = 'comic';
  content.useCases.items[0].destination = 'elsewhere';
  assert.deepStrictEqual(
    pathsOf(validate(content)).sort(),
    ['slideshow.words.0.font', 'useCases.items.0.destination'],
  );
});

test('over-long text and over-long lists are rejected', () => {
  const content = defaultContent();
  content.hero.title = 'a'.repeat(5000);
  content.steps.items = Array.from({ length: 500 }, () => ({ heading: 'h', text: 't' }));
  assert.deepStrictEqual(pathsOf(validate(content)).sort(), ['hero.title', 'steps.items']);
});

test('section link names allow only lowercase letters, digits and hyphens', () => {
  const content = defaultContent();
  content.extraSections = [{ anchor: 'Bad Name', heading: 'H', text: '', buttonLabel: '', buttonLink: '' }];
  assert.deepStrictEqual(pathsOf(validate(content)), ['extraSections.0.anchor']);
});
