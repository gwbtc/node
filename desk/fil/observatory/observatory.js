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
    const response = await fetch('/~/scry/observatory/our.json');
    if (!response.ok) throw new Error(`Identity scry failed with status ${response.status}`);
    const { patp, nym, verified } = await response.json();
    if (!patp) throw new Error('Missing Observatory patp');
    label = nym ? `${verified ? '.' : '..'}${nym.replace(/^\.+/, '')}` : patp;
  } catch {
    try {
      const response = await fetch('/~/name');
      if (!response.ok) throw new Error(`Ship name request failed with status ${response.status}`);
      const patp = (await response.text()).trim().replace(/^~/, '');
      if (patp) label = `~${patp}`;
    } catch (error) {
      console.error('Unable to load Observatory identity:', error);
    }
  }

  name.textContent = label ?? 'Identity unavailable';
  if (label) document.title = label;
}

renderUrbitNetwork();
loadObservatoryIdentity();
