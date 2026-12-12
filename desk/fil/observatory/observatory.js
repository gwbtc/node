import { getShipName, scry } from '../utils.js';

function renderUrbitNetwork() {
  const root = document.getElementById('observatory-root');
  if (!root) return;

  const panels = ['top', 'bottom'].map((position) => {
    const panel = document.createElement('div');
    panel.className = `observatory-panel observatory-panel--${position}`;
    return panel;
  });
  root.replaceChildren(...panels);
}

async function loadObservatoryIdentity() {
  const name = document.getElementById('observatory-name');
  if (!name) return;

  let label;
  try {
    const { patp, nym, verified } = await scry('observatory', '/our');
    if (!patp) throw new Error('Missing Observatory patp');
    label = nym ? `${verified ? '.' : '..'}${nym.replace(/^\.+/, '')}` : patp;
  } catch {
    try {
      label = `~${await getShipName()}`;
    } catch (error) {
      console.error('Unable to load Observatory identity:', error);
    }
  }

  name.textContent = label ?? 'Identity unavailable';
  if (label) document.title = label;
}

renderUrbitNetwork();
loadObservatoryIdentity();
