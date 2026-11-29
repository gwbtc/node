// Bitcoin wallet: the coins (UTXOs) spv-wallet holds for this ship, and a
// transaction builder on top of spv-wallet's own draft actions. Nothing here
// keeps bitcoin state of its own; every write is one of the wallet's actions.
//
//   find   GET  /grubbery/api/peek/sys/link/wallet/dest.lanes  -> ["/<wallet path>"]
//   read   GET  /grubbery/api/peek/<wallet>/labels.wallet_labels?blot=/json
//               BIP-329 entries: accounts, addresses, outputs (coins), spends
//          GET  /grubbery/api/peek/<wallet>/drafts.wallet_drafts?blot=/json
//               { <account ref>: draft }, one draft per account
//   write  POST /grubbery/api/poke/<wallet>/main.sig?blot=/json  { action, account, … }
//               add-input, remove-input, add-output, delete-output,
//               set-change-config, clear-change-config, set-auto-select-mode,
//               run-auto-select, clear-draft, derive-next, full-scan,
//               refresh {chain, index} (one address),
//               sign-transaction {version?, locktime?, sequence?} (signs the
//               draft and keeps it in signs), broadcast-signed
//          GET  /grubbery/api/peek/<wallet>/signs.wallet_signs?blot=/json
//               { <account ref>: {hex, fee, version, locktime, sequence} },
//               the draft signed and kept, not sent; any draft change or a
//               broadcast drops it
//          GET  /grubbery/api/peek/<wallet>/registry.wallet_registry?blot=/json
//               the wallet's running jobs: {accounts: {<ref>: {scan, refresh: {…}}},
//               wallets: {<key>: {discover}}}, each a proc/<id>.json
//          GET  /grubbery/api/peek/<wallet>/results.wallet_results?blot=/json
//               { <account ref>: {action, at, error, txid} }, the outcome
//               of the last build, sign or broadcast (error and txid may be null)
//

import { el, createPanel, confirmDialog, copyText, statusLine, runWithStatus, isShown } from '../lib.js';

const GRUB = '/grubbery/api';
const WALLET_PAGE = '/groundwire/wallet';

// the wallet (or grubbery) is not on this ship
class Missing extends Error {}

async function getJSON(path) {
  let res;
  try {
    res = await fetch(`${GRUB}/peek/${path}`, { credentials: 'same-origin' });
  } catch {
    throw new Error('your ship did not answer');
  }
  if (res.status === 401 || res.status === 403) throw new Error('you are signed out');
  if (res.status === 404) throw new Missing('not found');
  const json = /json/.test(res.headers.get('content-type') || '') ? await res.json().catch(() => null) : null;
  if (!res.ok) throw new Error(`http ${res.status}`);
  if (json === null) throw new Missing('not JSON');
  return json;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// --- Formatting ---

const sats = (n) => `${Number(n).toLocaleString('en-US')} sats`;
const btc = (n) => `${(Number(n) / 1e8).toFixed(8)} BTC`;
const short = (s, head = 8, tail = 6) => (s.length > head + tail + 1 ? `${s.slice(0, head)}…${s.slice(-tail)}` : s);

const NETWORKS = { main: 'Mainnet', testnet3: 'Testnet3', testnet4: 'Testnet4', signet: 'Signet', regtest: 'Regtest' };
const SPEND_NAMES = { p2wpkh: 'Native SegWit', p2tr: 'Taproot', 'p2sh-p2wpkh': 'Wrapped SegWit', p2pkh: 'Legacy' };
// BIP-329 origin descriptor -> the wallet's spend type (+from-descriptor)
const FROM_DESCRIPTOR = { wpkh: 'p2wpkh', tr: 'p2tr', sh: 'p2sh-p2wpkh', pkh: 'p2pkh', wsh: 'p2wpkh', pk: 'p2pkh' };

// --- Fees: the same table and sums as the wallet's lib/tx/fees.hoon ---

const DEFAULT_RATE = 2; // sat/vB, as the wallet's own simple page
const OVERHEAD_VB = 11;
const DUST = 204;
const INPUT_VB = { p2pkh: 148, p2wpkh: 68, 'p2sh-p2wpkh': 91, p2tr: 58 };
const OUTPUT_VB = { p2pkh: 34, p2wpkh: 31, 'p2sh-p2wpkh': 32, p2tr: 43 };

// address -> spend type, as +address-to-spend; null if not an address
function addressSpend(address) {
  const a = address.toLowerCase();
  if (/^(bc1p|tb1p|bcrt1p)/.test(a)) return 'p2tr';
  if (/^(bc1q|tb1q|bcrt1q)/.test(a)) return 'p2wpkh';
  if (/^[32]/.test(address)) return 'p2sh-p2wpkh';
  if (/^[1mn]/.test(address)) return 'p2pkh';
  return null;
}

// the prefixes an address on each network starts with
const PREFIXES = {
  main: [/^bc1[qp]/i, /^[13]/],
  testnet3: [/^tb1[qp]/i, /^[mn2]/],
  testnet4: [/^tb1[qp]/i, /^[mn2]/],
  signet: [/^tb1[qp]/i, /^[mn2]/],
  regtest: [/^bcrt1[qp]/i, /^[mn2]/]
};

// '' if fine, else why not
function checkAddress(address, network) {
  if (!/^[a-zA-Z0-9]{26,90}$/.test(address)) return 'That is not a bitcoin address.';
  const bech = /^(bc|tb|bcrt)1/i.test(address);
  if (bech && address !== address.toLowerCase() && address !== address.toUpperCase()) return 'A bech32 address is all lower case or all upper case.';
  if (!(PREFIXES[network] || PREFIXES.main).some((re) => re.test(address))) {
    return `That address is for another network: this account is on ${NETWORKS[network] || network}.`;
  }
  if (!addressSpend(address)) return 'The wallet cannot pay that kind of address.';
  return '';
}

// what the wallet will do with a draft: size, fee, change
function feeInfo(draft, account, feeRate) {
  const inputs = draft?.inputs || [];
  const outputs = draft?.outputs || [];
  const change = draft?.change || null;
  const totalIn = inputs.reduce((s, i) => s + i.amount, 0);
  const totalOut = outputs.reduce((s, o) => s + o.amount, 0);
  const vbytes = OVERHEAD_VB
    + inputs.reduce((s, i) => s + (INPUT_VB[i.spend] || 68), 0)
    + outputs.reduce((s, o) => s + (OUTPUT_VB[addressSpend(o.address)] || 31), 0)
    + (change ? OUTPUT_VB[addressSpend(change.address)] || 31 : 0);
  const rate = change ? change['fee-rate'] : feeRate;
  const info = { totalIn, totalOut, vbytes, rate, inputs: inputs.length, outputs: outputs.length };
  if (!rate) return { ...info, state: 'no-rate' };
  // nothing to weigh up until there is something on both sides
  if (!inputs.length || !outputs.length) return { ...info, fee: vbytes * rate, state: 'empty' };
  const fee = vbytes * rate;
  if (!change) {
    // no change: whatever the outputs leave is the fee
    const left = totalIn - totalOut;
    if (left < 0) return { ...info, fee, state: 'short', short: -left };
    const state = left > fee * 2 && left - fee > DUST ? 'overpay' : left < fee ? 'under' : 'no-change';
    return { ...info, fee: left, wanted: fee, state };
  }
  const need = totalOut + fee;
  if (totalIn < need) return { ...info, fee, state: 'short', short: need - totalIn };
  const rest = totalIn - need;
  if (rest < DUST) return { ...info, fee: fee + rest, state: 'dust', dust: rest };
  return { ...info, fee, change: rest, state: 'ok' };
}

// --- Wallet fingerprints ---

// A wallet's fingerprint, as BIP-32 has it: the first 4 bytes of
// RIPEMD-160(SHA-256(public key)) of its master key.
// The labels tie an account to its wallet through this.
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

// base58 text -> bytes (the checksum is not checked: the wallet wrote it)
function base58(text) {
  let n = 0n;
  for (const ch of text) {
    const v = B58.indexOf(ch);
    if (v < 0) return null;
    n = n * 58n + BigInt(v);
  }
  const out = [];
  while (n > 0n) { out.unshift(Number(n & 0xffn)); n >>= 8n; }
  for (const ch of text) { if (ch !== '1') break; out.unshift(0); }
  return Uint8Array.from(out);
}

const SHA_K = Uint32Array.from([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
]);

// padded message: big-endian length for SHA-256, little-endian for RIPEMD-160
function pad(bytes, bigEndian) {
  const len = ((bytes.length + 9 + 63) >> 6) << 6;
  const m = new Uint8Array(len);
  m.set(bytes);
  m[bytes.length] = 0x80;
  const bits = bytes.length * 8;
  for (let i = 0; i < 4; i++) {
    m[bigEndian ? len - 1 - i : len - 8 + i] = (bits >>> (8 * i)) & 0xff;
  }
  return m;
}

function sha256(bytes) {
  const m = pad(bytes, true);
  const h = Uint32Array.from([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const w = new Uint32Array(64);
  const ror = (x, n) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < m.length; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = (m[o + 4 * i] << 24) | (m[o + 4 * i + 1] << 16) | (m[o + 4 * i + 2] << 8) | m[o + 4 * i + 3];
    for (let i = 16; i < 64; i++) {
      const s0 = ror(w[i - 15], 7) ^ ror(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = ror(w[i - 2], 17) ^ ror(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = w[i - 16] + s0 + w[i - 7] + s1;
    }
    let [a, b, c, d, e, f, g, k] = h;
    for (let i = 0; i < 64; i++) {
      const t1 = k + (ror(e, 6) ^ ror(e, 11) ^ ror(e, 25)) + ((e & f) ^ (~e & g)) + SHA_K[i] + w[i];
      const t2 = (ror(a, 2) ^ ror(a, 13) ^ ror(a, 22)) + ((a & b) ^ (a & c) ^ (b & c));
      k = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += k;
  }
  const out = new Uint8Array(32);
  h.forEach((x, i) => { out[4 * i] = x >>> 24; out[4 * i + 1] = x >>> 16; out[4 * i + 2] = x >>> 8; out[4 * i + 3] = x; });
  return out;
}

const RL = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 7, 4, 13, 1, 10, 6, 15, 3, 12, 0, 9, 5, 2, 14, 11, 8, 3, 10, 14, 4, 9, 15, 8, 1, 2, 7, 0, 6, 13, 11, 5, 12, 1, 9, 11, 10, 0, 8, 12, 4, 13, 3, 7, 15, 14, 5, 6, 2, 4, 0, 5, 9, 7, 12, 2, 10, 14, 1, 3, 8, 11, 6, 15, 13];
const RR = [5, 14, 7, 0, 9, 2, 11, 4, 13, 6, 15, 8, 1, 10, 3, 12, 6, 11, 3, 7, 0, 13, 5, 10, 14, 15, 8, 12, 4, 9, 1, 2, 15, 5, 1, 3, 7, 14, 6, 9, 11, 8, 12, 2, 10, 0, 4, 13, 8, 6, 4, 1, 3, 11, 15, 0, 5, 12, 2, 13, 9, 7, 10, 14, 12, 15, 10, 4, 1, 5, 8, 7, 6, 2, 13, 14, 0, 3, 9, 11];
const SL = [11, 14, 15, 12, 5, 8, 7, 9, 11, 13, 14, 15, 6, 7, 9, 8, 7, 6, 8, 13, 11, 9, 7, 15, 7, 12, 15, 9, 11, 7, 13, 12, 11, 13, 6, 7, 14, 9, 13, 15, 14, 8, 13, 6, 5, 12, 7, 5, 11, 12, 14, 15, 14, 15, 9, 8, 9, 14, 5, 6, 8, 6, 5, 12, 9, 15, 5, 11, 6, 8, 13, 12, 5, 12, 13, 14, 11, 8, 5, 6];
const SR = [8, 9, 9, 11, 13, 15, 15, 5, 7, 7, 8, 11, 14, 14, 12, 6, 9, 13, 15, 7, 12, 8, 9, 11, 7, 7, 12, 7, 6, 15, 13, 11, 9, 7, 15, 11, 8, 6, 6, 14, 12, 13, 5, 14, 13, 13, 7, 5, 15, 5, 8, 11, 14, 14, 6, 14, 6, 9, 12, 9, 12, 5, 15, 8, 8, 5, 12, 9, 12, 5, 14, 6, 8, 13, 6, 5, 15, 13, 11, 11];
const KL = [0x00000000, 0x5a827999, 0x6ed9eba1, 0x8f1bbcdc, 0xa953fd4e];
const KR = [0x50a28be6, 0x5c4dd124, 0x6d703ef3, 0x7a6d76e9, 0x00000000];

function ripemd160(bytes) {
  const m = pad(bytes, false);
  const h = Uint32Array.from([0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0]);
  const rol = (x, n) => (x << n) | (x >>> (32 - n));
  const f = (j, x, y, z) => (j < 16 ? x ^ y ^ z : j < 32 ? (x & y) | (~x & z) : j < 48 ? (x | ~y) ^ z : j < 64 ? (x & z) | (y & ~z) : x ^ (y | ~z));
  const x = new Uint32Array(16);
  for (let o = 0; o < m.length; o += 64) {
    for (let i = 0; i < 16; i++) x[i] = m[o + 4 * i] | (m[o + 4 * i + 1] << 8) | (m[o + 4 * i + 2] << 16) | (m[o + 4 * i + 3] << 24);
    let [al, bl, cl, dl, el] = h;
    let [ar, br, cr, dr, er] = h;
    for (let j = 0; j < 80; j++) {
      let t = (rol((al + f(j, bl, cl, dl) + x[RL[j]] + KL[j >> 4]) | 0, SL[j]) + el) | 0;
      al = el; el = dl; dl = rol(cl, 10); cl = bl; bl = t;
      t = (rol((ar + f(79 - j, br, cr, dr) + x[RR[j]] + KR[j >> 4]) | 0, SR[j]) + er) | 0;
      ar = er; er = dr; dr = rol(cr, 10); cr = br; br = t;
    }
    const t = (h[1] + cl + dr) | 0;
    h[1] = (h[2] + dl + er) | 0;
    h[2] = (h[3] + el + ar) | 0;
    h[3] = (h[4] + al + br) | 0;
    h[4] = (h[0] + bl + cr) | 0;
    h[0] = t;
  }
  const out = new Uint8Array(20);
  h.forEach((v, i) => { out[4 * i] = v; out[4 * i + 1] = v >>> 8; out[4 * i + 2] = v >>> 16; out[4 * i + 3] = v >>> 24; });
  return out;
}

// master xpub -> its fingerprint as 8 hex digits, the way an origin writes it
function fingerprint(xpub) {
  const raw = base58(xpub);
  if (!raw || raw.length !== 82) return null;
  const pub = raw.subarray(45, 78);
  return [...ripemd160(sha256(pub)).subarray(0, 4)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// --- Reading the wallet's labels ---

// "wpkh([e1dd6a03]/84'/1'/0'/0/3)" -> { type, fp, path: ["84'", …] }
function parseOrigin(s) {
  const m = /^(\w+)\(\[([0-9a-fA-F]+)\]((?:\/[0-9]+'?)*)\)$/.exec(s || '');
  if (!m) return null;
  return { type: m[1], fp: m[2].toLowerCase(), path: m[3].split('/').filter(Boolean) };
}

// labels JSON (one entry per label) -> accounts, their addresses and coins
function readLabels(entries) {
  const byRef = { xpub: new Map(), addr: new Map(), output: new Map(), input: new Map(), tx: new Map() };
  for (const e of Array.isArray(entries) ? entries : []) {
    const map = byRef[e?.type];
    if (!map || typeof e.ref !== 'string') continue;
    if (!map.has(e.ref)) map.set(e.ref, []);
    map.get(e.ref).push(e);
  }
  // 'gwbtc:value:' -> the rest of the first label with that prefix
  const kv = (list, prefix) => {
    const hit = (list || []).find((e) => typeof e.label === 'string' && e.label.startsWith(prefix));
    return hit ? hit.label.slice(prefix.length) : null;
  };
  // the user's own words: a label that is not one of the wallet's own keys
  const userLabel = (list) => (list || []).map((e) => e.label).find((l) => typeof l === 'string' && l && !/^(gwbtc|simple):/.test(l)) || '';

  const accounts = [];
  for (const [ref, list] of byRef.xpub) {
    const name = kv(list, 'gwbtc:account:');
    if (name === null) continue; // a wallet's master key, not an account
    const origin = parseOrigin(list.find((e) => e.origin)?.origin);
    const spend = origin ? FROM_DESCRIPTOR[origin.type] || 'p2wpkh' : kv(list, 'gwbtc:script-type:') || 'p2wpkh';
    accounts.push({
      ref,
      name: name || 'Account',
      network: kv(list, 'gwbtc:network:') || 'main',
      spend,
      origin,
      // made from a seed the wallet holds; an imported key may be watch-only,
      // which this page cannot see (that is in the wallet's secrets)
      fromSeed: !!origin,
      addrs: new Map() // address -> { chain: 'recv'|'chng', idx, txCount, label }
    });
  }

  // each address to its account: by origin path, or by gwbtc:derived-from:
  for (const [address, list] of byRef.addr) {
    const info = { txCount: Number(kv(list, 'gwbtc:tx-count:') ?? 0), label: userLabel(list) };
    const og = parseOrigin(list.find((e) => e.origin)?.origin);
    let owner = null;
    if (og) {
      owner = accounts.find((a) => a.origin && a.origin.type === og.type && a.origin.fp === og.fp
        && og.path.length === a.origin.path.length + 2
        && a.origin.path.every((seg, i) => seg === og.path[i]));
      if (owner) Object.assign(info, { chain: og.path.at(-2) === '1' ? 'chng' : 'recv', idx: Number(og.path.at(-1)) });
    } else {
      for (const e of list) {
        const m = /^gwbtc:derived-from:(.+):([^:]+):(\d+)$/.exec(e.label || '');
        if (!m) continue;
        owner = accounts.find((a) => a.ref === m[1]);
        if (owner) Object.assign(info, { chain: ['1', 'chng', 'change'].includes(m[2]) ? 'chng' : 'recv', idx: Number(m[3]) });
        break;
      }
    }
    if (owner) owner.addrs.set(address, info);
  }

  // coins: outputs to one of our addresses, not spent (+read-utxos)
  const coins = [];
  for (const [ref, list] of byRef.output) {
    const address = kv(list, 'gwbtc:addr:');
    const account = address && accounts.find((a) => a.addrs.has(address));
    if (!account) continue;
    if (byRef.input.has(ref) || kv(list, 'gwbtc:spent:') !== null) continue;
    const m = /^([0-9a-fA-F]{64}):(\d+)$/.exec(ref);
    const value = Number(kv(list, 'gwbtc:value:'));
    if (!m || !Number.isSafeInteger(value)) continue;
    const confirmed = kv(list, 'gwbtc:confirmed:');
    coins.push({
      txid: m[1],
      vout: Number(m[2]),
      value,
      address,
      account: account.ref,
      spend: account.spend,
      height: confirmed && confirmed !== '~' ? Number(confirmed) : null,
      label: userLabel(list) || account.addrs.get(address).label
    });
  }
  coins.sort((a, b) => (a.height ?? Infinity) - (b.height ?? Infinity) || b.value - a.value);

  // addresses with something not settled yet, picked as the wallet's own
  // refresh-wallet picks them: paid to or spent from in a transaction not
  // yet in a block, a coin not yet in a block, or mempool activity.
  // account ref -> [{ address, chain, idx }]
  const unconfirmed = new Set();
  for (const [txid, list] of byRef.tx) if (kv(list, 'gwbtc:confirmed:') === '~') unconfirmed.add(txid);
  const unsettled = new Set(coins.filter((c) => c.height === null).map((c) => c.address));
  for (const [ref, list] of byRef.output) {
    const address = kv(list, 'gwbtc:addr:');
    if (address && unconfirmed.has(ref.split(':')[0])) unsettled.add(address);
  }
  for (const list of byRef.input.values()) {
    const tx = kv(list, 'gwbtc:tx:');
    const address = kv(list, 'gwbtc:addr:');
    if (tx && address && unconfirmed.has(tx)) unsettled.add(address);
  }
  for (const [address, list] of byRef.addr) {
    if (['gwbtc:mempool:funded:', 'gwbtc:mempool:spent:', 'gwbtc:mempool:tx-count:'].some((k) => Number(kv(list, k)) > 0)) unsettled.add(address);
  }
  const pending = {};
  for (const a of accounts) {
    pending[a.ref] = [...a.addrs]
      .filter(([address, info]) => unsettled.has(address) && info.chain)
      .map(([address, info]) => ({ address, chain: info.chain, idx: info.idx }));
  }

  // wallets: a master xpub labelled gwbtc:wallet:<name>, keyed by its
  // fingerprint; the one gwbtc:simple marks is the wallet's default
  const wallets = [];
  for (const [ref, list] of byRef.xpub) {
    const name = kv(list, 'gwbtc:wallet:');
    const fp = name === null ? null : fingerprint(ref);
    if (fp && !wallets.some((w) => w.key === fp)) {
      wallets.push({ key: fp, name: name || 'Wallet', simple: list.some((e) => e.label === 'gwbtc:simple') });
    }
  }
  // an account belongs to the wallet its origin names; the rest were
  // imported from a key
  for (const a of accounts) a.wallet = wallets.some((w) => w.key === a.origin?.fp) ? a.origin.fp : IMPORTED;
  if (accounts.some((a) => a.wallet === IMPORTED)) wallets.push({ key: IMPORTED, name: 'Imported accounts', simple: false });
  return { accounts, coins, wallets, pending };
}

const IMPORTED = 'imported';

// the first change address with no transactions yet (+next-unused-change-addr)
function nextChange(account) {
  const change = [...account.addrs].filter(([, i]) => i.chain === 'chng').sort((a, b) => a[1].idx - b[1].idx);
  return change.find(([, i]) => !i.txCount)?.[0] || null;
}

// --- Panel ---

function render(root) {
  const { sections, section, update, field, run, pageStatus, mount, reload } = createPanel(root, 'wallet');

  let walletPath = null;
  let allAccounts = [];
  let allCoins = [];
  let wallets = [];   // { key: fingerprint | 'imported', name, simple }
  let accounts = [];  // picked wallet's accounts, and their coins
  let coins = [];
  let drafts = {};
  let signs = {};     // account ref -> the signed copy of its draft
  let filter = 'all'; // coins shown: 'all' or an account ref

  const ACCT_KEY = 'my-node.wallet.account';
  const readAcct = () => { try { return localStorage.getItem(ACCT_KEY); } catch { return null; } };
  const saveAcct = (ref) => { try { localStorage.setItem(ACCT_KEY, ref); } catch { /* not remembered */ } };
  let acctRef = readAcct();
  const WALLET_KEY = 'my-node.wallet.wallet';
  let walletKey = (() => { try { return localStorage.getItem(WALLET_KEY); } catch { return null; } })();

  // the cards show one wallet: the one picked, else the default
  const walletSelect = el('select', {
    id: 'mn-wal-wallet',
    onchange: () => {
      walletKey = walletSelect.value;
      try { localStorage.setItem(WALLET_KEY, walletKey); } catch { /* not remembered */ }
      applyWallet();
      showCoins(true);
      showBuilder(true);
    }
  });
  const walletBar = el('div', { className: 'mn-wal-bar' }, [
    el('label', { className: 'mn-wal-bar__label', htmlFor: walletSelect.id }, ['Wallet']),
    walletSelect
  ]);
  function applyWallet() {
    if (!wallets.some((w) => w.key === walletKey)) walletKey = (wallets.find((w) => w.simple) || wallets[0])?.key ?? null;
    accounts = allAccounts.filter((a) => a.wallet === walletKey);
    coins = allCoins.filter((c) => accounts.some((a) => a.ref === c.account));
    walletSelect.replaceChildren(...wallets.map((w) => el('option', { value: w.key, selected: w.key === walletKey }, [w.name])));
    walletBar.hidden = wallets.length < 2;
  }
  const feeRates = {};

  const account = (ref) => accounts.find((a) => a.ref === ref) || null;
  const acctName = (a) => (accounts.filter((b) => b.name === a.name).length > 1 ? `${a.name} (${NETWORKS[a.network] || a.network})` : a.name);
  const coinKey = (c) => `${c.txid}:${c.vout}`;

  // a wallet action; the wallet acts after it answers, so wait, then reload
  async function poke(body) {
    let res;
    try {
      res = await fetch(`${GRUB}/poke/${walletPath}/main.sig?blot=/json`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
    } catch {
      throw new Error('your ship did not answer');
    }
    if (res.status === 401 || res.status === 403) throw new Error('you are signed out');
    if (!res.ok) throw new Error((await res.text().catch(() => '')).slice(0, 200) || `http ${res.status}`);
    await sleep(600);
  }
  const act = (action, extra = {}) => poke({ action, account: acctRef, ...extra });

  function pickAccount(ref) {
    acctRef = ref;
    saveAcct(ref);
  }

  // --- Coins ---

  const filterSelect = el('select', {
    'aria-label': 'Show coins of',
    onchange: () => { filter = filterSelect.value; showCoins(true); }
  });
  const confirmedCell = (c) =>
    (c.height === null ? el('span', { className: 'mn-error' }, ['unconfirmed']) : `block ${c.height.toLocaleString('en-US')}`);
  const coinCell = (c) =>
    el('td', { className: 'mn-truncate', title: coinKey(c) }, [el('span', { className: 'mn-value' }, [`${short(c.txid)}:${c.vout}`])]);
  const addressCell = (c) =>
    el('td', { className: 'mn-truncate', title: c.address }, [el('span', { className: 'mn-value' }, [short(c.address, 10, 6)])]);
  const labelCell = (c) =>
    el('td', { className: 'mn-truncate', title: c.label }, [c.label || '']);
  const amountCell = (c) =>
    el('td', { className: 'mn-num', title: sats(c.value) }, [btc(c.value)]);
  const coinHead = (cols) =>
    el('thead', {}, [el('tr', {}, cols.map((h, i) => el('th', i === cols.length - 1 ? { className: 'mn-num' } : {}, [h])))]);

  function buildCoins() {
    if (!accounts.length) {
      return [el('p', { className: 'mn-empty' }, ['The wallet has no accounts yet. Make a wallet or import an account on the wallet’s page.'])];
    }
    const shown = coins.filter((c) => filter === 'all' || c.account === filter);
    const total = shown.reduce((s, c) => s + c.value, 0);
    const out = [
      el('p', { className: 'mn-hint mn-list-count' }, [
        `${shown.length} coin${shown.length === 1 ? '' : 's'} ${btc(total)}`
      ])
    ];
    if (shown.length) {
      const table = el('table', { className: 'mn-table mn-coins mn-coins--view' }, [
        coinHead(['Coin', 'Account', 'Address', 'Label', 'Confirmed', 'Amount']),
        el('tbody', {}, shown.map((c) => el('tr', {}, [
          coinCell(c),
          el('td', {}, [acctName(account(c.account))]),
          addressCell(c),
          labelCell(c),
          el('td', {}, [confirmedCell(c)]),
          amountCell(c)
        ])))
      ]);
      out.push(shown.length > 10 ? el('div', { className: 'mn-scroll' }, [table]) : table);
    } else {
      out.push(el('p', { className: 'mn-empty' }, [
        'No coins yet. Receive bitcoin to an address on the ',
        el('a', { href: WALLET_PAGE, target: '_blank', rel: 'noopener' }, ['wallet’s page']),
        '.'
      ]));
    }
    return out;
  }

  function showCoins(force) {
    const options = [['all', 'All accounts'], ...accounts.map((a) => [a.ref, acctName(a)])];
    if (!options.some(([v]) => v === filter)) filter = 'all';
    filterSelect.replaceChildren(...options.map(([v, label]) => el('option', { value: v, selected: v === filter }, [label])));
    filterSelect.hidden = accounts.length < 2;
    update('coins', [accounts.map((a) => [a.ref, a.name]), coins, filter], buildCoins, force);
  }

  // --- Builder ---
  //
  // Three steps per account:
  //   edit    recipients go into the wallet's draft as they are added or
  //           removed; coins, fee and signing options stay in this page
  //   review  Review sets the draft's change and coins from the form and
  //           opens a pop-up over the form: the draft as the wallet has
  //           it, with Back (closes it) and Sign
  //   signed  Sign closes the pop-up and scrolls to the Signed
  //           transaction card (recipients, fee, Copy hex, Open). Open
  //           brings the pop-up back with Broadcast; a draft change drops
  //           the signed copy.
  // The pop-up is open while reviewing[ref]; that lives only in this page.

  const forms = {}; // account ref -> the form
  // the account's signed copy; shown only while its draft is there too,
  // as the wallet drops both on a broadcast
  const signOf = (ref) => (drafts[ref] && signs[ref]) || null;
  const reviewing = {}; // account ref -> true after Review
  let rev = 0; // bumped when the form changes shape, so the card redraws

  // a form filled from the account's draft, or an empty one
  function formFrom(a, draft) {
    const change = draft?.change || null;
    const own = new Set(coins.filter((c) => c.account === a.ref).map(coinKey));
    return {
      // the recipient typed but not added yet
      newAddress: '',
      newAmount: '',
      picked: new Set((draft?.inputs || []).map((i) => `${i.txid}:${i.vout}`).filter((k) => own.has(k))),
      mode: 'manual',
      rate: String(change?.['fee-rate'] ?? feeRates[a.ref] ?? DEFAULT_RATE),
      keep: !!change || !draft?.outputs?.length,
      version: '',
      locktime: '',
      rbf: false
    };
  }
  const formOf = (a) => (forms[a.ref] ||= formFrom(a, drafts[a.ref] || null));
  function resetForm(ref) {
    delete forms[ref];
    reviewing[ref] = false;
    rev++;
  }

  const lockText = (n) => (!n ? 'none' : n < 500000000 ? `until block ${n.toLocaleString('en-US')}` : `until ${new Date(n * 1000).toLocaleString()}`);
  const dl = (rows) => el('dl', { className: 'mn-facts' }, rows.flatMap(([key, v]) => [el('dt', {}, [key]), el('dd', {}, [v])]));
  // the recipient typed into the form: null when both fields are empty,
  // else { address, amount } or { error, field } ('address' | 'amount')
  // the input an error is about: red and focused until it is typed in
  function markBad(id) {
    const input = sections.build.card.querySelector(`#${id}`);
    if (!input) return;
    input.closest('details')?.setAttribute('open', '');
    input.setAttribute('aria-invalid', 'true');
    input.addEventListener('input', () => input.removeAttribute('aria-invalid'), { once: true });
    input.focus();
  }

  function typedRecipient(f, network) {
    if (!f.newAddress && !f.newAmount) return null;
    const bad = checkAddress(f.newAddress, network);
    if (bad) return { error: bad, field: 'address' };
    const amount = Number(f.newAmount);
    if (!f.newAmount || !Number.isSafeInteger(amount) || amount < 1) return { error: 'Enter the amount in whole sats, such as 25000.', field: 'amount' };
    if (amount < 546) return { error: 'Under 546 sats is dust: most nodes will not relay a transaction that pays it.', field: 'amount' };
    return { address: f.newAddress, amount };
  }

  // one input or output in its own box: name and amount, then the address
  const ioBox = (name, amount, address, note) => el('div', { className: 'mn-io' }, [
    el('div', { className: 'mn-io__head' }, [
      el('span', { className: 'mn-io__name' }, [name]),
      el('span', { className: 'mn-io__amount' }, [amount])
    ]),
    address ? el('div', { className: 'mn-io__address' }, [address]) : null,
    note ? el('div', { className: 'mn-io__note mn-error' }, [note]) : null
  ]);
  const ioList = (boxes) => el('div', { className: 'mn-io-list' }, boxes);
  // the account: its name, then its xpub shortened
  const acctLabel = (a) => el('span', {}, [acctName(a), el('br'), short(a.ref, 10, 8)]);

  function buildBuilder() {
    if (!accounts.length) return [el('p', { className: 'mn-empty' }, ['No accounts to spend from.'])];
    const a = account(acctRef);
    const draft = drafts[a.ref] || null;
    const from = el('select', {
      id: 'mn-wal-from',
      onchange: () => { pickAccount(from.value); showBuilder(true); }
    }, accounts.map((b) => el('option', { value: b.ref, selected: b.ref === a.ref }, [
      `${acctName(b)} ${btc(coins.filter((c) => c.account === b.ref).reduce((s, c) => s + c.value, 0))}`
    ])));
    const out = [field('Account', `${NETWORKS[a.network] || a.network}, ${SPEND_NAMES[a.spend] || a.spend}${a.fromSeed ? '' : '. Imported key: if it is watch-only, it cannot sign'}`, [from], from.id)];
    out.push(...buildEdit(a, draft));
    return out;
  }

  // --- Step 1: edit ---

  function buildEdit(a, draft) {
    const f = formOf(a);
    const acctCoins = coins.filter((c) => c.account === a.ref);
    const out = [];

    // Recipients: each one in the draft with ×, then the form to add one
    out.push(el('h4', { className: 'mn-subhead' }, ['Recipients']));
    (draft?.outputs || []).forEach((o, index) => {
      out.push(el('div', { className: 'mn-field' }, [
        el('div', { className: 'mn-field__label' }, [
          el('span', { className: 'mn-value', title: o.address }, [o.address]),
          el('span', { className: 'mn-field__hint' }, [`${sats(o.amount)} (${btc(o.amount)})`])
        ]),
        el('div', { className: 'mn-field__control' }, [
          el('button', {
            type: 'button',
            className: 'mn-button--danger',
            title: 'Remove this recipient',
            'aria-label': `Remove ${o.address}`,
            onclick: () => run('build', 'Remove the recipient', async () => {
              await act('delete-output', { index });
              return `Removed ${short(o.address, 10, 6)}.`;
            })
          }, ['×'])
        ])
      ]));
    });
    const toAddr = el('input', {
      type: 'text', id: 'mn-wal-to', className: 'mn-wal-address', value: f.newAddress, placeholder: a.network === 'main' ? 'bc1…' : 'tb1…',
      autocomplete: 'off', spellcheck: false, 'aria-label': 'Recipient address',
      oninput: () => { f.newAddress = toAddr.value.trim(); }
    });
    const toAmt = el('input', {
      type: 'number', id: 'mn-wal-amount', value: f.newAmount, min: '546', step: '1', inputMode: 'numeric', placeholder: 'sats',
      'aria-label': 'Amount in sats',
      oninput: () => { f.newAmount = toAmt.value.trim(); }
    });
    out.push(el('form', {
      className: 'mn-field',
      onsubmit: (e) => {
        e.preventDefault();
        const fail = (msg, input) => { markBad(input.id); sections.build.status.set(msg, { error: true }); };
        // Add with both fields empty: ask for the address first
        const typed = typedRecipient(f, a.network) || { error: 'Enter the recipient’s address and an amount in sats.', field: 'address' };
        if (typed.error) return fail(typed.error, typed.field === 'address' ? toAddr : toAmt);
        const { address, amount } = typed;
        run('build', 'Add the recipient', async () => {
          await act('add-output', { address, amount });
          f.newAddress = '';
          f.newAmount = '';
          return `Added ${sats(amount)} to ${short(address, 10, 6)}.`;
        });
      }
    }, [
      el('label', { className: 'mn-field__label', htmlFor: toAddr.id }, ['Recipient', el('span', { className: 'mn-field__hint' }, ['Address and amount in sats'])]),
      el('div', { className: 'mn-field__control' }, [toAddr, toAmt, el('button', { type: 'submit' }, ['Add'])])
    ]));

    // Coins to spend: every coin of the account, picked to spend
    out.push(el('h4', { className: 'mn-subhead' }, ['Coins']));
    const manual = f.mode === 'manual';
    const mode = el('select', {
      'aria-label': 'How coins are picked',
      onchange: () => { f.mode = mode.value; rev++; showBuilder(true); }
    }, [['manual', 'Select coins'], ['largest-first', 'Largest first'], ['random', 'Random']]
      .map(([v, label]) => el('option', { value: v, selected: f.mode === v }, [label])));
    const count = el('span', { className: 'mn-hint' });
    const recount = () => {
      if (!manual) { count.textContent = 'The wallet picks enough coins on Review.'; return; }
      const chosen = acctCoins.filter((c) => f.picked.has(coinKey(c)));
      count.textContent = `${chosen.length} of ${acctCoins.length} coins ${sats(chosen.reduce((s, c) => s + c.value, 0))}`;
    };
    recount();
    out.push(el('div', { className: 'mn-field' }, [
      el('div', { className: 'mn-field__label' }, [count]),
      el('div', { className: 'mn-field__control' }, [mode])
    ]));
    if (acctCoins.length) {
      const table = el('table', { className: 'mn-table mn-coins mn-coins--pick' }, [
        coinHead(['', 'Coin', 'Address', 'Label', 'Confirmed', 'Amount']),
        el('tbody', {}, acctCoins.map((c) => {
          const box = el('input', {
            type: 'checkbox',
            checked: manual && f.picked.has(coinKey(c)),
            disabled: !manual,
            'aria-label': `Spend ${short(c.txid)}:${c.vout}, ${sats(c.value)}`,
            onchange: () => {
              if (box.checked) f.picked.add(coinKey(c));
              else f.picked.delete(coinKey(c));
              recount();
            }
          });
          return el('tr', {}, [el('td', {}, [box]), coinCell(c), addressCell(c), labelCell(c), el('td', {}, [confirmedCell(c)]), amountCell(c)]);
        }))
      ]);
      out.push(acctCoins.length > 10 ? el('div', { className: 'mn-scroll' }, [table]) : table);
    } else {
      out.push(el('p', { className: 'mn-empty' }, ['This account has no coins.']));
    }
    const gone = (draft?.inputs || []).filter((i) => !acctCoins.some((c) => c.txid === i.txid && c.vout === i.vout));
    if (gone.length) {
      out.push(el('p', { className: 'mn-hint mn-error' }, [
        `${gone.length === 1 ? 'A coin' : `${gone.length} coins`} in the saved draft ${gone.length === 1 ? 'is' : 'are'} no longer unspent. Review leaves ${gone.length === 1 ? 'it' : 'them'} out.`
      ]));
    }

    // Fee and change
    out.push(el('h4', { className: 'mn-subhead' }, ['Fee and change']));
    const rate = el('input', {
      type: 'number', id: 'mn-wal-rate', min: '1', step: '1', inputMode: 'numeric', placeholder: 'sat/vB', value: f.rate,
      'aria-label': 'Fee rate in sats per vbyte',
      oninput: () => { f.rate = rate.value.trim(); }
    });
    out.push(field('Fee rate', null, [rate], rate.id));
    const changeAddr = draft?.change?.address || nextChange(a);
    const keep = el('input', {
      type: 'checkbox', id: 'mn-wal-keep', checked: f.keep,
      onchange: () => { f.keep = keep.checked; }
    });
    out.push(field('Send change back', changeAddr ? `To ${changeAddr}` : 'To a new change address, made on Review.', [keep], keep.id));

    // Signing options
    const version = el('select', {
      id: 'mn-wal-version',
      onchange: () => { f.version = version.value; }
    }, [['', '2 (default)'], ['1', '1']].map(([v, label]) => el('option', { value: v, selected: f.version === v }, [label])));
    const locktime = el('input', {
      type: 'number', id: 'mn-wal-locktime', min: '0', step: '1', inputMode: 'numeric', placeholder: 'none', value: f.locktime,
      oninput: () => { f.locktime = locktime.value.trim(); }
    });
    const rbf = el('input', { type: 'checkbox', id: 'mn-wal-rbf', checked: f.rbf, onchange: () => { f.rbf = rbf.checked; } });
    out.push(el('details', { className: 'mn-disclosure', open: !!(f.version || f.locktime || f.rbf) }, [
      el('summary', { className: 'mn-subhead' }, ['Signing options']),
      field('Version', null, [version], version.id),
      field('Locktime', null, [locktime], locktime.id),
      field('Replace-by-fee', null, [rbf], rbf.id)
    ]));

    out.push(el('div', { className: 'mn-card__body mn-row mn-row--end' }, [
      el('button', {
        type: 'button',
        className: 'mn-button--danger',
        onclick: async () => {
          if (!await confirmDialog('Clear this transaction?', 'Its recipients, coins and fee are dropped, here and in the wallet’s draft. Nothing is sent.', 'Clear')) return;
          if (!draft) { resetForm(a.ref); return showBuilder(true); }
          run('build', 'Clear', async () => {
            await act('clear-draft');
            resetForm(a.ref);
            return 'Cleared.';
          });
        }
      }, ['Clear']),
      el('button', { type: 'button', onclick: () => review(a) }, ['Review'])
    ]));
    return out;
  }

  // a change address with no transactions, asking the wallet for one if
  // there is none; the wallet adds it to its labels as it makes it
  async function changeAddress(a) {
    const have = drafts[a.ref]?.change?.address || nextChange(a);
    if (have) return have;
    await act('derive-next', { chain: 'change' });
    for (let i = 0; i < 8; i++) {
      await sleep(1000);
      const labels = await getJSON(`${walletPath}/labels.wallet_labels?blot=/json`).catch(() => null);
      const fresh = labels && readLabels(labels).accounts.find((b) => b.ref === a.ref);
      const next = fresh && nextChange(fresh);
      if (next) return next;
    }
    throw new Error('the wallet has not made a change address yet. Try Review again in a moment');
  }

  // Review: check the form, then rebuild the wallet's draft from it
  function review(a) {
    const f = formOf(a);
    const fail = (msg, id) => {
      if (id) markBad(id);
      sections.build.status.set(msg, { error: true });
    };
    const draft = drafts[a.ref] || null;
    // a recipient typed but not added goes into the draft with Review
    const typed = typedRecipient(f, a.network);
    if (typed?.error) return fail(typed.error, typed.field === 'address' ? 'mn-wal-to' : 'mn-wal-amount');
    if (!draft?.outputs?.length && !typed) return fail('Add a recipient and amount of sats');
    const rate = Number(f.rate);
    if (!f.rate || !Number.isSafeInteger(rate) || rate < 1) return fail('Enter a fee rate in whole sats per vbyte, such as 5.', 'mn-wal-rate');
    if (rate > 1000) return fail('Over 1,000 sat/vB is almost certainly a mistake.', 'mn-wal-rate');
    if (f.mode !== 'manual' && !f.keep) return fail('The wallet picks coins only when change goes back. Turn on Send change back, or pick the coins yourself.');
    const picked = coins.filter((c) => c.account === a.ref && f.picked.has(coinKey(c)));
    if (f.mode === 'manual' && !picked.length) return fail('Pick the coins to spend, or let the wallet pick.');
    if (f.locktime) {
      const n = Number(f.locktime);
      if (!Number.isSafeInteger(n) || n < 0 || n >= 2 ** 32) return fail('Locktime is a whole number under 4,294,967,296, or empty.', 'mn-wal-locktime');
    }
    feeRates[a.ref] = rate;
    run('build', 'Review', async () => {
      if (typed) {
        await act('add-output', { address: typed.address, amount: typed.amount });
        f.newAddress = '';
        f.newAmount = '';
      }
      // recipients are in the draft already: set change and fee (the
      // wallet keeps a fee rate only with a change address), then
      // replace the coins
      if (f.keep) await act('set-change-config', { 'fee-rate': rate, 'change-address': await changeAddress(a) });
      else if (draft?.change) await act('clear-change-config');
      for (const i of draft?.inputs || []) await act('remove-input', { 'utxo-txid': i.txid, 'utxo-vout': i.vout });
      if (f.mode === 'manual') {
        // the wallet's own record of each coin, never anything typed
        for (const c of picked) await act('add-input', { 'utxo-txid': c.txid, 'utxo-vout': c.vout, 'utxo-value': c.value, 'utxo-spend': c.spend });
      } else {
        await act('set-auto-select-mode', { mode: f.mode });
        await act('run-auto-select');
      }
      reviewing[a.ref] = true;
      rev++;
      return '';
    });
  }

  // --- Step 2: review ---

  function buildReview(a, draft) {
    const f = formOf(a);
    const acctCoins = coins.filter((c) => c.account === a.ref);
    const fi = feeInfo(draft, a, feeRates[a.ref]);
    const coinAddr = (i) => acctCoins.find((c) => c.txid === i.txid && c.vout === i.vout)?.address;
    const inputs = (draft.inputs || []).map((i) => {
      const addr = coinAddr(i);
      return ioBox(`${short(i.txid)}:${i.vout}`, sats(i.amount), addr, addr ? null : 'No longer an unspent coin');
    });
    const outputs = (draft.outputs || []).map((o) => ioBox('Recipient', sats(o.amount), o.address));
    if (fi.state === 'ok') outputs.push(ioBox('Change', sats(fi.change), draft.change.address));
    const facts = [];
    const warn = []; // notes: Sign still works
    const block = []; // why Sign is off
    if (fi.state === 'no-rate') {
      facts.push(['Fee', 'no fee rate']);
      block.push('No fee rate');
    }
    else if (fi.state === 'empty') facts.push(['Fee', `${fi.rate} sat/vB, once there are recipients and coins`]);
    else if (fi.state === 'short') {
      facts.push(['Fee', `${sats(fi.fee)} at ${fi.rate} sat/vB`]);
      block.push(`Short by ${sats(fi.short)}`);
    } else {
      facts.push(['Fee', `${sats(fi.fee)}${fi.state === 'ok' || fi.state === 'dust' ? ` at ${fi.rate} sat/vB` : ''}`]);
      facts.push(['Spending amount', `${sats(fi.totalOut + fi.fee)} (amount + fee)`]);
      if (fi.state === 'dust') warn.push(`The ${sats(fi.dust)} left over is too small to send back, so it goes to the fee.`);
      if (fi.state === 'no-change') warn.push(`No change: everything the recipients do not take, ${sats(fi.fee)}, is the fee (about ${sats(fi.wanted)} at ${fi.rate} sat/vB).`);
      if (fi.state === 'under') warn.push(`No change, and the ${sats(fi.fee)} left for the fee is under ${fi.rate} sat/vB (about ${sats(fi.wanted)}): it may confirm slowly. Pay a recipient less.`);
      if (fi.state === 'overpay') warn.push(`No change address is provided, fee is ${sats(fi.fee)}: much more than the ${sats(fi.wanted)} ${fi.rate} sat/vB needs. Send change back, or pay more to a recipient.`);
    }
    facts.push(['Size', `about ${fi.vbytes} vB`]);
    facts.push(['Version', f.version || '2']);
    facts.push(['Locktime', lockText(Number(f.locktime) || 0)]);
    facts.push(['Replace-by-fee', f.rbf ? 'yes' : 'no']);
    if (!draft.inputs?.length) block.push(f.mode === 'manual' ? 'Insufficient amount of sats' : 'No coins cover this amount');
    const stale = (draft.inputs || []).some((i) => !coinAddr(i));
    if (stale) block.push('A coin is already spent');
    const ready = !['short', 'no-rate', 'empty'].includes(fi.state) && !stale && draft.inputs?.length && draft.outputs?.length;
    // the status line before the buttons: why Sign is off, then the
    // notes; empty when there is neither
    const said = [...block, ...warn];
    pop.status.set(said.join(' '), { error: said.length > 0 });
    return [
      el('h4', { className: 'mn-subhead' }, ['Summary']),
      el('div', { className: 'mn-card__body' }, [
        dl([['Account', acctLabel(a)]]),
        el('p', { className: 'mn-hint' }, ['Inputs']),
        ioList(inputs),
        el('p', { className: 'mn-hint' }, ['Outputs']),
        ioList(outputs),
        dl(facts)
      ]),
      el('div', { className: 'mn-card__body mn-row mn-row--end' }, [
        el('button', { type: 'button', onclick: closePopup }, ['Back']),
        el('button', {
          type: 'button',
          disabled: !ready,
          title: ready ? 'The wallet signs it and keeps it. Nothing is sent.' : 'Fix what the message says first',
          onclick: () => {
            const extra = {};
            if (f.version) extra.version = Number(f.version);
            if (f.locktime) extra.locktime = Number(f.locktime);
            if (f.rbf) extra.sequence = 0xfffffffd;
            sign(a, extra);
          }
        }, ['Sign'])
      ])
    ];
  }

  // --- Step 3: signed ---

  // the draft and the copy the wallet signed from it, with Back and
  // Broadcast. A change to the draft drops the signed copy, so the draft is
  // what was signed; the change is what the fee leaves over.
  function buildSigned(a, draft) {
    const k = signOf(a.ref);
    const acctCoins = coins.filter((c) => c.account === a.ref);
    const fi = feeInfo(draft, a, feeRates[a.ref]);
    const totalIn = (draft.inputs || []).reduce((s, i) => s + i.amount, 0);
    const paying = (draft.outputs || []).reduce((s, o) => s + o.amount, 0);
    const change = totalIn - paying - k.fee;
    const coinAddr = (i) => acctCoins.find((c) => c.txid === i.txid && c.vout === i.vout)?.address;
    const inputs = (draft.inputs || []).map((i) => ioBox(`${short(i.txid)}:${i.vout}`, sats(i.amount), coinAddr(i)));
    const outputs = (draft.outputs || []).map((o) => ioBox('Recipient', sats(o.amount), o.address));
    if (change > 0 && draft.change) outputs.push(ioBox('Change', sats(change), draft.change.address));
    const facts = [
      ['Fee', `${sats(k.fee)} (about ${(k.fee / fi.vbytes).toFixed(1)} sat/vB)`],
      ['Spending amount', `${sats(paying + k.fee)} (amount + fee)`],
      ['Version', String(k.version)],
      ['Locktime', lockText(k.locktime)],
      ['Replace-by-fee', k.sequence < 0xfffffffe ? 'yes' : 'no']
    ];
    // the whole hex, wrapped: no scrolling to read it
    const raw = el('div', { className: 'mn-hex', 'aria-label': 'Signed transaction in hex' }, [k.hex || '']);
    return [
      el('h4', { className: 'mn-subhead' }, ['Signed, not sent']),
      el('div', { className: 'mn-card__body' }, [
        dl([['Account', acctLabel(a)]]),
        el('p', { className: 'mn-hint' }, ['Inputs']),
        ioList(inputs),
        el('p', { className: 'mn-hint' }, ['Outputs']),
        ioList(outputs),
        dl(facts),
        el('details', { className: 'mn-disclosure' }, [el('summary', { className: 'mn-hint' }, ['Raw transaction']), raw])
      ]),
      el('div', { className: 'mn-card__body mn-row mn-row--end' }, [
        el('button', {
          type: 'button',
          onclick: () => popRun('Copy', async () => {
            if (!await copyText(k.hex || '')) throw new Error('the browser would not copy it: select the raw transaction and copy it by hand');
            return 'Copied the raw transaction.';
          })
        }, ['Copy hex']),
        el('button', { type: 'button', onclick: closePopup }, ['Back']),
        el('button', {
          type: 'button',
          disabled: !!broadcasting[a.ref],
          title: broadcasting[a.ref] ? 'The wallet has not reported the last broadcast yet' : undefined,
          onclick: () => broadcast(a, draft)
        }, ['Broadcast'])
      ])
    ];
  }

  // the wallet answers a poke before acting, then writes the outcome to
  // results.wallet_results; wait for this action's new entry
  async function waitResult(ref, action, before, ms) {
    const deadline = Date.now() + ms;
    while (Date.now() < deadline) {
      await sleep(1500);
      const r = await lastResult(ref);
      if (r && r.action === action && r.at !== before?.at) {
        if (r.error) throw new Error(r.error);
        return r;
      }
    }
    return null;
  }

  // signed: close the pop-up and bring the Signed transaction card into view
  async function sign(a, extra) {
    let signed = false;
    await popRun('Sign', async () => {
      const before = await lastResult(a.ref);
      await act('sign-transaction', extra);
      const r = await waitResult(a.ref, 'sign-transaction', before, 30000);
      if (!r) throw new Error('the wallet has not signed it yet. Reload in a moment');
      signed = true;
    });
    if (!signed) return;
    reviewing[a.ref] = false;
    closePopup();
    const s = sections.signed;
    s.fold.set(false);
    s.status.set('Signed');
    s.card.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // --- Signed transaction card ---

  // the picked account's signed copy: recipients, fee, Copy hex and Open
  // (the pop-up, with Broadcast). Hidden while nothing is signed.
  function showSigned(force) {
    const a = account(acctRef);
    const k = a && signOf(a.ref);
    sections.signed.card.hidden = !k;
    if (!k) {
      sections.signed.status.set('');
      return;
    }
    update('signed', [a.ref, drafts[a.ref], k], () => buildSignedCard(a, drafts[a.ref], k), force);
  }

  function buildSignedCard(a, draft, k) {
    const outputs = (draft.outputs || []).map((o) => ioBox('Recipient', sats(o.amount), o.address));
    return [
      el('div', { className: 'mn-card__body' }, [
        dl([['Account', acctLabel(a)]]),
        ioList(outputs),
        dl([['Fee', sats(k.fee)]])
      ]),
      el('div', { className: 'mn-card__body mn-row mn-row--end' }, [
        el('button', {
          type: 'button',
          onclick: () => runWithStatus(sections.signed.status, 'Copy', async () => {
            if (!await copyText(k.hex || '')) throw new Error('the browser would not copy it: open it and copy the raw transaction by hand');
            return 'Copied the raw transaction.';
          })
        }, ['Copy hex']),
        el('button', { type: 'button', onclick: () => { reviewing[a.ref] = true; showBuilder(true); } }, ['Open'])
      ])
    ];
  }

  async function broadcast(a, draft) {
    if (broadcasting[a.ref]) return;
    const k = signOf(a.ref);
    const pay = draft.outputs || [];
    const total = pay.reduce((s, o) => s + o.amount, 0);
    const ok = await confirmDialog(
      `Broadcast ${sats(total)} now?`,
      `${pay.map((o) => `${sats(o.amount)} to ${o.address}`).join('; ')}. Fee ${sats(k.fee)}. ` +
      `It goes out through the wallet's chain provider (@esplora) on ${NETWORKS[a.network] || a.network}, and cannot be taken back.`,
      'Broadcast'
    );
    if (!ok) return;
    let sent = '';
    let late = null; // no outcome yet: the result before ours, to wait on
    await popRun('Broadcast', async () => {
      const before = await lastResult(a.ref);
      await act('broadcast-signed');
      // @esplora gives up on the broadcast after two minutes
      const r = await waitResult(a.ref, 'broadcast-signed', before, 150000);
      if (!r) {
        late = { before };
        return '';
      }
      sent = broadcastDone(a, r);
      return sent;
    });
    // the pop-up has closed; say it on the card
    if (sent) sections.build.status.set(sent);
    if (late) {
      closePopup();
      followBroadcast(a, late.before);
    }
  }

  // a broadcast the wallet reported as sent: the draft is gone, and its
  // account is scanned next
  function broadcastDone(a, r) {
    resetForm(a.ref);
    scannedAt[a.ref] = 0;
    return `Sent${r.txid ? ` (txid ${short(r.txid, 10, 10)})` : ''}.`;
  }

  // no outcome within the wait: keep asking the wallet until it has one.
  // Broadcast stays off meanwhile, so it is not sent twice.
  async function followBroadcast(a, before) {
    broadcasting[a.ref] = true;
    const status = sections.build.status;
    status.set('Broadcast handed to the wallet. Its outcome shows here when the wallet has it.');
    showBuilder(true);
    try {
      for (;;) {
        await sleep(5000);
        const r = await lastResult(a.ref);
        if (r === undefined) return;
        if (r && r.action === 'broadcast-signed' && r.at !== before?.at) {
          if (r.error) status.set(`Broadcast failed — ${r.error}`, { error: true });
          else status.set(broadcastDone(a, r));
          return;
        }
      }
    } finally {
      broadcasting[a.ref] = false;
      await reload();
    }
  }

  // What the wallet last did for an account, from results.wallet_results:
  // {action, at, error, txid}; null if nothing yet, undefined
  // for a wallet too old to write the file.
  async function lastResult(ref) {
    try {
      const all = await getJSON(`${walletPath}/results.wallet_results?blot=/json`);
      return (all && all[ref]) || null;
    } catch (err) {
      if (err instanceof Missing) return undefined;
      return null;
    }
  }

  // --- The pop-up: review, then the signed copy ---

  const pop = { dialog: null, body: null, status: statusLine('mn-status mn-dialog__status'), ref: null, seen: null };

  function showPopup(a, draft) {
    if (!pop.dialog) {
      pop.body = el('div');
      pop.dialog = el('dialog', { className: 'mn-dialog mn-dialog--wide', 'aria-label': 'Review the transaction' }, [pop.body]);
      // backdrop click or Escape closes it, as Back does
      pop.dialog.addEventListener('click', (e) => { if (e.target === pop.dialog) pop.dialog.close(); });
      pop.dialog.addEventListener('close', () => {
        if (pop.ref) reviewing[pop.ref] = false;
        pop.ref = null;
        pop.seen = null;
        pop.status.set('');
        rev++;
        showBuilder(true);
      });
      // inside the my-node view so its styles apply
      (document.querySelector('main > [data-view="my-node"]') || document.body).append(pop.dialog);
    }
    const f = formOf(a);
    const seen = JSON.stringify([a.ref, draft, signOf(a.ref), coins.filter((c) => c.account === a.ref), feeRates[a.ref], f.version, f.locktime, f.rbf, f.mode]);
    if (seen !== pop.seen) {
      pop.seen = seen;
      pop.body.replaceChildren(...(signOf(a.ref) ? buildSigned(a, draft) : buildReview(a, draft)));
      // the status (an error, or what was done) sits left of the buttons
      pop.body.querySelector('.mn-row--end')?.prepend(pop.status.node);
    }
    pop.ref = a.ref;
    if (!pop.dialog.open) pop.dialog.showModal();
  }

  function closePopup() {
    if (pop.dialog?.open) pop.dialog.close();
  }

  // an action from the pop-up: its own status line, then reload
  async function popRun(label, fn) {
    await runWithStatus(pop.status, label, fn);
    await reload();
  }

  function showBuilder(force) {
    if (accounts.length && !account(acctRef)) {
      // the account with a draft, else with coins, else the first
      const withDraft = accounts.filter((a) => drafts[a.ref])
        .sort((x, y) => String(drafts[y.ref].modified).localeCompare(String(drafts[x.ref].modified)))[0];
      pickAccount((withDraft || accounts.find((a) => coins.some((c) => c.account === a.ref)) || accounts[0]).ref);
    }
    update('build', [acctRef, accounts.map((a) => [a.ref, [...a.addrs.keys()]]), coins.filter((c) => c.account === acctRef), drafts[acctRef] || null, signOf(acctRef), feeRates[acctRef], rev], buildBuilder, force);
    const a = account(acctRef);
    const draft = a && drafts[a.ref];
    if (draft && reviewing[a.ref]) showPopup(a, draft);
    else closePopup();
    showSigned(force);
  }

  // --- Keeping the wallet fresh ---
  //
  // Nothing about it is shown: the cards show the labels on each poll.
  // While this tab is on screen, each account gets a full scan when the
  // tab opens and every 5.5 minutes, and each unsettled address (see
  // pending in readLabels) a refresh once a minute until it settles.
  //
  // The wallet saves its labels and its job registry by load, change,
  // save, so two jobs at once can lose one's writes (seen on ~bus). This
  // page starts a job only while no job runs, whoever started it (this
  // page or the wallet's own), and at most one per poll.
  const SCAN_EVERY = 5.5 * 60 * 1000;
  const SETTLE_EVERY = 60 * 1000;
  const scannedAt = {}; // account ref -> when this page asked for its full scan
  const refreshedAt = {}; // address -> when this page asked for its refresh
  const broadcasting = {}; // account ref -> true while a broadcast's outcome is awaited
  let pending = {};
  let freshening = false;

  // Does a wallet job run? true, false, or null when the registry can't be
  // read. An entry can outlive its job, so it counts only while its
  // proc/<id>.json is there and not done.
  async function jobRunning() {
    let reg;
    try {
      reg = await getJSON(`${walletPath}/registry.wallet_registry?blot=/json`);
    } catch {
      return null;
    }
    const ids = [];
    for (const p of Object.values(reg?.accounts || {})) {
      if (p?.scan) ids.push(p.scan);
      ids.push(...Object.values(p?.refresh || {}));
    }
    for (const w of Object.values(reg?.wallets || {})) if (w?.discover) ids.push(w.discover);
    for (const id of ids) {
      try {
        const proc = await getJSON(`${walletPath}/proc/${id}.json?blot=/json`);
        if (proc?.status !== 'done') return true;
      } catch (err) {
        if (!(err instanceof Missing)) return true; // can't tell: wait
      }
    }
    return false;
  }

  async function keepFresh() {
    if (freshening || !walletPath || !isShown(root)) return;
    freshening = true;
    try {
      const running = await jobRunning();
      if (running) return;
      const now = Date.now();
      // a full scan when one is due; the wallet ignores a second scan of
      // an account, so it is safe even when the registry can't be read
      const due = allAccounts.find((a) => now - (scannedAt[a.ref] || 0) >= SCAN_EVERY);
      if (due) {
        scannedAt[due.ref] = now;
        await poke({ action: 'full-scan', account: due.ref });
        return;
      }
      if (running === null) return; // no telling what runs: no refreshes
      for (const a of allAccounts) {
        const p = (pending[a.ref] || []).find((x) => now - (refreshedAt[x.address] || 0) >= SETTLE_EVERY);
        if (!p) continue;
        refreshedAt[p.address] = now;
        await poke({ action: 'refresh', account: a.ref, chain: p.chain, index: p.idx });
        return;
      }
    } catch {
      // tried again on the next poll
    } finally {
      freshening = false;
    }
  }

  // --- Load ---

  function unavailable(message) {
    pageStatus.set(message, { error: true });
    walletBar.hidden = true;
    for (const s of Object.values(sections)) s.card.hidden = true;
  }

  async function load(force) {
    try {
      const lanes = await getJSON('sys/link/wallet/dest.lanes');
      const path = Array.isArray(lanes) && typeof lanes[0] === 'string' ? lanes[0].replace(/^\/+/, '') : '';
      if (!path) throw new Missing('no lane');
      walletPath = path;
      const [labels, d, k] = await Promise.all([
        getJSON(`${walletPath}/labels.wallet_labels?blot=/json`),
        getJSON(`${walletPath}/drafts.wallet_drafts?blot=/json`),
        // a wallet from before signs.wallet_signs has none: nothing signed
        getJSON(`${walletPath}/signs.wallet_signs?blot=/json`).catch(() => ({}))
      ]);
      if (!Array.isArray(labels) || !d || typeof d !== 'object' || Array.isArray(d)) {
        return unavailable('The wallet answered in a shape this page does not know. Is it an old version?');
      }
      ({ accounts: allAccounts, coins: allCoins, wallets, pending } = readLabels(labels));
      applyWallet();
      drafts = d;
      signs = k && typeof k === 'object' && !Array.isArray(k) ? k : {};
    } catch (err) {
      return unavailable(err instanceof Missing
        ? 'The SPV wallet is not on this ship. It comes with the Groundwire suite, which runs in grubbery.'
        : `Could not load the wallet — ${err.message}`);
    }
    pageStatus.set('');
    for (const s of Object.values(sections)) s.card.hidden = false;
    showCoins(force);
    showBuilder(force);
    keepFresh();
  }

  const openWallet = el('a', { className: 'mn-tabs__link', href: WALLET_PAGE, target: '_blank', rel: 'noopener' }, ['Open wallet ↗']);

  mount([
    walletBar,
    section('coins', 'Coins', [
      'The unspent outputs (UTXOs) of the wallet picked above, across its accounts.',
      'To spend coins, pick them in Build a transaction below. A transaction spends from one account.'
    ], [filterSelect, openWallet]),
    section('build', 'Build transaction', [
      'Recipients go into the account’s draft in the wallet as you add them. Review adds the coins and fee, and shows the draft as the wallet has it. Each account keeps one draft.',
      'Sign has the wallet sign the draft and keep it, unsent.'
    ]),
    section('signed', 'Signed transaction', [
      'The signed copy of the picked account’s draft, kept by the wallet and not sent. Open shows all of it and broadcasts it.',
      'Changing or clearing the draft drops the signed copy.'
    ])
  ], load);
}

export { render, readLabels, feeInfo, checkAddress };
