import {
  copyTextToClipboard, getShipName, makePoke, makeSubscribe, onChannelUpdate,
  renderPanelLoading, scry, sendPokeAndWait
} from '../utils.js';

const app = 'observatory';
const peersByPatp = new Map();
const sponsorPatps = new Set();
const sponseePatps = new Set();
const peerFilters = { sponsors: true, sponsees: true, groundwire: true, azimuth: true };
const openPeerTabs = new Set();
const peerHeadingsShowingPatps = new Set();
const flowPagesByPatp = new Map();
const peerMessageClocks = new Map();
const peersPerPage = 16;
const flowsPerPage = 5;
const maxGraphFlowPairs = 15;
let peersPage = 0;
let peerSearchQuery = '';
let peersReceived = false;
let selectedPeer = null;
let ourIdentity = null;
let peerGraphActivityTimer;
let nextFlowMessageGradientId = 0;
let lastFullRefreshAt = null;
const lastPeerRefreshes = new Map();
let refreshAgeTimer;
const minuteMs = 60_000;
const peerRefreshInterval = 15 * minuteMs;
const refreshAllPeers = { 'refresh-peers': null };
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

function peerContactExpiry(status, seconds) {
  const hasContactStatus = status === 'live' || status === 'dead';
  return hasContactStatus && Number.isFinite(seconds) ? seconds + recentContactWindowSeconds : -Infinity;
}

function rankPeers(peers, nowSeconds = Date.now() / 1000) {
  const ranked = Array.from(peers, ([patp, { peer, activityScore }]) => {
    const { status, seconds } = getPeerActivity(peer);
    const hasContactStatus = status === 'live' || status === 'dead';
    const hasTimestamp = (hasContactStatus || status === 'unborn') && Number.isFinite(seconds);
    const timestamp = hasTimestamp ? seconds : -Infinity;
    const recent = nowSeconds < peerContactExpiry(status, seconds);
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

function formatCometNym(nym, verified, truncated = false) {
  const words = nym.replace(/^\.+/, '').split('.').filter(Boolean);
  if (!words.length) return '';
  const prefix = verified ? '.' : '..';
  return prefix + (truncated && words.length > 1 ? `${words[0]}...${words.at(-1)}` : words.join('.'));
}

function peerDisplayName(patp, full = false) {
  const domain = patp === ourIdentity?.patp
    ? ourIdentity.domain
    : peersByPatp.get(patp)?.peer?.state?.domain;
  if (domain?.type === 'groundwire' && domain.nym) {
    const nym = formatCometNym(domain.nym, domain.verified, !full);
    if (nym) return nym;
  }
  const words = patp.split(/-+/);
  return !full && words.length === 8 ? `${words[0]}_${words.at(-1)}` : patp;
}

function setGraphPeerAction(group, patp, name) {
  if (patp) {
    group.dataset.selectPeer = patp;
    group.setAttribute('role', 'button');
    group.setAttribute('tabindex', '0');
    group.setAttribute('aria-label', `View peer ${name}`);
  } else {
    delete group.dataset.selectPeer;
    group.removeAttribute('role');
    group.removeAttribute('tabindex');
    group.removeAttribute('aria-label');
  }
}

function renderPeerGraphNodes(layer, nodes, compact, animate, overview) {
  const unused = new Map(Array.from(layer.children, group => [group.dataset.nodeKey, group]));
  for (const { patp, role, x, y, radius, name } of nodes) {
    const key = role === 'self' ? 'self' : patp;
    const transform = `translate(${x}px, ${y}px)`;
    let group = unused.get(key);
    unused.delete(key);
    if (!group) {
      group = svgElement('g', { 'data-node-key': key });
      const title = svgElement('title', {});
      const label = svgElement('text', { 'text-anchor': 'middle' });
      const hitArea = svgElement('circle', { class: 'observatory-peer-graph__hit-area' });
      group.append(title, hitArea, svgElement('circle', { class: 'observatory-peer-graph__dot' }), label);
      group.style.transform = transform;
      group.style.opacity = animate ? '0' : '1';
      layer.append(group);
    }
    group.setAttribute('class', `observatory-peer-graph__node--${role}`);
    const [title, hitArea, dot, label] = group.children;
    title.textContent = name;
    label.textContent = name;
    hitArea.setAttribute('r', radius + 6);
    dot.setAttribute('r', radius);
    label.setAttribute('y', radius + (compact ? 12 : 16));
    setGraphPeerAction(group, overview && role !== 'self' ? patp : null, name);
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

function overviewGraphLink(from, to, clusterHeight) {
  const start = from.x + from.radius;
  const end = to.x - to.radius;
  const midpoint = (start + end) / 2;
  if (clusterHeight === undefined) {
    return { path: `M ${start} ${from.y} C ${midpoint} ${from.y}, ${midpoint} ${to.y}, ${end} ${to.y}` };
  }

  const span = end - start;
  const seed = peerGraphSeed(to.patp, 'overview');
  const skew = (seed & 0xff) / 127.5 - 1;
  const bow = (((seed >>> 8) & 0xff) / 127.5 - 1) * Math.min(clusterHeight * 0.24, span * 0.25);
  const angle = (to.y - from.y) / clusterHeight * Math.PI * 0.37 + skew * 0.04;
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const startX = from.x + dx * from.radius;
  const startY = from.y + dy * from.radius;
  const handle = Math.min(span * 0.32, clusterHeight * 0.27);
  const controlX = startX + dx * handle;
  const controlY = startY + dy * handle;
  const bend = midpoint + skew * span * 0.27;
  return {
    path: `M ${startX} ${startY} C ${controlX} ${controlY}, ${bend} ${to.y + bow}, ${end} ${to.y}`,
    dotted: true
  };
}

function peerGraphSeed(patp, linkKey) {
  // Patps and link keys contain only ASCII bytes.
  const key = `${patp}/${linkKey}`;
  let hash = 0x811c9dc5;
  for (let index = 0; index < key.length; index++) {
    hash = Math.imul(hash ^ key.charCodeAt(index), 0x01000193);
  }
  return hash >>> 0;
}

function flowLineColor(direction, count) {
  const base = `var(--observatory-${direction}-color)`;
  const green = 'var(--ui-ok)';
  const yellow = '#ffe34d';
  const red = '#ff4141';
  if (count <= 1) return base;
  if (count >= 167) return red;

  const [from, to, low, high] = count <= 35 ? [base, green, 1, 35]
    : count <= 100 ? [green, yellow, 35, 100]
    : [yellow, red, 100, 167];
  const percent = 100 * (count - low) / (high - low);
  return `color-mix(in srgb, ${from}, ${to} ${percent}%)`;
}

function peerFlowGraphLinks(flows, left, right, height) {
  const pairs = flows.slice(0, maxGraphFlowPairs).map(flow => ({
    flow,
    sent: { count: 0, sequence: 0 },
    received: { count: 0, sequence: 0 }
  }));
  flows.forEach((flow, index) => {
    const pair = pairs[index % maxGraphFlowPairs];
    const sent = Number.isFinite(flow.next) ? flow.next - 1 : 0;
    const received = Number.isFinite(flow.lastAcked) ? flow.lastAcked : 0;
    if (sent > 0) {
      pair.sent.count++;
      pair.sent.sequence = Math.max(pair.sent.sequence, sent);
    }
    if (received > 0) {
      pair.received.count++;
      pair.received.sequence = Math.max(pair.received.sequence, received);
    }
  });
  const active = pairs.filter(({ sent, received }) => sent.count || received.count);
  if (active.length === 0) return [];
  const upperCount = Math.ceil(active.length / 2);
  const pairOffset = Math.min(3, height * 0.12 / active.length);
  const midX = (left.x + right.x) / 2;
  const maxDepthVariation = Math.min(height * 0.06, height * 0.18 / active.length);

  return active.flatMap(({ flow, sent, received }, index) => {
    const upper = index < upperCount;
    const progress = upper ? (upperCount - index) / upperCount : (index - upperCount + 1) / (active.length - upperCount);
    const seed = peerGraphSeed(right.patp, flow.bone);
    const skew = (seed & 0xff) / 127.5 - 1;
    const depthVariation = ((seed >>> 8) & 0xff) / 127.5 - 1;
    const controlX = midX + (right.x - left.x) * 0.12 * skew;
    const depth = height * (0.09 + 0.24 * progress) + maxDepthVariation * depthVariation;
    const arc = (upper ? -1 : 1) * depth;
    const paired = sent.count > 0 && received.count > 0;
    const directions = [
      { sending: true, ...sent, offset: paired ? -pairOffset : 0 },
      { sending: false, ...received, offset: paired ? pairOffset : 0 }
    ];

    return directions.filter(({ count }) => count > 0).map(({ sending, count, sequence, offset }) => {
      const controlY = left.y + 2 * (arc + offset);
      const startNode = sending ? left : right;
      const endNode = sending ? right : left;
      const startFan = Math.atan2(controlY - startNode.y, Math.abs(controlX - startNode.x));
      const endFan = Math.atan2(controlY - endNode.y, Math.abs(controlX - endNode.x));
      const sign = sending ? 1 : -1;
      const startX = startNode.x + sign * Math.cos(startFan) * (startNode.radius + 2);
      const startY = startNode.y + Math.sin(startFan) * (startNode.radius + 2);
      const endX = endNode.x - sign * Math.cos(endFan) * (endNode.radius + 2);
      const endY = endNode.y + Math.sin(endFan) * (endNode.radius + 2);
      const side = flow.side ? ` / %${flow.side}` : '';
      const direction = sending ? 'send' : 'receive';
      const directionLabel = sending ? 'Sending' : 'Receiving';
      const phase = peerGraphSeed(right.patp, `${flow.bone}/${flow.side ?? ''}/${directionLabel}`) / 0x100000000;
      const sequenceWeight = Math.log1p(sequence);
      const title = flows.length <= maxGraphFlowPairs
        ? `${flow.bone}${side} · ${directionLabel} · Sequence ${sequence}`
        : `${directionLabel} · ${count} ${count === 1 ? 'flow' : 'flows'} · Highest sequence ${sequence}`;
      return {
        path: `M ${startX} ${startY} Q ${controlX} ${controlY} ${endX} ${endY}`,
        direction,
        title,
        color: flowLineColor(direction, count),
        opacity: 0.28 + 0.68 * sequenceWeight / (sequenceWeight + 2.5),
        phase
      };
    });
  });
}

function flowMessageGradient(id, color) {
  const gradient = svgElement('radialGradient', { id });
  for (const [offset, opacity] of [[0, 0.64], [0.35, 0.35], [1, 0]]) {
    const stop = svgElement('stop', { offset, 'stop-opacity': opacity });
    stop.style.stopColor = color;
    gradient.append(stop);
  }
  return gradient;
}

function appendFlowMessages(layer, { path, phase }, fill, rate, startTime, firstPhase) {
  const travel = 3;
  const minimumCycle = 6;
  const interval = 1 / rate;
  const count = Math.floor(minimumCycle / interval) + 1;
  const cycle = count * interval;
  const arrival = travel / cycle;
  const stagger = (phase - firstPhase + 1) % 1;

  // Stagger reusable dots on the SVG timeline, with idle time after each trip.
  for (let index = 0; index < count; index++) {
    const dot = svgElement('circle', { r: 4.5, opacity: 0, fill });
    const begin = (startTime + (stagger + index) * interval).toFixed(6);
    const timing = { begin: `${begin}s`, dur: `${cycle}s`, repeatCount: 'indefinite' };
    dot.append(
      svgElement('animateMotion', {
        ...timing, path, calcMode: 'linear', keyPoints: '0;1;1', keyTimes: `0;${arrival};1`
      }),
      svgElement('animate', {
        ...timing, attributeName: 'opacity', values: '0;1;1;0;0',
        keyTimes: `0;${0.12 / cycle};${(travel - 0.12) / cycle};${arrival};1`
      })
    );
    layer.append(dot);
  }
}

function renderPeerGraphLinks(layer, links, messageRate, peer, animate, viewChanged) {
  const key = JSON.stringify([links, messageRate]);
  if (!viewChanged && layer.dataset.links === key) return;
  layer.dataset.links = key;
  let clock = peerMessageClocks.get(peer);
  if (messageRate > 0 && !clock) {
    // Keep the first launch as the phase reference when returning to this peer.
    clock = {
      startTime: layer.ownerSVGElement.getCurrentTime(),
      firstPhase: links[0].phase
    };
    peerMessageClocks.set(peer, clock);
  }

  const old = layer.lastElementChild;
  const current = svgElement('g', {});
  const messages = svgElement('g', { class: 'observatory-peer-graph__messages', 'aria-hidden': 'true' });
  const gradients = svgElement('defs', {});
  const messageFills = new Map();
  for (const link of links) {
    const { path, direction, title, color, opacity, dotted } = link;
    const line = svgElement('path', { class: 'observatory-peer-graph__link', d: path });
    if (dotted) line.classList.add('observatory-peer-graph__link--dotted');
    if (direction) {
      line.classList.add('observatory-peer-graph__link--flow');
      line.style.stroke = color;
      line.style.strokeOpacity = String(opacity);
      const label = svgElement('title', {});
      label.textContent = title;
      line.append(label);
      if (messageRate > 0) {
        if (!messageFills.has(color)) {
          const id = `observatory-message-glow-${nextFlowMessageGradientId++}`;
          gradients.append(flowMessageGradient(id, color));
          messageFills.set(color, `url(#${id})`);
        }
        appendFlowMessages(messages, link, messageFills.get(color), messageRate, clock.startTime, clock.firstPhase);
      }
    }
    current.append(line);
  }
  if (messages.hasChildNodes()) current.append(gradients, messages);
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
  clearTimeout(peerGraphActivityTimer);
  const panel = document.getElementById('observatory-peer-graph');
  if (!panel || !ourIdentity) return;
  const width = panel.clientWidth;
  const height = panel.clientHeight;
  if (!width || !height) return;

  const compact = width < 640;
  const nodeRadius = compact ? 6 : 9;
  const node = (patp, role, x, y, radius = nodeRadius) => ({
    patp, role, x: x * width, y: y * height, radius,
    name: peerDisplayName(patp)
  });
  const overview = selectedPeer === null;
  const ourNode = node(ourIdentity.patp, 'self', overview ? 0.38 : 0.26, 0.50, nodeRadius + 4);
  const nodes = [ourNode];
  const links = [];
  let messageRate = 0;
  let description;

  if (overview) {
    const sponsor = ourIdentity.sponsor;
    description = `Peer overview for ${ourNode.name}.`;
    if (sponsor && sponsor !== ourIdentity.patp) {
      const sponsorNode = node(sponsor, 'sponsor', 0.16, 0.35);
      nodes.unshift(sponsorNode);
      links.push(overviewGraphLink(sponsorNode, ourNode));
      description += ` Sponsor: ${sponsorNode.name}.`;
    }

    const ranked = rankedPeers ?? rankPeers(peersByPatp);
    const topPeers = ranked.filter(({ patp }) => patp !== sponsor).slice(0, peerClusterPositions.length);
    for (const [index, peer] of topPeers.entries()) {
      const [x, y] = peerClusterPositions[index];
      const peerNode = node(peer.patp, 'peer', x, y);
      nodes.push(peerNode);
      links.push(overviewGraphLink(ourNode, peerNode, height));
    }
    if (topPeers.length) description += ` Top peers: ${topPeers.map(({ patp }) => peerDisplayName(patp)).join(', ')}.`;
  } else {
    const peerNode = node(selectedPeer, 'peer', 0.74, 0.50);
    nodes.push(peerNode);
    const { peer, activityScore } = peersByPatp.get(selectedPeer) ?? {};
    if (peer?.state) {
      const flows = getPeerFlows(peer.state, peer.type);
      links.push(...peerFlowGraphLinks(flows, ourNode, peerNode, height));
    }
    const { status, seconds } = getPeerActivity(peer);
    const remaining = peerContactExpiry(status, seconds) * 1000 - Date.now();
    if (remaining > 0 && links.length) {
      // Share the peer's launch rate across its active directions.
      const score = Number.isFinite(activityScore) ? Math.max(0, activityScore) : 0;
      const peerRate = Math.min(2.5, 0.18 + score / 10);
      messageRate = Math.min(0.625, peerRate / links.length);
      peerGraphActivityTimer = setTimeout(() => renderPeerGraph(), Math.min(remaining, 2_147_483_647));
    }
    description = `Selected peer ${peerNode.name} and local ship ${ourNode.name}.`;
  }

  let svg = panel.querySelector(':scope > svg');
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
  const layout = JSON.stringify([view, viewBox, nodes, links, messageRate]);
  if (svg.dataset.layout === layout) return;
  const viewChanged = svg.dataset.view !== view;
  const animate = viewChanged && svg.getAttribute('viewBox') === viewBox &&
    !matchMedia('(prefers-reduced-motion: reduce)').matches;
  svg.dataset.layout = layout;
  svg.dataset.view = view;
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('class', `observatory-peer-graph${compact ? ' observatory-peer-graph--compact' : ''}`);
  svg.setAttribute('role', overview ? 'group' : 'img');
  svg.setAttribute('aria-label', description);
  renderPeerGraphLinks(svg.children[0], links, messageRate, selectedPeer, animate, viewChanged);
  renderPeerGraphNodes(svg.children[1], nodes, compact, animate, overview);
}

function watchPeerGraphNavigation(panel) {
  let paused = null;
  window.addEventListener('observatory:before-navigation', () => {
    const { activeView, activeNetwork } = document.body.dataset;
    const svg = panel.querySelector(':scope > svg');
    if (!svg || activeView !== 'observatory' || activeNetwork !== 'urbit') return;
    clearTimeout(peerGraphActivityTimer);
    svg.pauseAnimations();
    paused = { svgTime: svg.getCurrentTime(), at: performance.now() };
  });
  window.addEventListener('observatory:navigate', ({ detail }) => {
    if (detail.view !== 'observatory' || detail.network !== 'urbit') return;
    const svg = panel.querySelector(':scope > svg');
    if (svg && paused) {
      svg.setCurrentTime(paused.svgTime + (performance.now() - paused.at) / 1000);
      svg.unpauseAnimations();
      paused = null;
    }
    renderPeerGraph();
  });
}

function renderUrbitNetwork() {
  const root = document.getElementById('observatory-root');
  if (!root) return;

  const graph = document.createElement('div');
  graph.id = 'observatory-peer-graph';
  graph.className = 'observatory-panel observatory-panel--top';
  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'observatory-peer-graph__back';
  back.textContent = '◀';
  back.title = 'Back to Peers';
  back.setAttribute('aria-label', 'Back to Peers');
  back.hidden = true;
  back.addEventListener('click', () => selectPeerTab(null));
  graph.append(back);

  const panel = document.createElement('section');
  panel.className = 'observatory-panel observatory-panel--bottom';
  panel.setAttribute('aria-label', 'Urbit peer data');
  const toolbar = document.createElement('header');
  toolbar.className = 'observatory-peer-toolbar';
  const fixedTabs = document.createElement('div');
  fixedTabs.className = 'observatory-peer-tabs__fixed';
  fixedTabs.setAttribute('role', 'tablist');
  fixedTabs.setAttribute('aria-label', 'Urbit peers');
  const openTabs = document.createElement('div');
  openTabs.id = 'observatory-open-peer-tabs';
  openTabs.className = 'observatory-peer-tabs__open';
  openTabs.setAttribute('role', 'presentation');
  fixedTabs.setAttribute('aria-owns', openTabs.id);
  toolbar.addEventListener('keydown', (event) => {
    if (event.target.getAttribute('role') !== 'tab') return;
    const buttons = [...toolbar.querySelectorAll('[role="tab"]')];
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
  const refreshAge = document.createElement('time');
  refreshAge.className = 'observatory-peer-toolbar__refresh-age';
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
  window.addEventListener('observatory:before-navigation', () => {
    for (const animation of refresh.getAnimations()) animation.cancel();
  });
  const refreshControls = document.createElement('div');
  refreshControls.className = 'observatory-peer-toolbar__refresh-controls';
  refreshControls.append(refreshAge, refresh, refreshStatus);
  const secondary = document.createElement('div');
  secondary.className = 'observatory-peer-toolbar__secondary';
  secondary.append(openTabs, refreshControls);
  toolbar.append(fixedTabs, secondary);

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
  body.append(renderPanelLoading('Loading peers', { showLabel: true }));
  const controls = document.createElement('div');
  controls.className = 'observatory-peer-list__controls';
  controls.append(renderPeerSearch(body), renderPeerFilters());
  const count = document.createElement('p');
  count.className = 'observatory-peer-list__count';
  count.setAttribute('role', 'status');
  listPanel.append(controls, count, header, body);

  const detail = document.createElement('div');
  detail.id = 'observatory-peer-detail-panel';
  detail.className = 'observatory-peer-panel__content';
  detail.setAttribute('role', 'tabpanel');
  detail.tabIndex = 0;

  panel.append(toolbar, listPanel, detail);
  root.replaceChildren(graph, panel);
  watchPeerGraphNavigation(graph);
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
  peerHeadingsShowingPatps.delete(patp);
  flowPagesByPatp.delete(patp);
  peerMessageClocks.delete(patp);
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
  const back = document.querySelector('.observatory-peer-graph__back');
  let activeTab;

  const [peersTab, ...peerTabs] = [null, ...openPeerTabs].map((patp) => {
    const selected = patp === selectedPeer;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'observatory-peer-tabs__tab';
    button.id = `observatory-peer-tab-${patp ?? 'list'}`;
    button.textContent = patp === null ? 'Peers' : peerDisplayName(patp);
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
    close.setAttribute('aria-label', `Close ${peerDisplayName(patp)} tab`);
    close.addEventListener('click', () => closePeerTab(patp));

    const group = document.createElement('div');
    group.className = 'observatory-peer-tabs__group';
    group.setAttribute('role', 'presentation');
    group.append(button, close);
    return group;
  });

  fixedStrip.replaceChildren(peersTab);
  openStrip.replaceChildren(...peerTabs);
  const refreshLabel = selectedPeer === null ? 'Refresh peers' : `Refresh ${peerDisplayName(selectedPeer)}`;
  refresh.title = refreshLabel;
  refresh.setAttribute('aria-label', refreshLabel);
  renderRefreshAge();
  listPanel.hidden = selectedPeer !== null;
  detail.hidden = selectedPeer === null;
  back.hidden = selectedPeer === null;
  detail.setAttribute('aria-labelledby', activeTab.id);
  if (selectedPeer !== null) renderPeerDetail(detail);
  renderPeerGraph();
  if (focusSelected) activeTab.focus();
}

async function refreshObservatoryPeers(button, status) {
  const peer = selectedPeer;
  const action = peer === null ? refreshAllPeers : { 'refresh-peer': peer };
  const target = peer === null ? 'peers' : peerDisplayName(peer);
  button.disabled = true;
  button.dataset.refreshState = 'pending';
  button.setAttribute('aria-busy', 'true');
  status.textContent = `Refreshing ${target}…`;
  try {
    await requestPeerRefresh(action);
    delete button.dataset.refreshState;
    if (button.getClientRects().length) {
      const highlight = { color: 'var(--ui-ok)', borderColor: 'var(--ui-ok)' };
      const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const frames = reducedMotion ? [highlight, highlight] : [
        {},
        { ...highlight, offset: 0.35, boxShadow: '0 0 0 3px color-mix(in srgb, var(--ui-ok) 25%, transparent)' },
        {}
      ];
      button.animate(frames, { duration: 420, easing: 'ease-out' });
    }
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

async function requestPeerRefresh(action, subscribe = false) {
  const poke = makePoke(app, 'observatory-action', action);
  await sendPokeAndWait(poke, subscribe ? [makeSubscribe(app, '/peers')] : []);
  const acknowledgedAt = Date.now();
  const peer = action['refresh-peer'];
  if (peer) {
    lastPeerRefreshes.set(peer, acknowledgedAt);
  } else {
    lastFullRefreshAt = acknowledgedAt;
    lastPeerRefreshes.clear();
  }
  renderRefreshAge();
}

function renderRefreshAge() {
  clearTimeout(refreshAgeTimer);
  const label = document.querySelector('.observatory-peer-toolbar__refresh-age');
  if (!label) return;
  const lastRefreshAt = lastPeerRefreshes.get(selectedPeer) ?? lastFullRefreshAt;
  if (lastRefreshAt === null) {
    label.removeAttribute('datetime');
    label.title = 'No refresh acknowledged yet';
    label.textContent = '—';
    return;
  }
  const age = Math.max(0, Date.now() - lastRefreshAt);
  const minutes = Math.floor(age / minuteMs);
  label.dateTime = new Date(lastRefreshAt).toISOString();
  label.textContent = `${minutes}m ago`;
  label.title = `Last refresh ${minutes} ${minutes === 1 ? 'minute' : 'minutes'} ago`;
  refreshAgeTimer = setTimeout(renderRefreshAge, minuteMs - age % minuteMs);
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

function paginatePeerList(list, entries, { page, pageSize, label, renderItem, savePage }) {
  if (entries.length <= pageSize) {
    savePage(0);
    list.append(...entries.map(renderItem));
    return [list];
  }

  const pageCount = Math.ceil(entries.length / pageSize);
  const pager = document.createElement('nav');
  pager.className = 'transaction-pagination';
  pager.setAttribute('aria-label', `${label} pages`);

  const previous = document.createElement('button');
  previous.type = 'button';
  previous.className = 'transaction-pagination__button';
  previous.setAttribute('aria-label', `Previous page of ${label}`);
  previous.textContent = '←';
  const next = document.createElement('button');
  next.type = 'button';
  next.className = 'transaction-pagination__button';
  next.setAttribute('aria-label', `Next page of ${label}`);
  next.textContent = '→';
  const status = document.createElement('span');
  status.className = 'transaction-pagination__status';
  status.setAttribute('aria-live', 'polite');

  function showPage(target) {
    page = Math.max(0, Math.min(target, pageCount - 1));
    savePage(page);
    const start = page * pageSize;
    list.replaceChildren(...entries.slice(start, start + pageSize).map(renderItem));
    previous.disabled = page === 0;
    next.disabled = page === pageCount - 1;
    status.textContent = `${page + 1} / ${pageCount}`;
  }

  previous.addEventListener('click', () => showPage(page - 1));
  next.addEventListener('click', () => showPage(page + 1));
  pager.append(previous, status, next);
  showPage(page);
  return [list, pager];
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
    ['Receiving', 'Last acked sequence', flow.lastAcked]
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

function renderPeerFlows(state, protocol, patp) {
  const flows = getPeerFlows(state, protocol);
  const ducts = state['by-bone'] ?? {};
  const section = document.createElement('section');
  section.className = 'observatory-peer-flows';
  const heading = document.createElement('h2');
  heading.textContent = 'Flows';
  section.append(heading, renderPeerFields([
    ['Closed', state.corked],
    ['Open', flows.length]
  ]));

  if (flows.length) {
    const list = document.createElement('ul');
    list.className = 'observatory-peer-flows__list';
    section.append(...paginatePeerList(list, flows, {
      page: flowPagesByPatp.get(patp) ?? 0,
      pageSize: flowsPerPage,
      label: 'flows',
      renderItem: renderPeerFlow,
      savePage: page => flowPagesByPatp.set(patp, page)
    }));
  } else {
    flowPagesByPatp.delete(patp);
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

function formatPeerLaneAddress(lane) {
  if (lane.type === 'address') {
    const hex = lane.address.replaceAll('.', '');
    if (!/^0x[0-9a-f]{1,12}$/i.test(hex)) return null;
    // Ames packs the IPv4 octets into the low 32 bits and the UDP port above them.
    const packed = BigInt(hex);
    const ip = [24n, 16n, 8n, 0n].map(shift => (packed >> shift) & 255n).join('.');
    return `${ip}:${packed >> 32n}`;
  }

  if (lane.port == null) return null;
  const ip = lane.address.replace(/^\./, '');
  return lane.type === 'ipv6' ? `[${ip.replaceAll('.', ':')}]:${lane.port}` : `${ip}:${lane.port}`;
}

function renderPeerDetailHeading(patp, domain) {
  const heading = document.createElement('header');
  heading.className = 'observatory-peer-detail__heading';
  const name = document.createElement('h2');
  name.className = 'observatory-peer-detail__name';
  const displayName = peerDisplayName(patp, true);
  const canToggle = domain?.type === 'groundwire' && displayName !== patp;
  name.textContent = canToggle && peerHeadingsShowingPatps.has(patp) ? patp : displayName;

  const copy = document.createElement('button');
  copy.type = 'button';
  copy.className = 'block-data-panel__copy';
  copy.textContent = 'Copy';
  copy.setAttribute('aria-label', 'Copy full peer name');
  copy.setAttribute('aria-live', 'polite');
  let copyFeedbackTimer;
  copy.addEventListener('click', async () => {
    const text = name.textContent;
    clearTimeout(copyFeedbackTimer);
    let feedback;
    try {
      await copyTextToClipboard(text);
      feedback = 'Copied';
    } catch {
      feedback = 'Copy failed';
    }
    if (!copy.isConnected || text !== name.textContent) return;
    copy.textContent = feedback;
    clearTimeout(copyFeedbackTimer);
    copyFeedbackTimer = setTimeout(() => { copy.textContent = 'Copy'; }, 1_500);
  });
  heading.append(name, copy);

  if (canToggle) {
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'observatory-peer-detail__name-toggle';
    toggle.setAttribute('aria-label', 'Display mnemonym name');
    const icon = document.createElement('span');
    icon.setAttribute('aria-hidden', 'true');
    toggle.append(icon);
    const updateToggle = () => {
      const showNym = !peerHeadingsShowingPatps.has(patp);
      name.textContent = showNym ? displayName : patp;
      icon.textContent = showNym ? '•' : '~';
      toggle.title = showNym ? 'Switch to patp' : 'Switch to nym';
      toggle.setAttribute('aria-pressed', String(showNym));
    };
    updateToggle();
    toggle.addEventListener('click', () => {
      if (!peerHeadingsShowingPatps.delete(patp)) peerHeadingsShowingPatps.add(patp);
      updateToggle();
      clearTimeout(copyFeedbackTimer);
      copy.textContent = 'Copy';
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        for (const animation of icon.getAnimations()) animation.cancel();
        icon.animate([{}, { color: 'var(--ui-ok)', transform: 'scale(1.4)', offset: 0.45 }, {}], {
          duration: 320, easing: 'ease-out'
        });
      }
    });
    heading.append(toggle);
  }
  return heading;
}

function renderPeerDetail(detail) {
  const peer = peersByPatp.get(selectedPeer)?.peer;
  const heading = renderPeerDetailHeading(selectedPeer, peer?.state?.domain);
  if (!peer) {
    const status = document.createElement('p');
    status.textContent = 'Peer data unavailable.';
    detail.replaceChildren(heading, status);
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
    detail.replaceChildren(heading, renderPeerFields(fields));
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
  if (lane?.ship != null) fields.push(['Lane ship', peerDisplayName(lane.ship)]);
  if (typeof lane?.address === 'string') fields.push(['Lane address', formatPeerLaneAddress(lane)]);

  const sponsor = state.sponsor;
  const sponsorName = sponsor && sponsor !== selectedPeer ? peerDisplayName(sponsor) : null;
  let sponsorValue = sponsor === selectedPeer ? '~' : sponsorName;
  if (sponsorName && sponsor !== ourIdentity?.patp) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'observatory-peer-detail__sponsor';
    button.dataset.sponsorPatp = sponsor;
    button.textContent = sponsorName;
    button.addEventListener('click', () => selectPeerTab(sponsor));
    sponsorValue = button;
  }

  const details = renderPeerFields([
    ['Life', state.life],
    ['Rift', state.rift],
    ['Sponsor', sponsorValue],
    ...fields
  ]);
  detail.replaceChildren(heading, details, renderPeerFlows(state, protocol, selectedPeer));
}

function parsePeerSearch(query) {
  const trimmed = query.trim().toLowerCase();
  const needle = trimmed.replace(/^[~.]+/, '');
  if (!/[a-z0-9]/.test(needle)) return null;
  const words = /\s/.test(trimmed) && !/[~.]/.test(trimmed) ? needle.split(/\s+/) : null;
  return { needle, words, preferPatp: trimmed.startsWith('~') };
}

function nymWordRank(nym, words) {
  const nameWords = nym.toLowerCase().split('.').filter(Boolean);
  if (!words.every(word => nameWords.some(name => name.startsWith(word)))) return Infinity;
  const sequenceAt = (sequence, start) =>
    sequence.every((word, index) => nameWords[start + index]?.startsWith(word));
  if (nameWords.some((_, index) => sequenceAt(words, index))) return 0;
  if (words.length <= nameWords.length) {
    for (let split = 1; split < words.length; split++) {
      if (sequenceAt(words.slice(0, split), 0) &&
          sequenceAt(words.slice(split), nameWords.length - words.length + split)) return 1;
    }
  }
  return 2;
}

function peerSearchMatches(peers, { needle, words, preferPatp }) {
  const rank = (names) => {
    const normalized = names.filter(Boolean).map(name => name.toLowerCase().replace(/^[~.]+/, ''));
    if (normalized.includes(needle)) return 0;
    if (normalized.some(name => name.startsWith(needle))) return 1;
    return normalized.some(name => name.includes(needle)) ? 2 : Infinity;
  };
  return peers.map(entry => {
    const { patp } = entry;
    const name = peerDisplayName(patp, true);
    const nym = name === patp ? '' : name;
    const patpWords = patp.split(/-+/);
    const shortPatp = patpWords.length > 1 ? `${patpWords[0]}_${patpWords.at(-1)}` : patp;
    const patpRank = words ? Infinity : rank([patp, shortPatp]);
    const nymRank = words ? nymWordRank(nym, words) : rank([nym, nym && peerDisplayName(patp)]);
    const searchName = patpRank < nymRank || (patpRank === nymRank && preferPatp) ? patp : nym;
    return { ...entry, searchName, searchRank: Math.min(patpRank, nymRank) };
  }).filter(entry => Number.isFinite(entry.searchRank))
    .sort((a, b) => a.searchRank - b.searchRank || a.patp.localeCompare(b.patp));
}

function highlightPeerSearch(element, name, { needle, words }) {
  const lower = name.toLowerCase();
  const highlighted = new Set();
  const isPatp = name.startsWith('~');
  const offset = name.match(/^[~.]+/)?.[0].length ?? 0;
  const segments = [...lower.matchAll(/[^~.\-]+/g)];
  const separator = isPatp ? '_' : '...';
  const full = Array.from({ length: name.length - offset }, (_, i) => offset + i);
  let abbreviated;
  if (segments.length > 1) {
    const first = segments[0];
    const last = segments.at(-1);
    abbreviated = [
      ...Array.from({ length: first[0].length }, (_, i) => first.index + i),
      ...Array(separator.length).fill(null),
      ...Array.from({ length: last[0].length }, (_, i) => last.index + i)
    ];
  }
  if (words) {
    for (const match of lower.matchAll(/[^.]+/g)) {
      for (const word of words) {
        if (match[0].startsWith(word)) {
          for (let i = 0; i < word.length; i++) highlighted.add(match.index + i);
        }
      }
    }
  } else {
    // Match both the full spelling and its searchable abbreviated form.
    const variants = abbreviated ? [full, abbreviated] : [full];
    for (const indices of variants) {
      const text = indices.map(i => i === null ? (isPatp ? '_' : '.') : lower[i]).join('');
      for (let start = text.indexOf(needle); start !== -1; start = text.indexOf(needle, start + 1)) {
        for (const i of indices.slice(start, start + needle.length)) {
          if (i !== null) highlighted.add(i);
        }
      }
    }
  }
  const visible = abbreviated && (!isPatp || segments.length === 8) ? abbreviated : full;
  const hiddenMatch = visible !== full && [...highlighted].some(index => !visible.includes(index));
  const text = name.slice(0, offset) + visible.map(index => index === null ? separator[0] : name[index]).join('');
  const matches = [...Array(offset).fill(false), ...visible.map(index => index === null ? hiddenMatch : highlighted.has(index))];
  for (let start = 0; start < text.length;) {
    const matched = matches[start];
    let end = start + 1;
    while (end < text.length && matches[end] === matched) end++;
    const part = text.slice(start, end);
    if (matched) {
      const mark = document.createElement('mark');
      mark.textContent = part;
      element.append(mark);
    } else {
      element.append(part);
    }
    start = end;
  }
}

function renderPeerSearch(body) {
  const form = document.createElement('form');
  form.className = 'observatory-peer-search';
  form.setAttribute('role', 'search');
  const input = document.createElement('input');
  input.type = 'search';
  input.placeholder = 'Search for peers';
  input.setAttribute('aria-label', input.placeholder);
  input.autocomplete = 'off';
  input.autocapitalize = 'none';
  input.spellcheck = false;
  const clear = document.createElement('button');
  clear.type = 'button';
  clear.textContent = '×';
  clear.setAttribute('aria-label', 'Clear peer search');
  clear.hidden = true;
  form.append(input, clear);

  const updateQuery = () => {
    peerSearchQuery = input.value;
    clear.hidden = !input.value;
    peersPage = 0;
    renderPeers();
  };
  const clearQuery = () => {
    input.value = '';
    updateQuery();
    input.focus();
  };
  input.addEventListener('input', updateQuery);
  clear.addEventListener('click', clearQuery);
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (parsePeerSearch(peerSearchQuery)) body.querySelector('.observatory-peer-list__row')?.click();
  });
  input.addEventListener('keydown', event => {
    if (event.isComposing) return;
    if (event.key === 'Escape' && input.value) {
      event.preventDefault();
      clearQuery();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const rows = body.querySelectorAll('.observatory-peer-list__row');
      if (!rows.length) return;
      event.preventDefault();
      rows[event.key === 'ArrowDown' ? 0 : rows.length - 1].focus();
    }
  });
  body.addEventListener('keydown', event => {
    if (event.key === 'Escape' && input.value) {
      event.preventDefault();
      clearQuery();
    } else if (event.target.matches('.observatory-peer-list__row') &&
               (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      const rows = [...body.querySelectorAll('.observatory-peer-list__row')];
      const index = rows.indexOf(event.target);
      event.preventDefault();
      (rows[index + (event.key === 'ArrowDown' ? 1 : -1)] ?? input).focus();
    }
  });
  window.addEventListener('keydown', event => {
    const { activeView, activeNetwork } = document.body.dataset;
    if (activeView !== 'observatory' || activeNetwork !== 'urbit' || event.key !== '/' ||
        event.defaultPrevented || event.isComposing || event.repeat ||
        event.ctrlKey || event.metaKey || event.altKey ||
        event.target?.isContentEditable || event.target?.closest?.('input, textarea, select')) return;
    event.preventDefault();
    if (selectedPeer !== null) selectPeerTab(null, false);
    input.focus();
  });
  return form;
}

function renderPeer(patp, peer, searchName, search) {
  const item = document.createElement('li');
  item.className = 'observatory-peer-list__item';
  const row = document.createElement('button');
  row.type = 'button';
  row.className = 'observatory-peer-list__row';
  row.addEventListener('click', () => selectPeerTab(patp));
  item.append(row);
  const name = document.createElement('span');
  name.className = 'observatory-peer-list__name';
  if (searchName) highlightPeerSearch(name, searchName, search);
  else name.textContent = peerDisplayName(patp);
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

function renderPeerFilters() {
  const controls = document.createDocumentFragment();
  for (const [name, filters] of [
    ['Sponsorship filters', ['sponsors', 'sponsees']],
    ['Domain filters', ['groundwire', 'azimuth']]
  ]) {
    const group = document.createElement('fieldset');
    group.className = 'observatory-peer-filters';
    group.setAttribute('aria-label', name);
    for (const filter of filters) {
      const label = document.createElement('label');
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = peerFilters[filter];
      checkbox.addEventListener('change', () => {
        peerFilters[filter] = checkbox.checked;
        peersPage = 0;
        renderPeers();
      });
      label.append(filter, checkbox);
      group.append(label);
    }
    controls.append(group);
  }
  return controls;
}

function filterPeers(rankedPeers) {
  const { sponsors, sponsees, groundwire, azimuth } = peerFilters;

  return rankedPeers.filter(({ patp, peer }) => {
    const domain = peer?.state?.domain?.type;
    const matchesDomain = (groundwire && domain === 'groundwire') || (azimuth && domain === 'azimuth');
    const matchesRole = (sponsors && sponsorPatps.has(patp)) || (sponsees && sponseePatps.has(patp));
    return matchesDomain && matchesRole;
  });
}

function renderPeers(rankedPeers = rankPeers(peersByPatp)) {
  const body = document.querySelector('.observatory-peer-list__body');
  if (!body || !peersReceived) return;

  const search = parsePeerSearch(peerSearchQuery);
  const filtered = filterPeers(rankedPeers);
  const entries = search ? peerSearchMatches(filtered, search) : filtered;
  const count = document.querySelector('.observatory-peer-list__count');
  const countText = `${entries.length.toLocaleString()} ${entries.length === 1 ? 'peer' : 'peers'}`;
  if (count.textContent !== countText) count.textContent = countText;
  if (entries.length === 0) {
    peersPage = 0;
    const status = document.createElement('p');
    status.className = 'observatory-peer-list__empty';
    status.setAttribute('role', 'status');
    status.textContent = search || peersByPatp.size ? 'No matching peers found.' : 'No peers found.';
    body.replaceChildren(status);
    return;
  }

  const list = document.createElement('ul');
  list.className = 'observatory-peer-list';
  list.setAttribute('aria-label', 'Urbit peers');
  body.replaceChildren(...paginatePeerList(list, entries, {
    page: peersPage,
    pageSize: peersPerPage,
    label: 'peers',
    renderItem: ({ patp, peer, searchName }) => renderPeer(patp, peer, searchName, search),
    savePage: page => { peersPage = page; }
  }));
}

function handleObservatoryUpdate(update) {
  const peers = update?.peers;
  if (!Array.isArray(peers?.peers) || !['all', 'put'].includes(peers.type)) return;
  peersReceived = true;

  const previousSelection = peersByPatp.get(selectedPeer);
  if (peers.type === 'all') peersByPatp.clear();
  for (const entry of peers.peers) {
    if (typeof entry?.patp === 'string') {
      peersByPatp.set(entry.patp, { peer: entry.peer, activityScore: entry['activity-score'] });
    }
  }
  sponsorPatps.clear();
  sponseePatps.clear();
  for (const [patp, { peer }] of peersByPatp) {
    const sponsor = peer?.state?.sponsor;
    if (!sponsor) continue;
    const sponsorDomain = peersByPatp.get(sponsor)?.peer?.state?.domain?.type;
    const segments = sponsor.split(/-+/).length;
    const excluded = sponsorDomain === 'azimuth' && (segments === 2 || segments === 8);
    if (!excluded) sponsorPatps.add(sponsor);
    if (sponsor !== patp) sponseePatps.add(patp);
  }
  for (const patp of openPeerTabs) {
    const tab = document.getElementById(`observatory-peer-tab-${patp}`);
    const name = peerDisplayName(patp);
    if (tab && tab.textContent !== name) {
      tab.textContent = name;
      tab.nextElementSibling?.setAttribute('aria-label', `Close ${name} tab`);
    }
  }
  const sponsor = document.querySelector('.observatory-peer-detail__sponsor');
  if (sponsor) sponsor.textContent = peerDisplayName(sponsor.dataset.sponsorPatp);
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
  const initialRefresh = requestPeerRefresh(refreshAllPeers, true);
  setInterval(() => {
    requestPeerRefresh(refreshAllPeers).catch(error => {
      console.error('Unable to refresh Observatory peers:', error);
    });
  }, peerRefreshInterval);
  try {
    await initialRefresh;
  } catch (error) {
    console.error('Unable to watch Observatory peers:', error);
    const body = document.querySelector('.observatory-peer-list__body');
    if (body && !peersReceived) {
      const status = document.createElement('p');
      status.setAttribute('role', 'status');
      status.textContent = 'Unable to load peers.';
      body.replaceChildren(status);
    }
  }
}

async function loadObservatoryIdentity() {
  const name = document.getElementById('observatory-name');

  let label;
  try {
    const response = await scry(app, '/our');
    const { our, patp = our, sponsor, domain } =
      response.our && typeof response.our === 'object' ? response.our : response;
    if (!patp) throw new Error('Missing Observatory patp');
    ourIdentity = { patp, sponsor, domain };
    label = peerDisplayName(patp, true);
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
  if (peersByPatp.has(ourIdentity?.patp)) renderPeers();
  renderPeerTabs();
}

renderUrbitNetwork();
watchObservatoryPeers();
loadObservatoryIdentity();
