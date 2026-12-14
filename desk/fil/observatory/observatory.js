import { getShipName, makePoke, makeSubscribe, onChannelUpdate, scry, sendActions, sendPokeAndWait } from '../utils.js';

const app = 'observatory';
const peersByPatp = new Map();
const openPeerTabs = new Set();
let selectedPeer = null;
let ourIdentity = null;
const recentContactWindowSeconds = 30 * 60;
const svgNamespace = 'http://www.w3.org/2000/svg';
const peerClusterPositions = [
  [0.82, 0.50], [0.72, 0.32], [0.72, 0.68], [0.84, 0.14], [0.84, 0.82]
];

function getPeerActivity(peer) {
  const qos = peer?.state?.qos;
  const status = qos?.status?.replace(/^%/, '');
  // For unborn peers, the QoS timestamp records when tracking began.
  const seconds = status === 'unborn' ? qos?.['tracking-started'] : qos?.['last-contact'];
  return { status, seconds };
}

function rankPeers(peers, nowSeconds = Date.now() / 1000) {
  const recentCutoff = nowSeconds - recentContactWindowSeconds;
  const ranked = Array.from(peers, ([patp, { peer, activityScore }]) => {
    const { status, seconds } = getPeerActivity(peer);
    const hasContactStatus = status === 'live' || status === 'dead';
    const hasTimestamp = (hasContactStatus || status === 'unborn') && Number.isFinite(seconds);
    const timestamp = hasTimestamp ? seconds : -Infinity;
    const recent = hasContactStatus && timestamp >= recentCutoff;
    let priority = 1;
    if (recent) priority = 3;
    else if (hasContactStatus) priority = 2;
    else if (status === 'unborn') priority = 0;
    const score = recent && Number.isFinite(activityScore) ? Math.max(0, activityScore) : 0;
    return { patp, peer, priority, score, timestamp };
  });

  return ranked.sort((a, b) =>
    b.priority - a.priority || b.score - a.score ||
    b.timestamp - a.timestamp || a.patp.localeCompare(b.patp)
  );
}

function svgElement(tag, attributes) {
  const element = document.createElementNS(svgNamespace, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  return element;
}

function updateGraphNode(group, transform, opacity, animate) {
  const endOpacity = String(opacity);
  const moving = group.style.transform !== transform;
  if (!moving && group.style.opacity === endOpacity) return null;
  const computed = animate ? getComputedStyle(group) : null;
  const start = computed && { transform: computed.transform, opacity: computed.opacity };
  for (const animation of group.getAnimations()) animation.cancel();
  group.style.transform = transform;
  group.style.opacity = endOpacity;
  if (!start) return null;
  return group.animate([start, { transform, opacity }], {
    duration: opacity === 0 ? 200 : moving ? 225 : 260,
    easing: 'ease-in-out'
  });
}

function setGraphPeerAction(group, patp) {
  if (patp) {
    group.dataset.selectPeer = patp;
    group.setAttribute('role', 'button');
    group.setAttribute('tabindex', '0');
    group.setAttribute('aria-label', `View peer ${patp}`);
  } else {
    delete group.dataset.selectPeer;
    group.removeAttribute('role');
    group.removeAttribute('tabindex');
    group.removeAttribute('aria-label');
  }
}

function renderPeerGraphNodes(layer, nodes, compact, animate, overview) {
  const unused = new Map(Array.from(layer.children, group => [group.dataset.nodeKey, group]));
  for (const { patp, role, x, y, radius } of nodes) {
    const duplicateSponsor = role === 'sponsor' && nodes.some(node => node.role === 'peer' && node.patp === patp);
    const key = role === 'self' ? 'self' : duplicateSponsor ? `sponsor:${patp}` : patp;
    const transform = `translate(${x}px, ${y}px)`;
    let group = unused.get(key);
    unused.delete(key);
    if (!group) {
      group = svgElement('g', { 'data-node-key': key });
      const title = svgElement('title', {});
      title.textContent = patp;
      const label = svgElement('text', { 'text-anchor': 'middle' });
      const words = patp.split(/-+/);
      // Non-comet patps have at most four hyphen-separated words.
      label.textContent = words.length > 4 ? `${words[0]}_${words.at(-1)}` : patp;
      const hitArea = svgElement('circle', { class: 'observatory-peer-graph__hit-area' });
      group.append(title, hitArea, svgElement('circle', { class: 'observatory-peer-graph__dot' }), label);
      group.style.transform = transform;
      group.style.opacity = animate ? '0' : '1';
      layer.append(group);
    }
    group.setAttribute('class', `observatory-peer-graph__node--${role}`);
    const [, hitArea, dot, label] = group.children;
    hitArea.setAttribute('r', radius + 6);
    dot.setAttribute('r', radius);
    label.setAttribute('y', radius + (compact ? 12 : 16));
    setGraphPeerAction(group, overview && role !== 'self' ? patp : null);
    updateGraphNode(group, transform, 1, animate);
  }

  for (const group of unused.values()) {
    setGraphPeerAction(group, null);
    if (!animate) {
      group.remove();
    } else if (group.style.opacity !== '0') {
      const fade = updateGraphNode(group, getComputedStyle(group).transform, 0, true);
      fade.onfinish = () => {
        if (group.style.opacity === '0') group.remove();
      };
    }
  }
}

function overviewGraphLink(from, to) {
  const start = from.x + from.radius;
  const end = to.x - to.radius;
  const bend = (start + end) / 2;
  return { path: `M ${start} ${from.y} C ${bend} ${from.y}, ${bend} ${to.y}, ${end} ${to.y}` };
}

function peerFlowGraphLinks(flows, left, right, height) {
  const active = flows.map(flow => ({
    flow,
    sent: Number.isFinite(flow.next) ? flow.next - 1 : 0,
    received: Number.isFinite(flow.lastAcked) ? flow.lastAcked : 0
  })).filter(({ sent, received }) => sent > 0 || received > 0);
  if (active.length === 0) return [];
  const upperCount = Math.ceil(active.length / 2);
  const pairOffset = Math.min(3, height * 0.12 / active.length);
  const midX = (left.x + right.x) / 2;

  return active.flatMap(({ flow, sent, received }, index) => {
    const upper = index < upperCount;
    const progress = upper ? (upperCount - index) / upperCount : (index - upperCount + 1) / (active.length - upperCount);
    const arc = (upper ? -1 : 1) * height * (0.09 + 0.24 * progress);
    const paired = sent > 0 && received > 0;
    const directions = [
      { sending: true, sequence: sent, offset: paired ? -pairOffset : 0 },
      { sending: false, sequence: received, offset: paired ? pairOffset : 0 }
    ];

    return directions.filter(({ sequence }) => sequence > 0).map(({ sending, sequence, offset }) => {
      const controlY = left.y + 2 * (arc + offset);
      const fan = Math.atan2(controlY - left.y, midX - left.x);
      const startNode = sending ? left : right;
      const endNode = sending ? right : left;
      const sign = sending ? 1 : -1;
      const startX = startNode.x + sign * Math.cos(fan) * (startNode.radius + 2);
      const startY = startNode.y + Math.sin(fan) * (startNode.radius + 2);
      const endX = endNode.x - sign * Math.cos(fan) * (endNode.radius + 2);
      const endY = endNode.y + Math.sin(fan) * (endNode.radius + 2);
      const tangent = Math.atan2(endY - controlY, endX - midX);
      const wing = angle => `${endX - 5 * Math.cos(angle)} ${endY - 5 * Math.sin(angle)}`;
      const arrow = `M ${wing(tangent - Math.PI / 6)} L ${endX} ${endY} L ${wing(tangent + Math.PI / 6)}`;
      const log = Math.log1p(sequence);
      const intensity = 15 + 85 * log / (log + 3);
      const color = sending ? 'var(--ui-ok)' : 'var(--observatory-receive-color)';
      const side = flow.side ? ` / %${flow.side}` : '';
      return {
        path: `M ${startX} ${startY} Q ${midX} ${controlY} ${endX} ${endY} ${arrow}`,
        color: `color-mix(in srgb, ${color} ${intensity}%, var(--ui-accent))`,
        title: `${flow.bone}${side} · ${sending ? 'Sending' : 'Receiving'} · Sequence ${sequence}`
      };
    });
  });
}

function renderPeerGraphLinks(layer, links, animate) {
  const key = JSON.stringify(links);
  if (layer.dataset.links === key) return;
  layer.dataset.links = key;

  const old = layer.lastElementChild;
  const current = svgElement('g', {});
  for (const { path, color, title } of links) {
    const line = svgElement('path', { class: 'observatory-peer-graph__link', d: path });
    if (color) {
      line.classList.add('observatory-peer-graph__link--flow');
      line.style.stroke = color;
      const label = svgElement('title', {});
      label.textContent = title;
      line.append(label);
    }
    current.append(line);
  }
  layer.append(current);
  if (old) {
    if (animate) {
      const opacity = getComputedStyle(old).opacity;
      for (const animation of old.getAnimations()) animation.cancel();
      old.style.opacity = '0';
      old.animate([{ opacity }, { opacity: 0 }], { duration: 110 }).onfinish = () => old.remove();
    } else {
      old.remove();
    }
  }
  if (animate && links.length) {
    // Reveal the links once the nodes are near their new positions.
    current.animate([{ opacity: 0 }, { opacity: 1 }], { delay: 150, duration: 110, fill: 'backwards' });
  }
}

function renderPeerGraph(rankedPeers) {
  const panel = document.getElementById('observatory-peer-graph');
  if (!panel || !ourIdentity) return;
  const width = panel.clientWidth;
  const height = panel.clientHeight;
  if (!width || !height) return;

  const compact = width < 640;
  const nodeRadius = compact ? 6 : 9;
  const node = (patp, role, x, y, radius = nodeRadius) => ({
    patp, role, x: x * width, y: y * height, radius
  });
  const overview = selectedPeer === null;
  const ourNode = node(ourIdentity.patp, 'self', overview ? 0.38 : 0.26, 0.50, nodeRadius + 4);
  const nodes = [ourNode];
  const links = [];
  let description;

  if (overview) {
    const sponsor = ourIdentity.sponsor;
    description = `Peer overview for ${ourIdentity.patp}.`;
    if (sponsor && sponsor !== ourIdentity.patp) {
      const sponsorNode = node(sponsor, 'sponsor', 0.16, compact ? 0.39 : 0.50);
      nodes.unshift(sponsorNode);
      links.push(overviewGraphLink(sponsorNode, ourNode));
      description += ` Sponsor: ${sponsor}.`;
    }

    const ranked = rankedPeers ?? rankPeers(peersByPatp);
    const topPeers = ranked.slice(0, peerClusterPositions.length);
    for (const [index, peer] of topPeers.entries()) {
      const [x, y] = peerClusterPositions[index];
      const peerNode = node(peer.patp, 'peer', x, y);
      nodes.push(peerNode);
      links.push(overviewGraphLink(ourNode, peerNode));
    }
    if (topPeers.length) description += ` Top peers: ${topPeers.map(({ patp }) => patp).join(', ')}.`;
  } else {
    const peerNode = node(selectedPeer, 'peer', 0.74, 0.50);
    nodes.push(peerNode);
    const peer = peersByPatp.get(selectedPeer)?.peer;
    if (peer?.state) {
      const flows = getPeerFlows(peer.state, peer.type);
      links.push(...peerFlowGraphLinks(flows, ourNode, peerNode, height));
    }
    description = `Selected peer ${selectedPeer} and local ship ${ourIdentity.patp}.`;
  }

  let svg = panel.firstElementChild;
  if (!svg) {
    svg = svgElement('svg', {});
    svg.append(svgElement('g', {}), svgElement('g', {}));
    svg.addEventListener('click', (event) => {
      const node = event.target.closest('[data-select-peer]');
      if (node) selectPeerTab(node.dataset.selectPeer, event.detail === 0);
    });
    svg.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const node = event.target.closest('[data-select-peer]');
      if (!node) return;
      event.preventDefault();
      selectPeerTab(node.dataset.selectPeer);
    });
    panel.append(svg);
  }
  const view = selectedPeer ?? 'overview';
  const viewBox = `0 0 ${width} ${height}`;
  const layout = JSON.stringify([view, viewBox, nodes, links]);
  if (svg.dataset.layout === layout) return;
  const animate = svg.dataset.view !== view && svg.getAttribute('viewBox') === viewBox &&
    !matchMedia('(prefers-reduced-motion: reduce)').matches;
  svg.dataset.layout = layout;
  svg.dataset.view = view;
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('class', `observatory-peer-graph${compact ? ' observatory-peer-graph--compact' : ''}`);
  svg.setAttribute('role', overview ? 'group' : 'img');
  svg.setAttribute('aria-label', description);
  renderPeerGraphLinks(svg.children[0], links, animate);
  renderPeerGraphNodes(svg.children[1], nodes, compact, animate, overview);
}

function renderUrbitNetwork() {
  const root = document.getElementById('observatory-root');
  if (!root) return;

  const graph = document.createElement('div');
  graph.id = 'observatory-peer-graph';
  graph.className = 'observatory-panel observatory-panel--top';

  const panel = document.createElement('section');
  panel.className = 'observatory-panel observatory-panel--bottom';
  panel.setAttribute('aria-label', 'Urbit peer data');
  const toolbar = document.createElement('header');
  toolbar.className = 'observatory-peer-toolbar';
  const tabs = document.createElement('div');
  tabs.className = 'observatory-peer-tabs';
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', 'Urbit peers');
  for (const group of ['fixed', 'open']) {
    const strip = document.createElement('div');
    strip.className = `observatory-peer-tabs__${group}`;
    strip.setAttribute('role', 'presentation');
    tabs.append(strip);
  }
  tabs.addEventListener('keydown', (event) => {
    if (event.target.getAttribute('role') !== 'tab') return;
    const buttons = [...tabs.querySelectorAll('[role="tab"]')];
    const index = buttons.indexOf(event.target);
    let next;
    if (event.key === 'ArrowRight') next = (index + 1) % buttons.length;
    else if (event.key === 'ArrowLeft') next = (index - 1 + buttons.length) % buttons.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = buttons.length - 1;
    else return;
    event.preventDefault();
    buttons[next].click();
  });
  const refresh = document.createElement('button');
  refresh.type = 'button';
  refresh.className = 'observatory-peer-toolbar__refresh';
  const refreshIcon = document.createElement('span');
  refreshIcon.setAttribute('aria-hidden', 'true');
  refreshIcon.textContent = '↻';
  refresh.append(refreshIcon);
  const refreshStatus = document.createElement('span');
  refreshStatus.className = 'observatory-peer-toolbar__refresh-status';
  refreshStatus.setAttribute('role', 'status');
  refresh.addEventListener('click', () => refreshObservatoryPeers(refresh, refreshStatus));
  toolbar.append(tabs, refresh, refreshStatus);

  const listPanel = document.createElement('div');
  listPanel.id = 'observatory-peer-list-panel';
  listPanel.className = 'observatory-peer-panel__content';
  listPanel.setAttribute('role', 'tabpanel');
  listPanel.setAttribute('aria-labelledby', 'observatory-peer-tab-list');
  const header = document.createElement('div');
  header.className = 'observatory-peer-list__header';
  for (const label of ['Name', 'Protocol', 'Connection', 'Last Contact / First Tracked']) {
    const heading = document.createElement('span');
    heading.textContent = label;
    header.append(heading);
  }
  const body = document.createElement('div');
  body.className = 'observatory-peer-list__body';
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  status.textContent = 'Loading peers…';
  body.append(status);
  listPanel.append(header, body);

  const detail = document.createElement('div');
  detail.id = 'observatory-peer-detail-panel';
  detail.className = 'observatory-peer-panel__content';
  detail.setAttribute('role', 'tabpanel');
  detail.tabIndex = 0;

  panel.append(toolbar, listPanel, detail);
  root.replaceChildren(graph, panel);
  new ResizeObserver(() => renderPeerGraph()).observe(graph);
  renderPeerTabs();
}

function selectPeerTab(patp, focusSelected = true) {
  if (patp !== null) openPeerTabs.add(patp);
  selectedPeer = patp;
  renderPeerTabs(focusSelected);
}

function closePeerTab(patp) {
  const tabs = [...openPeerTabs];
  const index = tabs.indexOf(patp);
  openPeerTabs.delete(patp);
  if (selectedPeer === patp) {
    selectedPeer = (index === 0 ? tabs[1] : tabs[index - 1]) ?? null;
  }
  renderPeerTabs(true);
}

function renderPeerTabs(focusSelected = false) {
  const fixedStrip = document.querySelector('.observatory-peer-tabs__fixed');
  const openStrip = document.querySelector('.observatory-peer-tabs__open');
  const refresh = document.querySelector('.observatory-peer-toolbar__refresh');
  const listPanel = document.getElementById('observatory-peer-list-panel');
  const detail = document.getElementById('observatory-peer-detail-panel');
  let activeTab;

  const [peersTab, ...peerTabs] = [null, ...openPeerTabs].map((patp) => {
    const selected = patp === selectedPeer;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'observatory-peer-tabs__tab';
    button.id = `observatory-peer-tab-${patp ?? 'list'}`;
    button.textContent = patp ?? 'Peers';
    button.tabIndex = selected ? 0 : -1;
    button.setAttribute('role', 'tab');
    button.setAttribute('aria-selected', String(selected));
    button.setAttribute('aria-controls', patp === null ? listPanel.id : detail.id);
    button.addEventListener('click', () => selectPeerTab(patp));
    if (selected) activeTab = button;
    if (patp === null) return button;

    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'observatory-peer-tabs__close';
    close.textContent = '×';
    close.setAttribute('aria-label', `Close ${patp} tab`);
    close.addEventListener('click', () => closePeerTab(patp));

    const group = document.createElement('div');
    group.className = 'observatory-peer-tabs__group';
    group.setAttribute('role', 'presentation');
    group.append(button, close);
    return group;
  });

  fixedStrip.replaceChildren(peersTab);
  openStrip.replaceChildren(...peerTabs);
  const refreshLabel = selectedPeer === null ? 'Refresh peers' : `Refresh ${selectedPeer}`;
  refresh.title = refreshLabel;
  refresh.setAttribute('aria-label', refreshLabel);
  listPanel.hidden = selectedPeer !== null;
  detail.hidden = selectedPeer === null;
  detail.setAttribute('aria-labelledby', activeTab.id);
  if (selectedPeer !== null) renderPeerDetail(detail);
  renderPeerGraph();
  if (focusSelected) {
    activeTab.focus();
  } else if (selectedPeer !== null) {
    const strip = openStrip.getBoundingClientRect();
    const tab = activeTab.parentElement.getBoundingClientRect();
    if (tab.left < strip.left) openStrip.scrollLeft += tab.left - strip.left;
    else if (tab.right > strip.right) openStrip.scrollLeft += tab.right - strip.right;
  }
}

async function refreshObservatoryPeers(button, status) {
  const peer = selectedPeer;
  const action = peer === null ? { 'refresh-peers': null } : { 'refresh-peer': peer };
  const target = peer ?? 'peers';
  button.disabled = true;
  button.dataset.refreshState = 'pending';
  button.setAttribute('aria-busy', 'true');
  status.textContent = `Refreshing ${target}…`;
  try {
    await sendPokeAndWait(makePoke(app, 'observatory-action', action));
    button.dataset.refreshState = 'complete';
    status.textContent = `Refresh complete for ${target}.`;
  } catch (error) {
    button.dataset.refreshState = 'failed';
    status.textContent = `Unable to refresh ${target}.`;
    console.error('Unable to request Observatory refresh:', error);
  } finally {
    button.disabled = false;
    button.removeAttribute('aria-busy');
  }
}

function renderPeerTimestamp(seconds) {
  const date = new Date(Number.isFinite(seconds) ? seconds * 1000 : NaN);
  if (Number.isNaN(date.getTime())) {
    const missing = document.createElement('span');
    missing.textContent = '—';
    return missing;
  }
  const time = document.createElement('time');
  time.dateTime = date.toISOString();
  time.textContent = date.toLocaleString();
  return time;
}

function renderPeerFields(fields) {
  const list = document.createElement('dl');
  list.className = 'observatory-peer-detail__fields';
  for (const [label, value] of fields) {
    const row = document.createElement('div');
    const term = document.createElement('dt');
    term.textContent = label;
    const description = document.createElement('dd');
    description.append(value ?? '—');
    row.append(term, description);
    list.append(row);
  }
  return list;
}

function renderPeerDuct(duct) {
  if (!duct?.length) return '—';
  const wires = document.createElement('ol');
  wires.className = 'observatory-peer-detail__duct';
  for (const [index, wire] of duct.entries()) {
    const item = document.createElement('li');
    item.textContent = `/${wire.join('/')}`;
    item.style.opacity = String(1 - 0.5 * index / Math.max(1, duct.length - 1));
    wires.append(item);
  }
  return wires;
}

function renderPeerFlow(flow) {
  const item = document.createElement('li');
  item.className = 'observatory-peer-flow';
  const title = document.createElement('h3');
  title.textContent = flow.bone;
  const body = document.createElement('div');
  body.className = 'observatory-peer-flow__body';
  const header = document.createElement('header');
  header.className = 'observatory-peer-flow__header';
  const fields = [['Duct', renderPeerDuct(flow.duct)]];
  if (flow.side) fields.unshift(['Side', `%${flow.side}`]);
  header.append(renderPeerFields(fields));
  if (flow.halted) {
    const halted = document.createElement('p');
    halted.className = 'observatory-peer-flow__halted';
    halted.textContent = 'Halted';
    header.append(halted);
  }

  const counters = document.createElement('div');
  counters.className = 'observatory-peer-flow__counters';
  for (const [name, label, value] of [
    ['Sending', 'Next sequence', flow.next],
    ['Receiving', 'Last acknowledged sequence', flow.lastAcked]
  ]) {
    const group = document.createElement('section');
    const heading = document.createElement('h4');
    heading.textContent = name;
    group.append(heading, renderPeerFields([[label, value]]));
    counters.append(group);
  }
  body.append(header, counters);
  item.append(title, body);
  return item;
}

function getPeerFlows(state, protocol) {
  const ducts = state['by-bone'] ?? {};
  let flows;
  if (protocol === 'ames') {
    const sending = state.sending ?? {};
    const receiving = state.receiving ?? {};
    const halted = new Set((state.halted ?? []).map(String));
    const bones = new Set([...Object.keys(sending), ...Object.keys(receiving), ...halted]);
    flows = Array.from(bones, bone => ({
      bone,
      duct: ducts[bone],
      halted: halted.has(bone),
      next: sending[bone]?.next,
      lastAcked: receiving[bone]?.['last-acked']
    }));
  } else {
    flows = Object.entries(state.flows ?? {}).map(([key, flow]) => {
      const [bone, side] = key.split('/');
      return {
        bone,
        side,
        // Mesa binds the initiating side to a local duct in the ossuary.
        duct: side === 'for' ? ducts[bone] : undefined,
        halted: flow.halt,
        next: flow.next,
        lastAcked: flow['last-acked']
      };
    });
  }
  return flows.sort((a, b) => a.bone.localeCompare(b.bone, undefined, { numeric: true }) ||
    (a.side ?? '').localeCompare(b.side ?? ''));
}

function renderPeerFlows(state, protocol) {
  const flows = getPeerFlows(state, protocol);
  const ducts = state['by-bone'] ?? {};
  const section = document.createElement('section');
  section.className = 'observatory-peer-flows';
  const heading = document.createElement('h2');
  heading.textContent = 'Flows';
  const openHeading = document.createElement('h3');
  openHeading.className = 'observatory-peer-flows__open';
  openHeading.textContent = 'Open';
  section.append(heading, renderPeerFields([['Closed', state.corked]]), openHeading);

  if (flows.length) {
    const list = document.createElement('ul');
    list.className = 'observatory-peer-flows__list';
    list.append(...flows.map(renderPeerFlow));
    section.append(list);
  } else {
    const empty = document.createElement('p');
    empty.textContent = 'No flows open.';
    section.append(empty);
  }

  const displayedDucts = new Set(flows.filter(flow => flow.duct !== undefined).map(flow => flow.bone));
  const otherDucts = Object.entries(ducts).filter(([bone]) => !displayedDucts.has(bone));
  if (otherDucts.length) {
    const label = document.createElement('h3');
    label.textContent = 'Other bone bindings';
    section.append(label, renderPeerFields(otherDucts.map(([bone, duct]) => [
      `Bone ${bone}`, renderPeerDuct(duct)
    ])));
  }
  return section;
}

function renderPeerDetail(detail) {
  const peer = peersByPatp.get(selectedPeer)?.peer;
  if (!peer) {
    const status = document.createElement('p');
    status.textContent = 'Peer data unavailable.';
    detail.replaceChildren(status);
    return;
  }

  const alien = peer.type === 'alien-ames' || peer.type === 'alien-mesa';
  const protocol = alien ? peer.type.slice('alien-'.length) : peer.type;
  const { status, seconds } = getPeerActivity(peer);
  const fields = [
    ['Protocol', protocol],
    ['Connection', alien ? 'alien' : status ?? 'unknown']
  ];
  const state = peer.state;
  if (!state) {
    detail.replaceChildren(renderPeerFields(fields));
    return;
  }

  fields.push([status === 'unborn' ? 'First tracked' : 'Last contact', renderPeerTimestamp(seconds)]);

  const transport = protocol === 'ames' ? state.route : state.lane;
  if (protocol === 'ames') {
    fields.push(['Route', transport ? (transport.direct ? 'Direct' : 'Indirect') : null]);
  } else {
    fields.push(['Lane hop count', transport?.hop]);
  }
  const lane = transport?.lane;
  fields.push(['Lane type', lane?.type]);
  if (lane?.ship != null) fields.push(['Lane ship', lane.ship]);
  if (lane?.address != null) fields.push(['Lane address', lane.address]);
  if (lane?.port != null) fields.push(['Lane port', lane.port]);

  const details = renderPeerFields([
    ['Life', state.life],
    ['Rift', state.rift],
    ['Sponsor', state.sponsor],
    ...fields
  ]);
  detail.replaceChildren(details, renderPeerFlows(state, protocol));
}

function renderPeer(patp, peer) {
  const item = document.createElement('li');
  item.className = 'observatory-peer-list__item';
  const row = document.createElement('button');
  row.type = 'button';
  row.className = 'observatory-peer-list__row';
  row.addEventListener('click', () => selectPeerTab(patp));
  item.append(row);
  const name = document.createElement('span');
  name.className = 'observatory-peer-list__name';
  name.textContent = patp;
  row.append(name);

  const alien = peer?.type === 'alien-ames' || peer?.type === 'alien-mesa';
  const protocol = alien ? peer.type.slice('alien-'.length) : peer?.type;
  if (protocol !== 'ames' && protocol !== 'mesa') return item;

  const protocolLabel = document.createElement('span');
  protocolLabel.textContent = protocol;
  const { status, seconds } = getPeerActivity(peer);
  const statusLabel = document.createElement('span');
  statusLabel.textContent = alien ? 'alien' : status || 'unknown';
  row.append(protocolLabel, statusLabel);
  if (!alien) row.append(renderPeerTimestamp(seconds));
  return item;
}

function renderPeers(rankedPeers) {
  const body = document.querySelector('.observatory-peer-list__body');
  if (!body) return;

  if (peersByPatp.size === 0) {
    const status = document.createElement('p');
    status.textContent = 'No peers found.';
    body.replaceChildren(status);
    return;
  }

  const list = document.createElement('ul');
  list.className = 'observatory-peer-list';
  list.setAttribute('aria-label', 'Urbit peers');
  for (const { patp, peer } of rankedPeers) {
    list.append(renderPeer(patp, peer));
  }
  body.replaceChildren(list);
}

function handleObservatoryUpdate(update) {
  const peers = update?.peers;
  if (!Array.isArray(peers?.peers) || !['all', 'put'].includes(peers.type)) return;

  const previousSelection = peersByPatp.get(selectedPeer);
  if (peers.type === 'all') peersByPatp.clear();
  for (const entry of peers.peers) {
    if (typeof entry?.patp === 'string') {
      peersByPatp.set(entry.patp, { peer: entry.peer, activityScore: entry['activity-score'] });
    }
  }
  const rankedPeers = rankPeers(peersByPatp);
  renderPeers(rankedPeers);
  if (selectedPeer === null) renderPeerGraph(rankedPeers);
  if (selectedPeer !== null && peersByPatp.get(selectedPeer) !== previousSelection) {
    const detail = document.getElementById('observatory-peer-detail-panel');
    if (detail) renderPeerDetail(detail);
    renderPeerGraph();
  }
}

async function watchObservatoryPeers() {
  onChannelUpdate('observatory-update', handleObservatoryUpdate);
  try {
    const response = await sendActions([
      makePoke(app, 'observatory-action', { 'refresh-peers': null }),
      makeSubscribe(app, '/peers')
    ]);
    if (!response.ok) throw new Error(`Peer watch request failed with status ${response.status}`);
  } catch (error) {
    console.error('Unable to watch Observatory peers:', error);
    const status = document.querySelector('.observatory-peer-list__body [role="status"]');
    if (status) status.textContent = 'Unable to load peers.';
  }
}

async function loadObservatoryIdentity() {
  const name = document.getElementById('observatory-name');

  let label;
  try {
    const response = await scry(app, '/our');
    const { our, patp = our, sponsor, nym, verified } =
      response.our && typeof response.our === 'object' ? response.our : response;
    if (!patp) throw new Error('Missing Observatory patp');
    ourIdentity = { patp, sponsor };
    label = nym ? `${verified ? '.' : '..'}${nym.replace(/^\.+/, '')}` : patp;
  } catch {
    try {
      label = `~${await getShipName()}`;
      ourIdentity = { patp: label };
    } catch (error) {
      console.error('Unable to load Observatory identity:', error);
    }
  }

  if (name) name.textContent = label ?? 'Identity unavailable';
  if (label) document.title = label;
  renderPeerGraph();
}

renderUrbitNetwork();
watchObservatoryPeers();
loadObservatoryIdentity();
