// The one description of what can be edited. The server validates against it
// and the admin screen builds its forms from it.

const FONTS = {
  devanagari: { label: 'Devanagari', family: "'Noto Sans Devanagari', sans-serif" },
  bengali: { label: 'Bengali / Assamese', family: "'Noto Sans Bengali', sans-serif" },
  gujarati: { label: 'Gujarati', family: "'Noto Sans Gujarati', sans-serif" },
  gurmukhi: { label: 'Gurmukhi', family: "'Noto Sans Gurmukhi', sans-serif" },
  kannada: { label: 'Kannada', family: "'Noto Sans Kannada', sans-serif" },
  malayalam: { label: 'Malayalam', family: "'Noto Sans Malayalam', sans-serif" },
  meetei: { label: 'Meetei Mayek', family: "'Noto Sans Meetei Mayek', sans-serif" },
  olchiki: { label: 'Ol Chiki', family: "'Noto Sans Ol Chiki', sans-serif" },
  oriya: { label: 'Odia', family: "'Noto Sans Oriya', sans-serif" },
  tamil: { label: 'Tamil', family: "'Noto Sans Tamil', sans-serif" },
  telugu: { label: 'Telugu', family: "'Noto Sans Telugu', sans-serif" },
  nastaliq: { label: 'Urdu (Nastaliq)', family: "'Noto Nastaliq Urdu', serif" },
  naskh: { label: 'Arabic (Naskh)', family: "'Noto Naskh Arabic', serif" },
  latin: { label: 'Latin', family: 'Inter, system-ui, sans-serif' },
};

const text = (label, options = {}) => ({ type: 'text', label, max: 200, ...options });
const longtext = (label, options = {}) => ({ type: 'longtext', label, max: 4000, ...options });
const link = (label, options = {}) => ({ type: 'link', label, max: 2000, ...options });
const toggle = (label) => ({ type: 'boolean', label });
const select = (label, options) => ({ type: 'select', label, options });
const group = (label, fields) => ({ type: 'object', label, fields });
const list = (label, itemLabel, fields, options = {}) => ({ type: 'list', label, itemLabel, fields, max: 50, ...options });

const shown = toggle('Show this section');
const PARAGRAPHS = 'Leave a blank line between paragraphs.';

const SCHEMA = {
  site: group('Page settings', {
    title: text('Browser tab title', { required: true }),
  }),
  header: group('Header', {
    brand: text('Logo description', {
      required: true,
      hint: 'Read aloud in place of the logo, and shown if it cannot load. It does not change the logo.',
    }),
    nav: list('Navigation links', 'link', {
      label: text('Label', { required: true }),
      href: link('Link', { required: true }),
    }, { max: 12 }),
  }),
  hero: group('Hero', {
    title: text('Headline', { required: true }),
    text: longtext('Text', { hint: PARAGRAPHS }),
    buttonLabel: text('Button label', { hint: 'Leave empty for no button.' }),
    buttonLink: link('Button link'),
  }),
  slideshow: group('Word slideshow', {
    visible: toggle('Show the slideshow'),
    description: text('Description read by screen readers', { required: true, max: 400 }),
    words: list('Words', 'word', {
      language: text('Language name', { required: true }),
      code: text('Language code', { required: true, max: 20, hint: 'For example hi, ta or mni.' }),
      word: text('Word', { required: true, max: 40 }),
      font: select('Script font', Object.entries(FONTS).map(([value, f]) => ({ value, label: f.label }))),
      direction: select('Writing direction', [
        { value: 'ltr', label: 'Left to right' },
        { value: 'rtl', label: 'Right to left' },
      ]),
    }),
  }),
  about: group('About', {
    visible: shown,
    heading: text('Heading', { required: true }),
    text: longtext('Text', { hint: PARAGRAPHS }),
  }),
  steps: group('Steps', {
    visible: shown,
    items: list('Steps', 'step', {
      heading: text('Heading', { required: true }),
      text: longtext('Text'),
    }, { max: 12 }),
  }),
  team: group('Team', {
    visible: shown,
    heading: text('Heading', { required: true }),
    members: list('People', 'person', {
      name: text('Name', { required: true }),
      role: text('Role', { hint: 'Optional.' }),
      bio: longtext('Description', { hint: 'Optional.' }),
    }, { hint: 'Shown on the Team page.' }),
  }),
  useCases: group('Use Cases', {
    visible: shown,
    heading: text('Heading', { required: true }),
    intro: longtext('Introduction', { hint: 'Optional.' }),
    items: list('Use cases', 'use case', {
      title: text('Title', { required: true }),
      description: longtext('Description', { hint: PARAGRAPHS }),
      destination: select('Leads to', [
        { value: 'product', label: 'Product' },
        { value: 'project', label: 'Project' },
        { value: 'tarkeeb', label: 'Tarkeeb' },
      ]),
      destinationName: text('Name of the product or project', { hint: 'Optional. Shown above the title.' }),
      link: link('Link', { hint: 'Optional. Leave empty to go to Contact.' }),
      linkLabel: text('Link text', { hint: 'Leave empty for the standard wording.' }),
      sectors: text('Sectors', { default: '', max: 400, hint: 'Separate with commas. Builds the sector tabs.' }),
      details: longtext('Details', { default: '', hint: 'One per line, such as "Edge Deployment: Yes".' }),
    }),
  }),
  extraSections: list('Extra sections', 'section', {
    heading: text('Heading', { required: true }),
    anchor: text('Link name', {
      max: 40,
      pattern: '^[a-z0-9-]*$',
      patternMessage: 'Use lowercase letters, numbers and hyphens only.',
      hint: 'Optional. A name of "news" lets you link to this section with #news.',
    }),
    text: longtext('Text', { hint: PARAGRAPHS }),
    buttonLabel: text('Button label', { hint: 'Leave empty for no button.' }),
    buttonLink: link('Button link'),
  }, { max: 20, hint: 'Shown on the home page.' }),
  contact: group('Contact', {
    visible: shown,
    heading: text('Heading', { required: true }),
    text: longtext('Text', { hint: PARAGRAPHS }),
  }),
  footer: group('Footer', {
    text: text('Footer text', { max: 400 }),
  }),
};

function isSafeLink(value) {
  if (typeof value !== 'string' || /[\u0000- \u007f\\]/.test(value)) return false;
  if (value.startsWith('#')) return true;
  if (value.startsWith('/')) return !value.startsWith('//');
  if (/^(mailto|tel):./i.test(value)) return true;
  return /^https?:\/\/[^/?#]/i.test(value) && URL.canParse(value);
}

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function checkString(field, input, path, errors) {
  if (typeof input !== 'string') {
    errors.push({ path, message: 'Must be text.' });
    return '';
  }
  const value = input.replace(/\r\n?/g, '\n').trim();
  let message;
  if (!value) message = field.required ? 'This is required.' : undefined;
  else if (value.length > field.max) message = `Keep this under ${field.max} characters.`;
  else if (field.type === 'link' && !isSafeLink(value)) {
    message = 'Use #section, /page, https://…, mailto:… or tel:… with no spaces.';
  } else if (field.pattern && !new RegExp(field.pattern).test(value)) message = field.patternMessage;
  if (message) errors.push({ path, message });
  return value;
}

function checkField(field, input, path, errors) {
  switch (field.type) {
    case 'object':
      return checkFields(field.fields, input, path, errors);
    case 'list': {
      if (!Array.isArray(input)) {
        errors.push({ path, message: 'Must be a list.' });
        return [];
      }
      if (input.length > field.max) {
        errors.push({ path, message: `No more than ${field.max} entries.` });
        return [];
      }
      return input.map((item, i) => checkFields(field.fields, item, `${path}.${i}`, errors));
    }
    case 'boolean':
      if (typeof input !== 'boolean') errors.push({ path, message: 'Must be on or off.' });
      return input === true;
    case 'select':
      if (!field.options.some((o) => o.value === input)) {
        errors.push({ path, message: 'Choose one of the options.' });
      }
      return input;
    default:
      return checkString(field, input ?? field.default, path, errors);
  }
}

function checkFields(fields, input, path, errors) {
  if (!isPlainObject(input)) {
    errors.push({ path, message: 'Must be a group of fields.' });
    return {};
  }
  // Keep the incoming key order so an unchanged document stays unchanged.
  const keys = [...Object.keys(input), ...Object.keys(fields).filter((k) => !Object.hasOwn(input, k))];
  const out = {};
  for (const key of keys) {
    if (!Object.hasOwn(fields, key)) continue;
    out[key] = checkField(fields[key], input[key], path ? `${path}.${key}` : key, errors);
  }
  return out;
}

function validate(content) {
  const errors = [];
  const value = checkFields(SCHEMA, content, '', errors);
  return { value, errors };
}

module.exports = { SCHEMA, FONTS, validate, isSafeLink };
