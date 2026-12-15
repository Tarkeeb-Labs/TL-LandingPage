const { isSafeLink } = require('./schema');

const FONT_URL = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Noto+Naskh+Arabic:wght@500&family=Noto+Nastaliq+Urdu:wght@500&family=Noto+Sans+Bengali:wght@500&family=Noto+Sans+Devanagari:wght@500&family=Noto+Sans+Gujarati:wght@500&family=Noto+Sans+Gurmukhi:wght@500&family=Noto+Sans+Kannada:wght@500&family=Noto+Sans+Malayalam:wght@500&family=Noto+Sans+Meetei+Mayek:wght@500&family=Noto+Sans+Ol+Chiki:wght@500&family=Noto+Sans+Oriya:wght@500&family=Noto+Sans+Tamil:wght@500&family=Noto+Sans+Telugu:wght@500&display=swap';

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
// Apostrophes only need escaping inside attributes, which are always double-quoted here.
const escapeText = (value) => String(value).replace(/[&<>"]/g, (c) => ENTITIES[c]);
const escapeAttr = (value) => String(value).replace(/[&<>"']/g, (c) => ENTITIES[c]);

// any email address written in the text becomes a bold link that opens a new message
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g;
const EMAIL_SUBJECT = 'A problem for Tarkeeb Labs';
const linkEmails = (html) => html.replace(EMAIL, `<a class="email" href="mailto:$&?subject=${encodeURIComponent(EMAIL_SUBJECT)}">$&</a>`);

const paragraphs = (value, className = '') => String(value)
  .split(/\n\s*\n/)
  .map((p) => p.trim())
  .filter(Boolean)
  .map((p) => `<p${className ? ` class="${className}"` : ''}>${linkEmails(escapeText(p))}</p>`)
  .join('\n');

const showsUseCases = (c) => c.useCases.visible && c.useCases.items.length > 0;
const showsSteps = (c) => c.steps.visible && c.steps.items.length > 0;

const sectorsOf = (item) => [...new Set(String(item.sectors || '').split(',').map((s) => s.trim()).filter(Boolean))];

// "Label: Value" per line; a line without a colon is shown as it is.
function detailList(value) {
  const rows = String(value || '').split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
    const at = line.indexOf(':');
    const [label, text] = at < 0 ? ['', line] : [line.slice(0, at).trim(), line.slice(at + 1).trim()];
    return `<div><dt>${escapeText(label)}</dt><dd>${escapeText(text)}</dd></div>`;
  });
  return rows.length ? `<dl class="use-case-details">
${rows.join('\n')}
</dl>` : '';
}

const slugify = (value) => String(value).normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

function unique(base, taken) {
  let id = base;
  for (let n = 2; taken.has(id); n += 1) id = `${base}-${n}`;
  taken.add(id);
  return id;
}

function sectionIds(content) {
  const taken = new Set(['about', 'steps', 'use-cases', 'contact']);
  return content.extraSections.map((section, i) => unique(section.anchor || `section-${i + 1}`, taken));
}

// Everything the pages need to know about the use cases.
function catalogue(content) {
  const taken = new Set();
  const products = (showsUseCases(content) ? content.useCases.items : []).map((item, i) => {
    const name = item.destinationName || item.title;
    return { ...item, name, slug: unique(slugify(name) || `item-${i + 1}`, taken), sectorNames: sectorsOf(item) };
  });
  const sectors = new Map();
  const sectorSlugs = new Set();
  for (const product of products) {
    for (const name of product.sectorNames) {
      if (!sectors.has(name)) sectors.set(name, { name, slug: unique(slugify(name) || 'sector', sectorSlugs), products: [] });
      sectors.get(name).products.push(product);
    }
  }
  return { products, sectors: [...sectors.values()] };
}

const DEFAULT_LABELS = { product: 'View product', project: 'View project', tarkeeb: 'Talk to Tarkeeb Labs' };
const KINDS = { product: 'Product', project: 'Project', tarkeeb: 'Tarkeeb' };
const kindLine = (item) => [KINDS[item.destination], item.destinationName].filter(Boolean).join(' · ');
const BADGES = 3;

function createSite(content) {
  const { header, about, contact, team, useCases, extraSections } = content;
  const { products, sectors } = catalogue(content);
  const pages = {
    '/about': about.visible || showsSteps(content),
    '/use-cases': products.length > 0,
    '/team': team.visible && team.members.length > 0,
    '/contact': contact.visible,
  };
  const extraIds = sectionIds(content);
  // The editable links were written for one long page, so "#contact" now means the Contact page.
  const moved = { '#about': '/about', '#steps': '/about#steps', '#use-cases': '/use-cases', '#team': '/team', '#contact': '/contact' };
  const resolve = (href) => {
    if (!isSafeLink(href)) return '';
    if (href === '#') return '/';
    if (Object.hasOwn(moved, href)) return pages[moved[href].split('#')[0]] ? moved[href] : '';
    if (href.startsWith('#')) return extraIds.includes(href.slice(1)) ? `/${href}` : '';
    if (Object.hasOwn(pages, href) && !pages[href]) return '';
    return href;
  };
  const link = (href, label, attributes = '') => {
    const to = resolve(href);
    return label && to ? `<a${attributes} href="${escapeAttr(to)}">${escapeText(label)}</a>` : '';
  };
  const navLink = (n, path) => {
    const to = resolve(n.href);
    const current = to === path || (to === '/use-cases' && path.startsWith('/use-cases/'));
    const attributes = `${current ? ' aria-current="page"' : ''}${to === '/contact' ? ' class="nav-contact"' : ''}`;
    return link(n.href, n.label, attributes);
  };
  // Contact sits on the right; every other link is grouped so it can be centred
  const nav = (path) => {
    const isContact = (n) => resolve(n.href) === '/contact';
    const html = (items) => items.map((n) => navLink(n, path)).filter(Boolean).join('\n');
    return `<div class="nav-links">\n${html(header.nav.filter((n) => !isContact(n)))}\n</div>\n${html(header.nav.filter(isContact))}`;
  };
  return { content, products, sectors, pages, extraIds, link, nav };
}

const pageTitle = (heading, lead = '') => `<div class="page-title">
<h1>${escapeText(heading)}</h1>
${lead}
</div>`;

function extraBlocks({ content, extraIds, link }) {
  return content.extraSections.map((s, i) => `<section class="stack" id="${escapeAttr(extraIds[i])}">
<h2>${escapeText(s.heading)}</h2>
${paragraphs(s.text, 'lead')}
${link(s.buttonLink, s.buttonLabel, ' class="button"')}
</section>`).join('\n');
}

function homePage(site) {
  const { hero, slideshow, useCases } = site.content;
  const words = slideshow.words.map((w) => `<div class="word-item" aria-hidden="true">
<span class="word font-${escapeAttr(w.font)}" lang="${escapeAttr(w.code)}" dir="${w.direction === 'rtl' ? 'rtl' : 'ltr'}">${escapeText(w.word)}</span>
<span class="word-language">${escapeText(w.language)}</span>
</div>`).join('\n');
  const slides = slideshow.visible && slideshow.words.length ? `<div class="hero-slides">
<div class="slideshow" role="img" aria-label="${escapeAttr(slideshow.description)}">
${words}
</div>
<button type="button" class="slideshow-toggle" hidden>Pause</button>
</div>` : '';
  const tiles = site.sectors.length ? `<section class="stack" id="sectors">
<h2>Browse by sector</h2>
<ul class="tiles">
${site.sectors.map((s) => `<li><a href="/use-cases?sector=${s.slug}">
<strong>${escapeText(s.name)}</strong>
<span>${escapeText(s.products.map((p) => p.name).join(', '))}</span>
</a></li>`).join('\n')}
</ul>
<a class="more" href="/use-cases">All ${escapeText(useCases.heading)}</a>
</section>` : (site.products.length ? `<section class="stack"><a class="more" href="/use-cases">All ${escapeText(useCases.heading)}</a></section>` : '');

  return `<div class="hero">
<div class="hero-text">
<h1>${escapeText(hero.title)}</h1>
${paragraphs(hero.text, 'hero-lead')}
${site.link(hero.buttonLink, hero.buttonLabel, ' class="button"')}
</div>
${slides}
</div>
${tiles}
${extraBlocks(site)}`;
}

function aboutPage(site) {
  const { about, steps } = site.content;
  const intro = about.visible ? `<section class="split" id="about">
<h1>${escapeText(about.heading)}</h1>
<div class="split-text">
${paragraphs(about.text)}
</div>
</section>` : '';
  const list = showsSteps(site.content) ? `<section class="steps" id="steps">
${steps.items.map((s) => `<div>
<h2>${escapeText(s.heading)}</h2>
${paragraphs(s.text)}
</div>`).join('\n')}
</section>` : '';
  return `${intro}\n${list}`;
}

function teamPage(site) {
  const { team } = site.content;
  const initials = (name) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => [...w][0].toUpperCase()).join('');
  return `<section class="team" id="team">
<h1>${escapeText(team.heading)}</h1>
<ul>
${team.members.map((m) => `<li>
<span class="avatar" aria-hidden="true">${escapeText(initials(m.name))}</span>
<h2>${escapeText(m.name)}</h2>
${m.role ? `<p class="role">${escapeText(m.role)}</p>` : ''}
${paragraphs(m.bio)}
</li>`).join('\n')}
</ul>
</section>`;
}

function card(site, product, i) {
  const badges = String(product.details || '').split('\n').map((l) => l.replace(/\s*\(.*\)\s*$/, '').trim()).filter(Boolean).slice(0, BADGES);
  return `<li class="use-case" data-sectors="${escapeAttr(product.sectorNames.join(' '))}">
<p class="use-case-target">${escapeText(KINDS[product.destination] || '')}</p>
<h2><a href="/use-cases/${product.slug}">${escapeText(product.name)}</a></h2>
${product.title === product.name ? '' : `<p class="one-liner">${escapeText(product.title)}</p>`}
${paragraphs(product.description)}
${badges.length ? `<ul class="badges">${badges.map((b) => `<li>${escapeText(b)}</li>`).join('')}</ul>` : ''}
</li>`;
}

function listPage(site, query) {
  const { useCases } = site.content;
  const selected = site.sectors.find((s) => s.slug === query.get('sector'));
  const shown = selected ? selected.products : site.products;
  const tab = (href, name, count, current) => `<li><a href="${href}"${current ? ' aria-current="page"' : ''}><span>${escapeText(name)}</span><span class="count">${count}</span></a></li>`;
  const tabs = site.sectors.length ? `<nav class="sector-tabs" aria-label="Sectors">
<ul>
${tab('/use-cases', 'All', site.products.length, !selected)}
${site.sectors.map((s) => tab(`/use-cases?sector=${s.slug}`, s.name, s.products.length, s === selected)).join('\n')}
</ul>
</nav>` : '';
  return `${pageTitle(useCases.heading, paragraphs(useCases.intro, 'lead'))}
<div class="browse">
${tabs}
<div class="browse-results">
<input type="search" class="product-search" placeholder="Search" aria-label="Search ${escapeAttr(useCases.heading)}" hidden>
<p class="result-count" role="status">${shown.length} shown${selected ? ` in ${escapeText(selected.name)}` : ''}</p>
<ul class="use-case-grid">
${shown.map((p, i) => card(site, p, i)).join('\n')}
</ul>
<p class="no-results" hidden>Nothing matches that search.</p>
</div>
</div>`;
}

const TABS = [['overview', 'Overview'], ['details', 'Details']];

function productPage(site, product, query) {
  const { useCases } = site.content;
  const at = site.products.indexOf(product);
  const details = detailList(product.details);
  const tab = details && query.get('tab') === 'details' ? 'details' : 'overview';
  const tabs = details ? `<nav class="tabs" aria-label="${escapeAttr(product.name)}">
${TABS.map(([id, label]) => `<a href="/use-cases/${product.slug}${id === 'overview' ? '' : `?tab=${id}`}"${id === tab ? ' aria-current="page"' : ''}>${label}</a>`).join('\n')}
</nav>` : '';
  const sectorLinks = site.sectors.filter((s) => s.products.includes(product))
    .map((s) => `<a href="/use-cases?sector=${s.slug}">${escapeText(s.name)}</a>`).join('\n');
  const related = site.products.filter((p) => p !== product && p.sectorNames.some((n) => product.sectorNames.includes(n)));
  const body = tab === 'details' ? details : `${paragraphs(product.description, 'lead')}
${sectorLinks ? `<p class="chips">${sectorLinks}</p>` : ''}
${related.length ? `<h2>In the same sector</h2>
<p class="chips">${related.map((p) => `<a href="/use-cases/${p.slug}">${escapeText(p.name)}</a>`).join('\n')}</p>` : ''}`;
  const label = product.linkLabel || DEFAULT_LABELS[product.link ? product.destination : 'tarkeeb'];
  const step = (other, text) => (other ? `<a href="/use-cases/${other.slug}"><span>${text}</span>${escapeText(other.name)}</a>` : '<span></span>');

  return `<nav class="breadcrumb" aria-label="Breadcrumb"><a href="/use-cases">${escapeText(useCases.heading)}</a> <span aria-hidden="true">/</span> <span aria-current="page">${escapeText(product.name)}</span></nav>
${pageTitle(product.title, `<p class="use-case-target">${escapeText(kindLine(product))}</p>`)}
${tabs}
<div class="panel">
${body}
${site.link(product.link || '#contact', label, ' class="button"')}
</div>
<nav class="pager" aria-label="More">
${step(site.products[at - 1], 'Previous')}
${step(site.products[at + 1], 'Next')}
</nav>`;
}

function contactPage(site) {
  const { contact } = site.content;
  return `<section class="stack" id="contact">
<h1>${escapeText(contact.heading)}</h1>
${paragraphs(contact.text, 'lead')}
</section>`;
}

function footerBlock(site) {
  const { header, footer } = site.content;
  const links = header.nav.map((n) => site.link(n.href, n.label)).filter(Boolean);
  const column = (heading, items) => (items.length ? `<nav aria-label="${escapeAttr(heading)}">
<h2>${escapeText(heading)}</h2>
${items.join('\n')}
</nav>` : '');
  return `<footer class="wrap site-footer">
<div class="footer-columns">
${column('Pages', links)}
${column('Sectors', site.sectors.map((s) => `<a href="/use-cases?sector=${s.slug}">${escapeText(s.name)}</a>`))}
</div>
<p>${escapeText(footer.text)}</p>
</footer>`;
}

// Returns the HTML for one page, or null when there is no such page.
function renderPage(content, { path = '/', query = new URLSearchParams() } = {}) {
  const { site: settings, header, hero, contact } = content;
  const site = createSite(content);
  let body = null;
  let title = '';
  if (path === '/') body = homePage(site);
  else if (path === '/about' && site.pages['/about']) body = aboutPage(site); // tab reads just the site title
  else if (path === '/team' && site.pages['/team']) [body, title] = [teamPage(site), content.team.heading];
  else if (path === '/use-cases' && site.pages['/use-cases']) [body, title] = [listPage(site, query), content.useCases.heading];
  else if (path === '/contact' && site.pages['/contact']) [body, title] = [contactPage(site), contact.heading];
  else if (path.startsWith('/use-cases/')) {
    const product = site.products.find((p) => `/use-cases/${p.slug}` === path);
    if (product) [body, title] = [productPage(site, product, query), product.name];
  }
  if (body === null) return null;

  const band = site.pages['/contact'] && path !== '/contact' ? `<aside class="band">
<h2>${escapeText(contact.heading)}</h2>
${site.link('#contact', hero.buttonLabel || contact.heading, ' class="button"')}
</aside>` : '';

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeText(title ? `${title} · ${settings.title}` : settings.title)}</title>
<link rel="stylesheet" href="${escapeAttr(FONT_URL)}">
<link rel="stylesheet" href="/styles.css">
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<script src="/script.js" defer></script>
<script src="/search.js" defer></script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<div class="site-top">
<header class="wrap site-header">
<a class="brand" href="/"><img src="/logo.svg" alt="${escapeAttr(header.brand)}" width="1206" height="202"></a>
<nav aria-label="Main">
${site.nav(path)}
</nav>
</header>
</div>
<main class="wrap" id="main">
${body}
${band}
</main>
${footerBlock(site)}
</body>
</html>
`;
}

module.exports = { renderPage, FONT_URL };
