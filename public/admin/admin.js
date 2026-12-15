// Admin screen. Every form is built from the schema the server sends,
// so a new editable field only has to be added in lib/schema.js.
(() => {
  const $ = (id) => document.getElementById(id);
  const clone = (value) => JSON.parse(JSON.stringify(value));

  let schema = null;
  let saved = null;      // content as the server has it
  let draft = null;      // content being edited
  let version = null;
  let section = null;    // key of the section on screen
  let errors = new Map(); // field path -> message
  let removed = null;    // last deleted entry, for undo
  let busy = false;
  let discardArmed = false;
  let logoutArmed = false;
  const open = new WeakSet(); // list entries that are expanded

  const isDirty = () => draft !== null && JSON.stringify(draft) !== JSON.stringify(saved);

  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
      else if (key in node) node[key] = value;
      else node.setAttribute(key, value);
    }
    node.append(...children.filter(Boolean));
    return node;
  }

  async function api(method, url, body) {
    let response;
    try {
      response = await fetch(url, {
        method,
        headers: body ? { 'content-type': 'application/json' } : {},
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch {
      return { status: 0, data: { error: 'Could not reach the server. Check that it is running.' } };
    }
    const data = await response.json().catch(() => ({ error: 'The server sent an unreadable reply.' }));
    return { status: response.status, data };
  }

  function setStatus(message) {
    $('status').textContent = message;
  }

  function refreshButtons() {
    $('save').disabled = busy || !isDirty();
    $('discard').disabled = busy;
    $('undo').hidden = removed === null;
  }

  function changed(message = 'Unsaved changes.') {
    setStatus(isDirty() ? message : 'No unsaved changes.');
    logoutArmed = false;
    resetDiscard();
    refreshButtons();
  }

  // ---------- forms ----------

  const errorText = (path) => el('p', { className: 'error', id: `error-${path}`, textContent: errors.get(path) || '' });

  function clearError(path, control) {
    if (!errors.delete(path)) return;
    control.removeAttribute('aria-invalid');
    const message = $(`error-${path}`);
    if (message) message.textContent = '';
    markSections();
  }

  function blank(fields) {
    return Object.fromEntries(Object.entries(fields).map(([key, field]) => {
      if (field.type === 'boolean') return [key, true];
      if (field.type === 'select') return [key, field.options[0].value];
      if (field.type === 'list') return [key, []];
      if (field.type === 'object') return [key, blank(field.fields)];
      return [key, ''];
    }));
  }

  function renderField(field, owner, key, path, onEdit) {
    if (field.type === 'list') return renderList(field, owner[key], path);

    const id = `field-${path}`;
    const common = { id, 'aria-describedby': `error-${path}` };
    let control;
    const update = (value) => {
      owner[key] = value;
      clearError(path, control);
      onEdit();
      changed();
    };

    if (field.type === 'boolean') {
      control = el('input', { ...common, type: 'checkbox', checked: owner[key], onchange: () => update(control.checked) });
      return el('div', { className: 'field' },
        el('label', { className: 'check' }, control, field.label), errorText(path));
    }
    if (field.type === 'select') {
      control = el('select', { ...common, onchange: () => update(control.value) },
        ...field.options.map((o) => el('option', { value: o.value, textContent: o.label })));
      control.value = owner[key];
    } else {
      const props = { ...common, value: owner[key], maxLength: field.max, dir: 'auto', oninput: () => update(control.value) };
      control = field.type === 'longtext'
        ? el('textarea', props)
        : el('input', { ...props, type: 'text', spellcheck: field.type !== 'link' });
    }
    if (errors.has(path)) control.setAttribute('aria-invalid', 'true');

    return el('div', { className: 'field' },
      el('label', { htmlFor: id, textContent: field.label }),
      control,
      field.hint && el('p', { className: 'hint', textContent: field.hint }),
      errorText(path));
  }

  function renderFields(fields, owner, path, onEdit = () => {}) {
    return Object.entries(fields).map(([key, field]) => renderField(field, owner, key, path ? `${path}.${key}` : key, onEdit));
  }

  const TITLE_KEYS = ['title', 'heading', 'label', 'language'];
  const entryTitle = (field, item, index) => {
    const key = TITLE_KEYS.find((k) => k in field.fields);
    return `${index + 1}. ${item[key]?.trim() || `New ${field.itemLabel}`}`;
  };

  function renderList(field, items, path) {
    const box = el('div', { className: 'list' });

    // Adding, moving and deleting shift positions, so old error paths no longer apply.
    const restructure = (focusId, message) => {
      errors = new Map();
      renderPanel();
      markSections();
      changed(message);
      $(focusId)?.focus();
    };

    const entries = items.map((item, i) => {
      const itemPath = `${path}.${i}`;
      const summary = el('summary', { id: `entry-${itemPath}`, textContent: entryTitle(field, item, i) });
      const move = (to) => {
        items.splice(to, 0, ...items.splice(i, 1));
        removed = null;
        restructure(`entry-${path}.${to}`);
      };
      const details = el('details', {
        className: 'item',
        open: open.has(item) || [...errors.keys()].some((p) => p.startsWith(`${itemPath}.`)),
        ontoggle: () => (details.open ? open.add(item) : open.delete(item)),
      },
      summary,
      el('div', { className: 'item-body' },
        ...renderFields(field.fields, item, itemPath, () => { summary.textContent = entryTitle(field, item, i); }),
        el('div', { className: 'item-actions' },
          el('button', { type: 'button', textContent: 'Move up', disabled: i === 0, onclick: () => move(i - 1) }),
          el('button', { type: 'button', textContent: 'Move down', disabled: i === items.length - 1, onclick: () => move(i + 1) }),
          el('button', {
            type: 'button',
            textContent: `Delete ${field.itemLabel}`,
            onclick: () => {
              removed = { items, index: i, item };
              items.splice(i, 1);
              restructure(`add-${path}`, `Deleted a ${field.itemLabel}. Nothing changes on the site until you save.`);
            },
          }))));
      return details;
    });

    box.append(
      el('h3', { textContent: field.label }),
      ...(field.hint ? [el('p', { className: 'hint', textContent: field.hint })] : []),
      errorText(path),
      ...(entries.length ? entries : [el('p', { className: 'empty', textContent: 'Nothing here yet.' })]),
      el('button', {
        type: 'button',
        id: `add-${path}`,
        textContent: `Add ${field.itemLabel}`,
        disabled: items.length >= field.max,
        onclick: () => {
          const item = blank(field.fields);
          items.push(item);
          open.add(item);
          removed = null;
          restructure(`field-${path}.${items.length - 1}.${Object.keys(field.fields)[0]}`);
        },
      }),
    );
    return box;
  }

  function renderPanel() {
    const field = schema[section];
    const body = field.type === 'list'
      ? [renderList(field, draft[section], section)]
      : [el('h2', { textContent: field.label }), ...renderFields(field.fields, draft[section], section)];
    $('panel').replaceChildren(...body);
  }

  function markSections() {
    for (const button of $('sections').children) {
      const key = button.dataset.section;
      button.classList.toggle('has-error', [...errors.keys()].some((p) => p === key || p.startsWith(`${key}.`)));
      if (key === section) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    }
  }

  function showSection(key) {
    section = key;
    renderPanel();
    markSections();
  }

  function renderEditor() {
    $('sections').replaceChildren(...Object.entries(schema).map(([key, field]) => {
      const button = el('button', { type: 'button', textContent: field.label, onclick: () => showSection(key) });
      button.dataset.section = key;
      return button;
    }));
    showSection(section || Object.keys(schema)[0]);
  }

  // ---------- login, load, save ----------

  function showLogin(message = '') {
    $('editor').hidden = true;
    $('savebar').hidden = true;
    $('logout').hidden = true;
    $('login').hidden = false;
    $('login-message').textContent = message;
    $('password').focus();
  }

  function showEditor() {
    $('login').hidden = true;
    $('editor').hidden = false;
    $('savebar').hidden = false;
    $('logout').hidden = false;
  }

  async function load() {
    const { status, data } = await api('GET', '/api/content');
    if (status === 401) return showLogin();
    if (status !== 200) {
      if (draft) return setStatus(data.error);
      return showLogin(data.error);
    }
    ({ schema, version } = data);
    saved = data.content;
    draft = clone(saved);
    errors = new Map();
    removed = null;
    showEditor();
    renderEditor();
    return changed();
  }

  async function save() {
    busy = true;
    refreshButtons();
    setStatus('Saving…');
    const sent = JSON.stringify(draft);
    const { status, data } = await api('PUT', '/api/content', { content: draft, version });
    busy = false;

    if (status === 200) {
      version = data.version;
      saved = data.content;
      // Take the server's tidied copy, unless more was typed while saving. When it
      // matches what was sent, keep the draft so open entries stay open.
      if (JSON.stringify(draft) === sent && JSON.stringify(saved) !== sent) draft = clone(saved);
      errors = new Map();
      removed = null;
      renderEditor();
      changed();
      if (!isDirty()) setStatus('Saved. The site is updated.');
      return;
    }
    refreshButtons();
    if (status === 401) {
      showLogin('Your session ended. Log in again; your unsaved changes are kept.');
    } else if (status === 422) {
      errors = new Map(data.errors.map((e) => [e.path, e.message]));
      const [first] = errors.keys();
      showSection(first.split('.')[0]);
      setStatus(`Not saved. ${errors.size === 1 ? '1 field needs' : `${errors.size} fields need`} attention.`);
      $(`field-${first}`)?.focus();
    } else if (status === 409) {
      setStatus('Not saved: the content was changed somewhere else. Copy anything you need, then discard to load the latest.');
    } else {
      setStatus(`Not saved. ${data.error}`);
    }
  }

  function resetDiscard() {
    discardArmed = false;
    $('discard').textContent = 'Discard changes';
  }

  $('discard').addEventListener('click', () => {
    if (isDirty() && !discardArmed) {
      discardArmed = true;
      $('discard').textContent = 'Click again to discard';
      return;
    }
    resetDiscard();
    load();
  });

  $('undo').addEventListener('click', () => {
    removed.items.splice(removed.index, 0, removed.item);
    removed = null;
    errors = new Map();
    renderPanel();
    markSections();
    changed();
  });

  $('save').addEventListener('click', save);

  $('login-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const { status, data } = await api('POST', '/api/login', { password: $('password').value });
    if (status !== 200) {
      $('login-message').textContent = data.error;
      return;
    }
    $('password').value = '';
    if (isDirty()) {
      showEditor();
      changed();
    } else {
      await load();
    }
  });

  $('logout').addEventListener('click', async () => {
    if (isDirty() && !logoutArmed) {
      logoutArmed = true;
      setStatus('You have unsaved changes. Click Log out again to lose them.');
      return;
    }
    const { status, data } = await api('POST', '/api/logout', {});
    if (status !== 200) {
      setStatus(data.error);
      return;
    }
    logoutArmed = false;
    draft = null;
    saved = null;
    showLogin('You are logged out.');
  });

  window.addEventListener('beforeunload', (event) => {
    if (isDirty()) event.preventDefault();
  });

  load();
})();
