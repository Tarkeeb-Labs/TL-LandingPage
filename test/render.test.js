const test = require('node:test');
const assert = require('node:assert');
const { renderPage } = require('../lib/render');
const { defaultContent } = require('./helpers');

const count = (html, needle) => html.split(needle).length - 1;

test('the page carries the required head tags', () => {
  const html = renderPage(defaultContent());
  assert.match(html, /^<!doctype html>\n<html lang="en">/);
  assert.ok(html.includes('<meta charset="utf-8">'));
  assert.ok(html.includes('name="viewport"'));
  assert.ok(html.includes('<title>Tarkeeb Labs</title>'));
});

test('every slideshow word renders with lang, dir and a hidden-from-readers item', () => {
  const content = defaultContent();
  const html = renderPage(content);
  assert.strictEqual(count(html, 'class="word-item" aria-hidden="true"'), 22);
  for (const w of content.slideshow.words) {
    assert.ok(html.includes(`lang="${w.code}" dir="${w.direction}">${w.word}</span>`), w.language);
  }
});

test('all editable text is HTML escaped', () => {
  const content = defaultContent();
  content.hero.title = '<script>alert(1)</script>';
  content.header.brand = '"><img src=x onerror=alert(1)>';
  content.useCases.items[0].destinationName = 'Product name';
  content.useCases.items[0].link = 'https://example.com/?a="b"&c=<d>';
  const html = renderPage(content) + renderPage(content, { path: '/use-cases/product-name' });
  assert.ok(!html.includes('<script>alert'));
  assert.ok(!html.includes('<img src=x'));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(html.includes('href="https://example.com/?a=&quot;b&quot;&amp;c=&lt;d&gt;"'));
});

test('an unsafe link that reached the file is never rendered', () => {
  const content = defaultContent();
  content.useCases.items[0].destinationName = 'Product name';
  content.useCases.items[0].link = 'javascript:alert(1)';
  assert.ok(!renderPage(content, { path: '/use-cases/product-name' }).includes('javascript:'));
});

test('hiding the slideshow removes it and its button', () => {
  const content = defaultContent();
  content.slideshow.visible = false;
  const html = renderPage(content);
  assert.ok(!html.includes('word-item'));
  assert.ok(!html.includes('slideshow-toggle'));
});

test('the header shows the logo, described by the brand name', () => {
  const html = renderPage(defaultContent());
  assert.match(html, /<header[^>]*>\n<a class="brand" href="\/"><img src="\/logo\.svg" alt="Tarkeeb Labs" width="1206" height="202"><\/a>/);
});

test('the logo description is escaped', () => {
  const content = defaultContent();
  content.header.brand = 'A "B" <C>';
  assert.ok(renderPage(content).includes('alt="A &quot;B&quot; &lt;C&gt;"'));
});

test('the head links the favicons', () => {
  const html = renderPage(defaultContent());
  for (const tag of [
    '<link rel="icon" href="/favicon.ico" sizes="32x32">',
    '<link rel="icon" href="/favicon.svg" type="image/svg+xml">',
    '<link rel="apple-touch-icon" href="/apple-touch-icon.png">',
  ]) assert.ok(html.includes(tag), tag);
});

const page = (content, path, query = '') => renderPage(content, { path, query: new URLSearchParams(query) });
const useCase = (extra) => ({
  title: 'T', description: '', destination: 'product', destinationName: 'P',
  link: '', linkLabel: '', sectors: '', details: '', ...extra,
});
const withItems = (...items) => {
  const content = defaultContent();
  content.useCases.items = items.map(useCase);
  return content;
};

test('each nav page exists and marks itself as current', () => {
  const content = defaultContent();
  for (const path of ['/use-cases', '/about', '/team', '/contact']) {
    assert.match(page(content, path), new RegExp(`<a aria-current="page"[^>]* href="${path}"`), path);
  }
  assert.strictEqual(page(content, '/nowhere'), null);
});

test('the Team page lists the team, and can hide it', () => {
  const content = defaultContent();
  content.team.members = [{ name: 'Asha Rao', role: 'Founder', bio: 'Builds <tools>.' }];
  const html = page(content, '/team');
  assert.ok(html.includes('<h2>Asha Rao</h2>'));
  assert.ok(html.includes('>AR</span>'));
  assert.ok(html.includes('Builds &lt;tools&gt;.'));
  content.team.visible = false;
  assert.strictEqual(page(content, '/team'), null);
  assert.ok(!page(content, '/').includes('href="/team"'));
});

test('old section links now lead to their pages', () => {
  const content = defaultContent();
  content.hero.buttonLink = '#contact';
  assert.match(page(content, '/'), /<a class="button" href="\/contact">/);
});

test('a hidden page disappears along with links that point to it', () => {
  const content = defaultContent();
  content.contact.visible = false;
  assert.strictEqual(page(content, '/contact'), null);
  assert.ok(!page(content, '/').includes('href="/contact"'));
  content.useCases.visible = false;
  assert.strictEqual(page(content, '/use-cases'), null);
  assert.ok(!page(content, '/').includes('href="/use-cases'));
});

test('a sector tab shows only the use cases in that sector', () => {
  const content = withItems(
    { destinationName: 'Alpha', sectors: 'Health, Defence' },
    { destinationName: 'Beta', sectors: ' Health ,, Health' },
  );
  const all = page(content, '/use-cases');
  assert.ok(all.includes('href="/use-cases/alpha"') && all.includes('href="/use-cases/beta"'));
  const defence = page(content, '/use-cases', 'sector=defence');
  assert.ok(defence.includes('href="/use-cases/alpha"'));
  assert.ok(!defence.includes('href="/use-cases/beta"'));
  assert.match(defence, /href="\/use-cases\?sector=defence" aria-current="page"/);
  assert.ok(page(content, '/use-cases', 'sector=unknown').includes('2 shown'));
});

test('use cases with the same name get separate pages', () => {
  const content = withItems({ title: 'First' }, { title: 'Second' });
  assert.match(page(content, '/use-cases/p'), /<h1>First<\/h1>/);
  assert.match(page(content, '/use-cases/p-2'), /<h1>Second<\/h1>/);
  assert.strictEqual(page(content, '/use-cases/p-3'), null);
});

test('the Details tab lists label and value, escaped', () => {
  const content = withItems({ description: 'About it', details: 'Edge Deployment: Yes\n\nNote: needs <b>: once\nplain line' });
  const details = page(content, '/use-cases/p', 'tab=details');
  assert.ok(details.includes('<dt>Edge Deployment</dt><dd>Yes</dd>'));
  assert.ok(details.includes('<dt>Note</dt><dd>needs &lt;b&gt;: once</dd>'));
  assert.ok(details.includes('<dt></dt><dd>plain line</dd>'));
  assert.ok(!details.includes('<p class="lead">About it</p>'));
  assert.ok(page(content, '/use-cases/p').includes('<p class="lead">About it</p>'));
});

test('a use case without details has no tabs', () => {
  assert.ok(!page(withItems({}), '/use-cases/p').includes('class="tabs"'));
});

test('the button on a use case goes to its link, or to Contact without one', () => {
  const content = withItems(
    { destinationName: 'Alpha', link: 'https://example.com/alpha' },
    { destinationName: 'Beta' },
    { destinationName: 'Gamma', link: '/g', linkLabel: 'See Gamma' },
  );
  assert.match(page(content, '/use-cases/alpha'), /href="https:\/\/example\.com\/alpha">View product</);
  assert.match(page(content, '/use-cases/beta'), /href="\/contact">Talk to Tarkeeb Labs</);
  assert.match(page(content, '/use-cases/gamma'), /href="\/g">See Gamma</);
});

test('an email address in the text is a link that starts a new message', () => {
  const content = defaultContent();
  content.contact.text = 'Write to us at hello@example.co.in. <b>';
  const html = page(content, '/contact');
  assert.ok(html.includes('<a class="email" href="mailto:hello@example.co.in?subject=A%20problem%20for%20Tarkeeb%20Labs">hello@example.co.in</a>. &lt;b&gt;'));
});

test('blank lines split text into paragraphs', () => {
  const content = defaultContent();
  content.about.text = 'First.\n\nSecond.\n  \nThird.';
  const html = page(content, '/about');
  for (const p of ['<p>First.</p>', '<p>Second.</p>', '<p>Third.</p>']) assert.ok(html.includes(p), p);
});

test('extra sections sit on the home page with unique link names', () => {
  const content = defaultContent();
  const section = { text: 'Body', buttonLabel: 'Go', buttonLink: '#about' };
  content.extraSections = [
    { ...section, anchor: 'news', heading: 'News' },
    { ...section, anchor: 'about', heading: 'Clash' },
    { ...section, anchor: '', heading: 'Unnamed' },
  ];
  content.header.nav.push({ label: 'News', href: '#news' });
  const html = page(content, '/');
  for (const id of ['news', 'about-2', 'section-3']) assert.ok(html.includes(`id="${id}"`), id);
  assert.ok(page(content, '/about').includes('href="/#news"'));
});
