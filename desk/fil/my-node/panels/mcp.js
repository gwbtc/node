// %mcp-server (the urbit-mcp desk): what the ship offers MCP clients.
//
//   read   /~/scry/mcp-server/mcp/tools.json      {tools:[{name, description, inputSchema}]}
//          /~/scry/mcp-server/mcp/prompts.json    {prompts:[{name, title, description, arguments}]}
//          /~/scry/mcp-server/mcp/resources.json  {resources:[{uri, name, title?, description?, mimeType?, size?}]}
//          /~/scry/mcp-server/mcp/templates.json  {resourceTemplates:[{uriTemplate, name, …}]}
//          /~/scry/mcp-server/known/<kind>.json   [{desk, label, installed, location}]
//   connect POST /spider/<desk>/json/start-session/json (this desk's thread,
//                     ted/start-session.hoon): a new login session for a
//                     client; <desk> from /~/scry/utilities-fileserver/desk
//
// The scries go through the agent's mcp-* marks (mar/mcp/*.hoon), which
// leave out each tool's Hoon code.

import { scry, poke, el, createPanel, confirmDialog, copyText } from '../lib.js';

// --- This desk's threads ---

// Run desk's threads (ted/<name>.hoon) with a JSON body;
// resolves with its JSON answer, throws with its {error} or the status.
let deskName = null;
async function thread(name, body = {}) {
  deskName ??= await scry('utilities-fileserver', '/desk');
  let res;
  try {
    res = await fetch(`/spider/${encodeURIComponent(deskName)}/json/${name}/json`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body)
    });
  } catch {
    throw new Error('your ship did not answer');
  }
  if (res.status === 401 || res.status === 403) throw new Error('you are signed out');
  if (!res.ok) throw new Error(`your ship answered ${res.status}`);
  const out = await res.json();
  if (out.error) throw new Error(out.error);
  return out;
}

// A separate login session for an MCP client, from the start-session
// thread: {cookie, sid, ship}.
const startSession = () => thread('start-session');

function loadError(err) {
  if (/ 404$/.test(err.message)) return 'Could not reach %mcp-server — is the urbit-mcp desk installed and running?';
  if (/ 40[13]$/.test(err.message)) return 'Could not load MCP settings — you are signed out.';
  return `Could not load MCP settings — ${err.message}`;
}

// --- Lists ---

// The four kinds of feature and how to read them.
const KINDS = {
  tools: {
    heading: 'Tools',
    path: '/mcp/tools',
    field: 'tools',
    noun: ['tool', 'tools'],
    help: [
      'Actions an MCP client can run on this ship. Each tool runs as a thread with the arguments the client sends.',
      'Open a tool to see its parameters.'
    ]
  },
  prompts: {
    heading: 'Prompts',
    path: '/mcp/prompts',
    field: 'prompts',
    noun: ['prompt', 'prompts'],
    help: 'Ready-made instructions a client can offer you, often as a slash command.'
  },
  resources: {
    heading: 'Resources',
    path: '/mcp/resources',
    field: 'resources',
    noun: ['resource', 'resources'],
    help: 'Documents a client can read by address (URI), such as the Urbit docs.'
  },
  templates: {
    heading: 'Resource templates',
    path: '/mcp/templates',
    field: 'resourceTemplates',
    noun: ['template', 'templates'],
    help: 'Resource addresses with blanks, such as a clay scry path, that a client fills in to read something on this ship.'
  }
};

// One line per feature: its name and a description
function item(name, summary, details, action) {
  const line = [
    el('span', { className: 'mn-item__name', title: name }, [name]),
    el('span', { className: 'mn-item__desc' }, [summary || '']),
    action
  ];
  return details
    ? el('details', { className: 'mn-item' }, [
      el('summary', {}, line),
      el('div', { className: 'mn-item__body' }, details)
    ])
    : el('div', { className: 'mn-item' }, [el('div', { className: 'mn-item__row' }, line)]);
}

// A small table inside an opened item; rows of cells: a name (cut off with
// "…" when long), short values, then a description that wraps.
function detailTable(headings, rows) {
  return el('table', { className: 'mn-table mn-table--compact' }, [
    el('thead', {}, [el('tr', {}, headings.map((h) => el('th', {}, [h])))]),
    el('tbody', {}, rows.map((cells) => el('tr', {}, cells.map((c, i) =>
      i === 0 ? el('td', { className: 'mn-truncate', title: c }, [c])
        : i === cells.length - 1 ? el('td', { className: 'mn-wrap' }, [c])
          : el('td', { className: 'mn-num' }, [c])))))
  ]);
}

// key/value lines (only the ones that have a value)
function facts(pairs) {
  const shown = pairs.filter(([, v]) => v !== undefined && v !== null && v !== '');
  return shown.length
    ? el('dl', { className: 'mn-facts' }, shown.flatMap(([k, v]) => [el('dt', {}, [k]), el('dd', {}, [String(v)])]))
    : null;
}

const firstLine = (text) => (text || '').trim().split('\n')[0];
const para = (text) => text && el('p', { className: 'mn-item__text' }, [text.trim()]);

const BUILD = {
  tools: (t, action) => {
    const props = Object.entries(t.inputSchema?.properties || {});
    const required = new Set(t.inputSchema?.required || []);
    return item(t.name, firstLine(t.description), [
      para(t.description),
      props.length
        ? detailTable(['Parameter', 'Type', 'Required', 'Description'],
            props.map(([name, p]) => [name, p.type || '', required.has(name) ? 'yes' : 'no', (p.description || '').trim()]))
        : el('p', { className: 'mn-hint' }, ['No parameters.'])
    ], action);
  },
  prompts: (p, action) => item(p.name, p.title || firstLine(p.description), [
    para(p.description),
    p.arguments?.length
      ? detailTable(['Argument', 'Required', 'Description'],
          p.arguments.map((a) => [a.name, a.required ? 'yes' : 'no', (a.description || '').trim()]))
      : el('p', { className: 'mn-hint' }, ['No arguments.'])
  ], action),
  resources: (r, action) => item(r.name, r.title || firstLine(r.description), [
    para(r.description),
    facts([['URI', r.uri], ['Type', r.mimeType], ['Size', r.size]])
  ], action),
  templates: (t, action) => item(t.name, t.title || firstLine(t.description), [
    para(t.description),
    facts([['URI template', t.uriTemplate], ['Type', t.mimeType]])
  ], action)
};

// what a feature goes by, its label in .known: a resource's URI,
// otherwise its name
const keyOf = (kind, x) => (kind === 'resources' ? x.uri : x.name);

// what the filter box matches against, installed and not
const SEARCH = {
  tools: (t) => [t.name, t.description],
  prompts: (p) => [p.name, p.title, p.description],
  resources: (r) => [r.name, r.title, r.description, r.uri],
  templates: (t) => [t.name, t.title, t.description, t.uriTemplate]
};
const searchKnown = (k) => [k.label, k.desk, k.location?.dude];

// --- Panel ---

function render(root) {
  const data = { tools: null, prompts: null, resources: null, templates: null };
  const known = { tools: null, prompts: null, resources: null, templates: null };
  const knownError = {};
  const { sections, section, update, field, run, pageStatus, mount } = createPanel(root, 'mcp');

  // One filter box per list, in its card header so typing never gets
  // rebuilt away; it matches names, descriptions and addresses.
  const filters = {};
  function filterBox(kind) {
    const input = el('input', {
      type: 'search',
      placeholder: 'Filter',
      'aria-label': `Filter ${KINDS[kind].noun[1]}`,
      autocomplete: 'off',
      spellcheck: false
    });
    input.addEventListener('input', () => show(kind, true));
    filters[kind] = input;
    return input;
  }

  // A button at the end of a row; a click on it must not open or close
  // the row.
  function rowButton(label, className, onclick) {
    return el('button', {
      type: 'button',
      className: `${className} mn-item__action`,
      onclick: (e) => {
        e.preventDefault();
        e.stopPropagation();
        onclick();
      }
    }, [label]);
  }

  // A default (features known from clay)
  const isDefault = (kind, x) => !known[kind]
    || known[kind].some((k) => k.label === keyOf(kind, x) && k.location?.type === 'clay');

  // Uninstall an installed feature; %mcp-server still knows of it, so it
  // moves to "Not installed".
  function uninstallButton(kind, x) {
    if (isDefault(kind, x)) return null;
    const what = KINDS[kind].noun[0];
    return rowButton('Uninstall', 'mn-button--danger', async () => {
      const sure = await confirmDialog(`Uninstall the ${what} ${x.name}?`,
        'MCP clients can no longer use it', 'Uninstall');
      if (!sure) return;
      run(kind, `Uninstall ${x.name}`, async () => {
        await poke('mcp-server', 'mcp-action', { [`delete-${what}`]: keyOf(kind, x) });
        return `Uninstalled ${x.name}.`;
      });
    });
  }

  // 'not installed' feature
  function knownRow(kind, k) {
    const dude = k.location?.dude;
    const install = rowButton('Install', '', () => run(kind, `Install ${k.label}`, async () => {
      await poke('mcp-server', 'mcp-action', { 'install-known': { desk: k.desk, kind: KINDS[kind].noun[0], label: k.label } });
      return `Installed ${k.label}.`;
    }));
    return item(k.label, dude ? `from %${dude} on %${k.desk}` : `from %${k.desk}`, null, install);
  }

  const rows = (nodes) => el('div', { className: nodes.length > 10 ? 'mn-items mn-scroll' : 'mn-items' }, nodes);

  function buildList(kind) {
    const [one, many] = KINDS[kind].noun;
    const count = (n, of) => `${of === undefined ? n : `${n} of ${of}`} ${(of ?? n) === 1 ? one : many}`;
    const q = filters[kind].value.trim().toLowerCase();
    const matches = (fields) => !q || fields.some((s) => (s || '').toLowerCase().includes(q));

    const list = data[kind];
    const shown = list
      .filter((x) => matches(SEARCH[kind](x)))
      .sort((a, b) => isDefault(kind, a) - isDefault(kind, b) || a.name.localeCompare(b.name));
    const out = list.length
      ? [
        el('p', { className: 'mn-hint mn-list-count' }, [q ? count(shown.length, list.length) : count(list.length)]),
        shown.length
          ? rows(shown.map((x) => BUILD[kind](x, uninstallButton(kind, x))))
          : el('p', { className: 'mn-empty' }, [`No ${many} match “${filters[kind].value.trim()}”.`])
      ]
      : [el('p', { className: 'mn-empty' }, [`No ${many} yet.`])];

    // not installed: known to %mcp-server, by label
    if (knownError[kind]) {
      out.push(el('p', { className: 'mn-hint mn-error' }, [`Could not read the ${many} to install — ${knownError[kind]}`]));
    }
    const offered = (known[kind] || []).filter((k) => !k.installed);
    if (offered.length) {
      const found = offered
        .filter((k) => matches(searchKnown(k)))
        .sort((a, b) => a.label.localeCompare(b.label));
      out.push(el('h4', { className: 'mn-subhead' }, [`Not installed · ${q ? count(found.length, offered.length) : count(offered.length)}`]));
      if (found.length) out.push(rows(found.map((k) => knownRow(kind, k))));
    }
    return out;
  }

  function show(kind, force) {
    if (!data[kind]) return;
    update(kind, [data[kind], known[kind], knownError[kind], filters[kind].value.trim()],
      () => buildList(kind), force);
  }

  // --- Load / poll ---

  // The installed features lists
  async function load(force) {
    const results = await Promise.allSettled(Object.entries(KINDS).map(([kind, k]) =>
      scry('mcp-server', k.path).then((json) => { data[kind] = json[k.field] || []; })));
    await Promise.all(Object.keys(KINDS).map((kind) =>
      scry('mcp-server', `/known/${kind}`)
        .then((json) => { known[kind] = Array.isArray(json) ? json : []; delete knownError[kind]; })
        .catch((err) => { known[kind] = null; knownError[kind] = err.message; })));
    const failed = results.find((r) => r.status === 'rejected');
    if (failed && Object.values(data).every((d) => d === null)) {
      pageStatus.set(loadError(failed.reason), { error: true });
      return;
    }
    pageStatus.set(failed ? loadError(failed.reason) : '', { error: !!failed });
    for (const kind of Object.keys(KINDS)) show(kind, force);
  }

  // --- Connect an MCP client ---
  // One button per client: it creates a session, then
  // shows client's next step. Nothing stores session here.
  //
  //   Cursor, VS Code  their MCP install links, opened by a second click
  //                    (an app link opened after an await can be blocked)
  //   Claude Code      a `claude mcp add` command to paste in a terminal
  //   Other            the URL and the cookie, for any client's Cookie header

  const CLIENTS = {
    cursor: { label: 'Cursor', app: true },
    vscode: { label: 'VS Code', app: true },
    'claude-code': { label: 'Claude Code' },
    other: { label: 'Other' }
  };

  let session = null; // {cookie, ship} while shown
  let client = null; // a CLIENTS key, with the session
  let reveal = false;
  // where clients reach the ship: this page's own address
  const url = `${location.origin}/mcp`;

  // the server's name in the client: urbit-zod
  const serverName = () => `urbit-${session.ship.replace(/^~/, '')}`;

  // what each client gets, from the URL and the cookie
  const LINKS = {
    cursor: (url, cookie) => `cursor://anysphere.cursor-deeplink/mcp/install?name=${encodeURIComponent(serverName())}&config=${encodeURIComponent(btoa(JSON.stringify({ url, headers: { Cookie: cookie } })))}`,
    vscode: (url, cookie) => `vscode:mcp/install?${encodeURIComponent(JSON.stringify({ name: serverName(), type: 'http', url, headers: { Cookie: cookie } }))}`
  };
  const claudeCommand = (url, cookie) => `claude mcp add --transport http ${serverName()} ${url} --header "Cookie: ${cookie}"`;

  const copy = (url) => (client === 'claude-code' ? claudeCommand(url, session.cookie) : `${url}\n${session.cookie}`);

  function startFor(key) {
    run('connect', `Create a session for ${CLIENTS[key].label}`, async () => {
      session = await startSession();
      client = key;
      reveal = false;
      buildConnect();
      // copied straight away
      return await copyText(copy(url))
        ? 'Session created and copied to the clipboard.'
        : 'Session created. Click it to copy.';
    });
  }

  function buildConnect() {
    const body = sections.connect.body;
    if (!session) {
      body.replaceChildren(field('Client', 'Pick the app to connect; each gets an urbit session of its own.',
        Object.entries(CLIENTS).map(([key, c]) => el('button', { type: 'button', onclick: () => startFor(key) }, [c.label]))));
      return;
    }
    const masked = () => `${session.cookie.split('=')[0]}=${'•'.repeat(12)}`;
    const cookie = () => (reveal ? session.cookie : masked());
    const label = CLIENTS[client].label;

    // the line shown: what the client gets, the cookie hidden until Show;
    // clicking it copies it whole
    const value = el('span', {
      className: 'mn-value mn-truncate mn-copyable',
      title: 'Click to copy',
      onclick: async () => {
        const ok = await copyText(copy(url));
        sections.connect.status.set(ok ? 'Copied to the clipboard.' : 'Could not copy.', { error: !ok });
      }
    });
    const paint = () => {
      value.textContent = client === 'claude-code' ? claudeCommand(url, cookie())
        : `${url} + ${cookie()}`;
    };

    const rows = [];
    const showButton = el('button', { type: 'button', onclick: (e) => { reveal = !reveal; e.currentTarget.textContent = reveal ? 'Hide' : 'Show'; paint(); } }, [reveal ? 'Hide' : 'Show']);
    const doneButton = el('button', { type: 'button', onclick: () => { session = null; client = null; sections.connect.status.set(''); buildConnect(); } }, ['Done']);
    const controls = CLIENTS[client].app
      ? [el('button', { type: 'button', onclick: () => { location.href = LINKS[client](url, session.cookie); } }, [`Open in ${label}`]), showButton, doneButton]
      : [showButton, doneButton];
    const hint = CLIENTS[client].app
      ? `${label} asks before adding it. Click it to copy again. Anyone with this cookie controls your ship.`
      : client === 'claude-code'
        ? 'Paste it in a terminal. Click it to copy again. Anyone with this cookie controls your ship.'
        : 'Click it to copy again. Anyone with this cookie controls your ship.';

    // [what the client gets, the warning under it][buttons]
    rows.push(el('div', { className: 'mn-field mn-access' }, [
      el('div', { className: 'mn-access__value' }, [
        value,
        el('p', { className: 'mn-field__hint mn-error' }, [hint])
      ]),
      el('div', { className: 'mn-field__control' }, controls)
    ]));
    body.replaceChildren(...rows);
    paint();
  }

  mount([
    section('connect', 'Connect an MCP client', [
      'Pick the app to connect.'
    ]),
    ...Object.entries(KINDS).map(([kind, k]) => section(kind, k.heading, k.help, [filterBox(kind)]))
  ], load);

  // the connect card has no data to wait for
  buildConnect();
  sections.connect.seen = 'static';
}

export { render };
