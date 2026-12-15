const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SOURCE = fs.readFileSync(path.join(__dirname, '..', 'public', 'script.js'), 'utf8');

// Just enough of the page for the slideshow script.
function run({ words = 22, reducedMotion = false } = {}) {
  const items = Array.from({ length: words }, () => {
    const language = { style: {} };
    return { style: {}, language, querySelector: () => language };
  });
  const button = { hidden: true, textContent: 'Pause', addEventListener: (_, fn) => { button.click = fn; } };
  let tick = null;
  let delay = null;
  vm.runInNewContext(SOURCE, {
    document: {
      querySelector: (selector) => (selector === '.slideshow' ? { querySelectorAll: () => items } : button),
    },
    window: { matchMedia: () => ({ matches: reducedMotion }) },
    setInterval: (fn, ms) => { tick = fn; delay = ms; return 1; },
    clearInterval: () => { tick = null; },
  });
  const centred = () => items.findIndex((i) => i.style.transform === 'translateY(0px)');
  return { items, button, centred, advance: () => tick?.(), playing: () => tick !== null, delay: () => delay };
}

test('starts on the first word with its neighbours faded', () => {
  const { items, centred } = run();
  assert.strictEqual(centred(), 0);
  assert.deepStrictEqual(
    [items[0], items[1], items[21], items[2]].map((i) => [i.style.transform, i.style.opacity, i.language.style.opacity]),
    [['translateY(0px)', '1', '1'], ['translateY(140px)', '0.18', '0'], ['translateY(-140px)', '0.18', '0'], ['translateY(280px)', '0', '0']],
  );
});

test('advances every 2 seconds and loops past the last word', () => {
  const show = run();
  assert.strictEqual(show.delay(), 2000);
  for (let step = 1; step <= 45; step += 1) {
    show.advance();
    assert.strictEqual(show.centred(), step % 22);
  }
});

test('visible words always slide; only far-off ones jump', () => {
  const show = run();
  for (let step = 0; step < 45; step += 1) {
    show.advance();
    for (const item of show.items) {
      if (item.style.opacity !== '0') assert.strictEqual(item.style.transition, '');
    }
  }
});

test('a short list never slides a word across the middle', () => {
  const show = run({ words: 3 });
  show.advance();
  assert.deepStrictEqual(show.items.map((i) => i.style.transition), ['', '', 'none']);
});

test('the button pauses and resumes', () => {
  const show = run();
  show.button.click();
  assert.strictEqual(show.button.textContent, 'Play');
  assert.ok(!show.playing());
  show.button.click();
  assert.strictEqual(show.button.textContent, 'Pause');
  show.advance();
  assert.strictEqual(show.centred(), 1);
});

test('reduced motion starts paused', () => {
  const show = run({ reducedMotion: true });
  assert.ok(!show.playing());
  assert.strictEqual(show.button.textContent, 'Play');
  assert.strictEqual(show.button.hidden, false);
});

test('a single word needs no button', () => {
  const show = run({ words: 1 });
  assert.strictEqual(show.button.hidden, true);
  assert.ok(!show.playing());
});
