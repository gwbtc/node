// %mcp-server (the urbit-mcp desk): what the ship offers MCP clients.
//
//   read   /~/scry/mcp-server/mcp/tools.json      {tools:[{name, description, inputSchema}]}
//          /~/scry/mcp-server/mcp/prompts.json    {prompts:[{name, title, description, arguments}]}
//          /~/scry/mcp-server/mcp/resources.json  {resources:[{uri, name, title?, description?, mimeType?, size?}]}
//          /~/scry/mcp-server/mcp/templates.json  {resourceTemplates:[{uriTemplate, name, …}]}
//   connect POST /spider/<desk>/json/start-session/json (this desk's thread,
//                     ted/start-session.hoon): a new login session for a
//                     client; <desk> from /~/scry/utilities-fileserver/desk
//
// The scries go through the agent's mcp-* marks (mar/mcp/*.hoon), which
// leave out each tool's Hoon code. /mcp is the same endpoint MCP clients
// use; it takes the ship's login cookie, and refuses browser pages that are
// not on localhost or the ship's eauth URL.

import { scry, el, createPanel, confirmDialog, copyText } from '../lib.js';

// --- mcp-server's API ---

const MCP_URL = '/mcp';
let rpcId = 0;

// Run one MCP tool through /mcp. Resolves with the tool's structured result
// (or its text), throws with a readable message. No MCP-Protocol-Version
// header: the server then takes the request as a plain 2025-11-25 call, and
// with Accept: application/json it answers in one JSON body, not a stream.
async function callTool(name, args) {
  let res;
  try {
    res = await fetch(MCP_URL, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: ++rpcId, method: 'tools/call', params: { name, arguments: args } })
    });
  } catch {
    throw new Error('your ship did not answer');
  }
  if (res.status === 403) throw new Error('the MCP server only takes requests from localhost or the ship’s eauth address');
  if (res.status === 401) throw new Error('you are signed out');
  let body;
  try {
    body = await res.json();
  } catch {
    throw new Error(`your ship answered ${res.status}`);
  }
  if (body.error) throw new Error(body.error.message || 'the MCP server refused that');
  const result = body.result || {};
  const text = (result.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('\n');
  if (result.isError) throw new Error(text || 'the tool failed');
  return result.structuredContent ?? text;
}

// Run one of this desk's threads (ted/<name>.hoon) with a JSON body;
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
// thread: {cookie, sid, ship, local}. The thread logs in with the +code
// from the ship itself, so the browser's session is untouched.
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
    deleteKind: 'tool',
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
    deleteKind: 'prompt',
    noun: ['prompt', 'prompts'],
    help: 'Ready-made instructions a client can offer you, often as a slash command.'
  },
  resources: {
    heading: 'Resources',
    path: '/mcp/resources',
    field: 'resources',
    deleteKind: 'resource',
    noun: ['resource', 'resources'],
    help: 'Documents a client can read by address (URI), such as the Urbit docs.'
  },
  templates: {
    heading: 'Resource templates',
    path: '/mcp/templates',
    field: 'resourceTemplates',
    deleteKind: 'template',
    noun: ['template', 'templates'],
    help: 'Resource addresses with blanks, such as a clay scry path, that a client fills in to read something on this ship.'
  }
};

// One line per feature: its name and a one-line description; it opens to
// show the rest.
// `action` (an Uninstall button) sits at the end of the row.
function item(name, summary, details, action) {
  return el('details', { className: 'mn-item' }, [
    el('summary', {}, [
      el('span', { className: 'mn-item__name', title: name }, [name]),
      el('span', { className: 'mn-item__desc' }, [summary || '']),
      action
    ]),
    el('div', { className: 'mn-item__body' }, details)
  ]);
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

// what each kind's uninstall goes by: a resource's URI, otherwise its name
const keyOf = (kind, x) => (kind === 'resources' ? x.uri : x.name);

// mcp-server's own tools for adding and removing features. They get no
// Uninstall button, so the ship can't lose the means to manage itself;
// every other tool, prompt, resource and template can be uninstalled.
const REQUIRED_TOOLS = new Set([
  'mcp/add-mcp-tool',
  'mcp/add-mcp-prompt',
  'mcp/add-mcp-resource',
  'mcp/add-mcp-template',
  'mcp/import-mcp-tools',
  'mcp/import-mcp-prompts',
  'mcp/import-mcp-resources',
  'mcp/import-mcp-templates',
  'mcp/delete-mcp-feature'
]);
const isRequired = (kind, x) => kind === 'tools' && REQUIRED_TOOLS.has(x.name);

// what the filter box matches against
const SEARCH = {
  tools: (t) => [t.name, t.description],
  prompts: (p) => [p.name, p.title, p.description],
  resources: (r) => [r.name, r.title, r.description, r.uri],
  templates: (t) => [t.name, t.title, t.description, t.uriTemplate]
};

// --- Panel ---

function render(root) {
  const data = { tools: null, prompts: null, resources: null, templates: null };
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

  // Uninstall, for anything but mcp-server's own tools (REQUIRED_TOOLS).
  // A click on it must not open or close the row it sits in.
  // TODO: uninstall mcpp-tool
  // Hidden for now: requires %mcp-server changes
  const SHOW_UNINSTALL = false;
  function deleteButton(kind, x) {
    if (!SHOW_UNINSTALL || isRequired(kind, x)) return null;
    const key = keyOf(kind, x);
    const what = KINDS[kind].deleteKind;
    return el('button', {
      type: 'button',
      className: 'mn-button--danger mn-item__action',
      onclick: async (e) => {
        e.preventDefault();
        e.stopPropagation();
        const sure = await confirmDialog(`Uninstall the ${what} ${x.name}?`,
          'MCP clients can no longer use it. To have it back, install it again.', 'Uninstall');
        if (!sure) return;
        run(kind, `Uninstall ${x.name}`, async () => {
          await callTool('mcp/delete-mcp-feature', { kind: what, key });
          return `Uninstalled ${x.name}.`;
        });
      }
    }, ['Uninstall']);
  }

  function buildList(kind) {
    const list = data[kind];
    const [one, many] = KINDS[kind].noun;
    if (!list.length) return [el('p', { className: 'mn-empty' }, [`No ${many} yet.`])];
    const q = filters[kind].value.trim().toLowerCase();
    // by name, with mcp-server's own tools (no Uninstall) at the end
    const sorted = [...list].sort((a, b) => isRequired(kind, a) - isRequired(kind, b) || a.name.localeCompare(b.name));
    const shown = q ? sorted.filter((x) => SEARCH[kind](x).some((s) => (s || '').toLowerCase().includes(q))) : sorted;
    const count = q
      ? `${shown.length} of ${list.length} ${list.length === 1 ? one : many}`
      : `${list.length} ${list.length === 1 ? one : many}`;
    return [
      el('p', { className: 'mn-hint mn-list-count' }, [count]),
      shown.length
        // over 10: the list scrolls inside the card, 10 rows tall
        ? el('div', { className: shown.length > 10 ? 'mn-items mn-scroll' : 'mn-items' }, shown.map((x) => BUILD[kind](x, deleteButton(kind, x))))
        : el('p', { className: 'mn-empty' }, [`No ${many} match “${filters[kind].value.trim()}”.`])
    ];
  }

  function show(kind, force) {
    if (!data[kind]) return;
    update(kind, [data[kind], filters[kind].value.trim()], () => buildList(kind), force);
  }

  // --- Load / poll ---

  async function load(force) {
    const results = await Promise.allSettled(Object.entries(KINDS).map(([kind, k]) =>
      scry('mcp-server', k.path).then((json) => { data[kind] = json[k.field] || []; })));
    const failed = results.find((r) => r.status === 'rejected');
    if (failed && Object.values(data).every((d) => d === null)) {
      pageStatus.set(loadError(failed.reason), { error: true });
      return;
    }
    pageStatus.set(failed ? loadError(failed.reason) : '', { error: !!failed });
    for (const kind of Object.keys(KINDS)) show(kind, force);
  }

  // --- Connect an MCP client ---
  // One button per client: it makes a session (a login of its own), then
  // shows that client's next step. Nothing keeps the session here, so
  // leaving or pressing Done forgets it. The cookie stays hidden on screen
  // until Show; the copy and the app links always carry it whole.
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

  let session = null; // {cookie, ship, local} while shown
  let client = null; // a CLIENTS key, with the session
  let reveal = false;
  let where = 'page'; // which address: 'page' or 'local'

  // the server's name in the client: urbit-zod
  const serverName = () => `urbit-${session.ship.replace(/^~/, '')}`;

  // what each client gets, from the URL and the cookie
  const LINKS = {
    cursor: (url, cookie) => `cursor://anysphere.cursor-deeplink/mcp/install?name=${encodeURIComponent(serverName())}&config=${encodeURIComponent(btoa(JSON.stringify({ url, headers: { Cookie: cookie } })))}`,
    vscode: (url, cookie) => `vscode:mcp/install?${encodeURIComponent(JSON.stringify({ name: serverName(), type: 'http', url, headers: { Cookie: cookie } }))}`
  };
  const claudeCommand = (url, cookie) => `claude mcp add --transport http ${serverName()} ${url} --header "Cookie: ${cookie}"`;

  // what a copy gives, always with the whole cookie: the command for Claude
  // Code; for the others the URL, then the cookie, a line each
  const copyable = (url) => (client === 'claude-code' ? claudeCommand(url, session.cookie) : `${url}\n${session.cookie}`);

  function startFor(key) {
    run('connect', `Create a session for ${CLIENTS[key].label}`, async () => {
      session = await startSession();
      client = key;
      reveal = false;
      where = 'page';
      buildConnect();
      // copied straight away; a browser can refuse this long after the click
      // (Safari does), so say so rather than claim it
      return await copyText(copyable(`${location.origin}/mcp`))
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
    const addresses = { page: location.origin, local: session.local };
    const url = () => `${addresses[where]}/mcp`;
    const masked = () => `${session.cookie.split('=')[0]}=${'•'.repeat(12)}`;
    const cookie = () => (reveal ? session.cookie : masked());
    const label = CLIENTS[client].label;

    // the line shown: what the client gets, the cookie hidden until Show;
    // clicking it copies it whole
    const value = el('span', {
      className: 'mn-value mn-truncate mn-copyable',
      title: 'Click to copy',
      onclick: async () => {
        const ok = await copyText(copyable(url()));
        sections.connect.status.set(ok ? 'Copied to the clipboard.' : 'Could not copy.', { error: !ok });
      }
    });
    const paint = () => {
      value.textContent = client === 'claude-code' ? claudeCommand(url(), cookie())
        : `${url()} + ${cookie()}`;
    };

    const rows = [];
    if (addresses.local !== addresses.page) {
      const pick = el('select', { id: 'mcp-connect-where', onchange: (e) => { where = e.target.value; paint(); } }, [
        el('option', { value: 'page' }, [`This page’s address (${location.host})`]),
        el('option', { value: 'local' }, ['This ship’s machine (localhost)'])
      ]);
      pick.value = where;
      rows.push(field('Client runs on', 'Use localhost when the client runs on the same machine as the ship.', [pick], pick.id));
    }

    const showButton = el('button', { type: 'button', onclick: (e) => { reveal = !reveal; e.currentTarget.textContent = reveal ? 'Hide' : 'Show'; paint(); } }, [reveal ? 'Hide' : 'Show']);
    const doneButton = el('button', { type: 'button', onclick: () => { session = null; client = null; sections.connect.status.set(''); buildConnect(); } }, ['Done']);
    const controls = CLIENTS[client].app
      ? [el('button', { type: 'button', onclick: () => { location.href = LINKS[client](url(), session.cookie); } }, [`Open in ${label}`]), showButton, doneButton]
      : [showButton, doneButton];
    const hint = CLIENTS[client].app
      ? `${label} asks before adding it. Click it to copy again. Anyone with this cookie controls your ship.`
      : client === 'claude-code'
        ? 'Paste it in a terminal. Click it to copy again. Anyone with this cookie controls your ship.'
        : 'Click it to copy again. Anyone with this cookie controls your ship.';

    // [label][what the client gets, the warning under it][buttons]
    rows.push(el('div', { className: 'mn-field mn-access' }, [
      el('span', { className: 'mn-field__label' }, [client === 'other' ? 'MCP access' : label]),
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
      'Pick the app to connect. Cursor and VS Code open with the server ready to add; Claude Code gets a command to paste in a terminal; Other gives the URL and cookie for any MCP client’s Cookie header.',
      'Each gets a login of its own, so logging out of this page leaves it connected.'
    ]),
    ...Object.entries(KINDS).map(([kind, k]) => section(kind, k.heading, k.help, [filterBox(kind)]))
  ], load);

  // the connect card has no data to wait for
  buildConnect();
  sections.connect.seen = 'static';
}

export { render };
