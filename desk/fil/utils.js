const channelId = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
const channelPath = `/~/channel/${channelId}`;
const subscriptions = new Map();
const updateHandlers = new Map();
const pendingPokes = new Map();
let actionId = 0;
let eventSource;
let shipNameRequest;

export const channelEvents = new EventTarget();

export function renderPanelLoading(label, { key, showLabel = false } = {}) {
  const status = document.createElement('div');
  status.className = 'panel-loading';
  status.setAttribute('role', 'status');
  if (key !== undefined) status.dataset.renderKey = key;
  if (showLabel) {
    const text = document.createElement('p');
    text.className = 'panel-loading__label';
    text.textContent = label;
    status.append(text);
  } else {
    status.setAttribute('aria-label', label);
  }

  const dots = document.createElement('span');
  dots.className = 'panel-loading__dots';
  dots.setAttribute('aria-hidden', 'true');
  for (let index = 0; index < 4; index++) {
    const dot = document.createElement('span');
    dot.className = 'panel-loading__dot';
    dot.textContent = '■';
    dots.append(dot);
  }
  status.append(dots);
  return status;
}

export async function copyTextToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Some browsers expose the Clipboard API but deny writes.
    }
  }

  const textarea = document.createElement('textarea');
  textarea.readOnly = true;
  textarea.setAttribute('aria-hidden', 'true');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.append(textarea);
  try {
    textarea.select();
    if (!document.execCommand('copy')) throw new Error('Clipboard copy failed');
  } finally {
    textarea.remove();
  }
}

export function getShipName() {
  shipNameRequest ??= (async () => {
    const embeddedName = document.documentElement.getAttribute('our');
    if (embeddedName) return embeddedName.trim().replace(/^~/, '');
    const response = await fetch('/~/name');
    if (!response.ok) throw new Error(`Ship name request failed with status ${response.status}`);
    const name = (await response.text()).trim().replace(/^~/, '');
    if (!name) throw new Error('Ship name response was empty');
    return name;
  })().catch((error) => {
    shipNameRequest = undefined;
    throw error;
  });
  return shipNameRequest;
}

export async function scry(app, path) {
  const response = await fetch(`/~/scry/${app}${path}.json`);
  if (!response.ok) throw new Error(`Scry ${app}${path} failed with status ${response.status}`);
  return response.json();
}

export function onChannelUpdate(mark, handler) {
  if (!updateHandlers.has(mark)) updateHandlers.set(mark, new Set());
  updateHandlers.get(mark).add(handler);
}

function startChannelStream() {
  if (eventSource) return;
  eventSource = new EventSource(channelPath);
  eventSource.addEventListener('open', () => channelEvents.dispatchEvent(new Event('open')));
  eventSource.addEventListener('error', () => {
    if (eventSource.readyState === EventSource.CONNECTING) {
      channelEvents.dispatchEvent(new Event('reconnecting'));
    }
  });
  eventSource.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    // Eyre's SSE event ID is separate from the action ID in the JSON body.
    const eventId = Number(event.lastEventId);
    if (event.lastEventId && Number.isSafeInteger(eventId)) {
      sendActions([{ id: ++actionId, action: 'ack', 'event-id': eventId }])
        .catch((error) => console.error('Unable to acknowledge channel event:', error));
    }
    if (message.response === 'poke') pendingPokes.get(message.id)?.(message);
    if (message.response === 'diff') {
      for (const handler of updateHandlers.get(message.mark) ?? []) handler(message.json);
    }
  });
}

export async function sendActions(actions) {
  const needsShip = actions.some(({ action }) => action === 'subscribe' || action === 'poke');
  const ship = needsShip ? await getShipName() : undefined;
  const body = actions.map((action) =>
    action.action === 'subscribe' || action.action === 'poke' ? { ...action, ship } : action
  );
  const response = await fetch(channelPath, {
    method: 'PUT',
    body: JSON.stringify(body)
  });
  // Eyre creates the channel on the first successful PUT.
  if (response.ok) startChannelStream();
  return response;
}

export function hasSubscription(app, path) {
  return subscriptions.has(`${app}${path}`);
}

export function makeSubscribe(app, path) {
  const id = ++actionId;
  subscriptions.set(`${app}${path}`, id);
  return { id, action: 'subscribe', app, path };
}

export function makeUnsubscribe(app, path) {
  const key = `${app}${path}`;
  const subscription = subscriptions.get(key);
  subscriptions.delete(key);
  return { id: ++actionId, action: 'unsubscribe', subscription };
}

export function makePoke(app, mark, json) {
  return { id: ++actionId, action: 'poke', app, mark, json };
}

export async function sendPokeAndWait(poke, followingActions = []) {
  let timeout;
  try {
    await new Promise((resolve, reject) => {
      pendingPokes.set(poke.id, ({ ok, err }) => {
        if (ok === 'ok') resolve();
        else reject(new Error(Array.isArray(err) ? err.join('\n') : err || `Poke rejected by ${poke.app}`));
      });
      timeout = setTimeout(() => reject(new Error(`No poke acknowledgment from ${poke.app}`)), 30_000);
      sendActions([poke, ...followingActions]).then((response) => {
        if (!response.ok) throw new Error(`Poke request failed with status ${response.status}`);
      }).catch(reject);
    });
  } finally {
    clearTimeout(timeout);
    pendingPokes.delete(poke.id);
  }
}
