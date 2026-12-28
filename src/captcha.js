// Invisible captcha — no puzzles, no widget. Two silent checks run while
// the visitor is on the verify page:
//
//   1. Behavior: passive listeners watch pointer movement, touches,
//      keystrokes, clicks, and scrolling. `scoreBehavior` turns those
//      samples into a human score; only strong bot signatures (no
//      interaction at all, perfectly straight/periodic scripted mouse
//      movement, or an instant programmatic submit) are blocked.
//   2. VPN/proxy: the visitor's IP is checked against free IP-intel
//      APIs (ipwho.is + ipapi.co). VPN, proxy, or Tor exits are blocked.
//
// Samples persist in sessionStorage so the behavior recorded before a
// Discord OAuth redirect still counts when the visitor returns. The VPN
// result is cached for 30 minutes for the same reason. Everything here
// is in-memory/session only — samples are never uploaded anywhere.
//
// All scoring/parsing functions are pure so node tests can cover them
// without a browser.

export const BEHAVIOR_SAMPLES_KEY = 'verify_behavior_samples';
export const VPN_CHECK_KEY = 'verify_vpn_check';
const SAMPLES_TTL_MS = 15 * 60 * 1000;
const VPN_CACHE_TTL_MS = 30 * 60 * 1000;

/* ------------------------- behavior scoring ------------------------- */

function variance(values) {
  if (values.length < 2) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return values.reduce((a, v) => a + (v - mean) ** 2, 0) / values.length;
}

function analyzeMoves(moves) {
  let directionChanges = 0;
  let straight = true;
  let periodic = true;
  if (moves.length >= 3) {
    const first = moves[0];
    const last = moves[moves.length - 1];
    const dx = last.x - first.x;
    const dy = last.y - first.y;
    const len = Math.hypot(dx, dy) || 1;
    let prevAngle = null;
    let prevT = moves[0].t;
    for (let i = 0; i < moves.length; i++) {
      const p = moves[i];
      // Distance from the straight line first->last (cross product / len).
      const dist = Math.abs((p.x - first.x) * dy - (p.y - first.y) * dx) / len;
      if (dist > 1.5) straight = false;
      if (i > 0) {
        const dt = p.t - prevT;
        if (i > 1 && dt !== moves[i - 1].dt) periodic = false;
        p.dt = dt;
        const angle = Math.atan2(p.y - moves[i - 1].y, p.x - moves[i - 1].x);
        if (prevAngle !== null && Math.abs(angle - prevAngle) > 0.35) directionChanges++;
        prevAngle = angle;
        prevT = p.t;
      }
    }
    if (moves.length < 5) periodic = false;
  }
  return { directionChanges, straight, periodic };
}

/**
 * Score behavior samples 0 (bot) .. 1 (human).
 * Only strong bot signatures flip `botLike` — low-but-plausible activity
 * (e.g. a visitor who just returned from Discord OAuth and clicked
 * through quickly) still passes, so legit users are not punished.
 */
export function scoreBehavior(samples = {}) {
  const moves = Array.isArray(samples.moves) ? samples.moves : [];
  const touches = Array.isArray(samples.touches) ? samples.touches : [];
  const keys = Array.isArray(samples.keys) ? samples.keys : [];
  const scrolls = Number(samples.scrolls) || 0;
  const clicks = Number(samples.clicks) || 0;
  const dwellMs = Number(samples.dwellMs) || 0;
  const reasons = [];

  const total = moves.length + touches.length + keys.length + scrolls + clicks;
  if (total === 0) {
    reasons.push('no-interaction');
    return { score: 0.05, botLike: true, reasons };
  }

  let score = 0;
  score += Math.min(0.35, total * 0.02);
  if (dwellMs >= 2500) score += 0.15;
  else if (dwellMs < 700) { score -= 0.2; reasons.push('too-fast'); }

  if (touches.length >= 2) score += 0.2;

  const dwells = keys
    .map((k) => (k && Number.isFinite(k.up) && Number.isFinite(k.down) ? k.up - k.down : NaN))
    .filter(Number.isFinite);
  if (dwells.length >= 2 && variance(dwells) > 0) score += 0.15;

  if (scrolls > 0) score += 0.1;

  let scripted = false;
  if (moves.length >= 3) {
    const { directionChanges, straight, periodic } = analyzeMoves(moves);
    scripted = straight && periodic;
    if (directionChanges >= 1 && !straight) score += 0.2;
    if (scripted) { score -= 0.35; reasons.push('scripted-movement'); }
    else if (straight) score -= 0.1;
  }

  const clamped = Math.max(0, Math.min(1, score));
  const instantSubmit = dwellMs < 700 && total < 3;
  if (instantSubmit && !reasons.includes('too-fast')) reasons.push('too-fast');
  return { score: clamped, botLike: scripted || instantSubmit, reasons };
}

/* --------------------------- VPN detection -------------------------- */

/**
 * Normalize an IP-intel payload (ipwho.is or ipapi.co shapes) into
 * plain flags. Unknown/garbage input yields all-false flags.
 */
export function parseIpIntel(payload) {
  const flags = { vpn: false, proxy: false, tor: false, hosting: false, blocked: false, ip: null, country: null };
  if (!payload || typeof payload !== 'object') return flags;
  const sec = payload.security && typeof payload.security === 'object' ? payload.security : {};
  flags.vpn = sec.vpn === true || payload.vpn === true;
  flags.proxy = sec.proxy === true || payload.proxy === true || sec.anonymous === true;
  flags.tor = sec.tor === true || payload.tor === true;
  flags.hosting = sec.hosting === true || payload.hosting === true;
  flags.ip = payload.ip || payload.query || null;
  flags.country = payload.country || null;
  flags.blocked = flags.vpn || flags.proxy || flags.tor;
  return flags;
}

const IP_SOURCES = [
  'https://ipwho.is/',
  'https://ipapi.co/json/',
];

async function fetchIpIntel(url, fetchImpl, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, { signal: controller.signal });
    if (!res.ok) return null;
    return parseIpIntel(await res.json().catch(() => null));
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function readVpnCache() {
  try {
    const raw = sessionStorage.getItem(VPN_CHECK_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && Date.now() - parsed.ts < VPN_CACHE_TTL_MS) return parsed.result;
  } catch { /* storage unavailable — refetch */ }
  return null;
}

function writeVpnCache(result) {
  try {
    sessionStorage.setItem(VPN_CHECK_KEY, JSON.stringify({ ts: Date.now(), result }));
  } catch { /* storage unavailable — fine */ }
}

/**
 * Check whether the visitor's IP looks like a VPN/proxy/Tor exit.
 * Fail-open: if every source errors or times out, `unknown` is true and
 * `blocked` stays false so a flaky API never locks out real visitors.
 * `options.force` bypasses the 30-minute session cache (retry button).
 */
export async function detectVpn(options = {}) {
  const fetchImpl = options.fetchImpl || (typeof fetch !== 'undefined' ? fetch : null);
  const timeoutMs = options.timeoutMs || 4000;
  if (!options.force) {
    const cached = readVpnCache();
    if (cached) return cached;
  }
  if (!fetchImpl) return { blocked: false, unknown: true };
  const results = (await Promise.all(
    IP_SOURCES.map((url) => fetchIpIntel(url, fetchImpl, timeoutMs)),
  )).filter(Boolean);
  if (results.length === 0) return { blocked: false, unknown: true };
  const combined = {
    blocked: results.some((r) => r.blocked),
    vpn: results.some((r) => r.vpn),
    proxy: results.some((r) => r.proxy),
    tor: results.some((r) => r.tor),
    hosting: results.some((r) => r.hosting),
    unknown: false,
    ip: (results.find((r) => r.ip) || {}).ip || null,
    country: (results.find((r) => r.country) || {}).country || null,
  };
  writeVpnCache(combined);
  return combined;
}

/* --------------------------- verdict -------------------------------- */

/**
 * Combine both silent checks into one verdict for the verify page.
 * reason: 'vpn' | 'bot' | null
 */
export function evaluateInvisibleCaptcha({ samples, vpn } = {}) {
  if (vpn && vpn.blocked) return { ok: false, reason: 'vpn', score: 0 };
  const behavior = scoreBehavior(samples);
  if (behavior.botLike) return { ok: false, reason: 'bot', score: behavior.score, reasons: behavior.reasons };
  return { ok: true, reason: null, score: behavior.score };
}

/* ------------------------- browser tracker -------------------------- */

function loadStoredSamples() {
  try {
    const raw = sessionStorage.getItem(BEHAVIOR_SAMPLES_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Number.isFinite(parsed.startedAt)) return null;
    if (Date.now() - parsed.startedAt > SAMPLES_TTL_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Start passive behavior tracking on the current page. Samples are kept
 * in memory and mirrored (throttled) to sessionStorage so they survive
 * the Discord OAuth redirect round-trip. No-op outside a browser.
 */
export function startBehaviorTracker() {
  const noop = { snapshot: () => ({ moves: [], touches: [], keys: [], scrolls: 0, clicks: 0, dwellMs: 0 }), stop() {} };
  if (typeof window === 'undefined' || typeof document === 'undefined') return noop;

  const stored = loadStoredSamples();
  const state = {
    startedAt: stored?.startedAt || Date.now(),
    moves: Array.isArray(stored?.moves) ? stored.moves : [],
    touches: Array.isArray(stored?.touches) ? stored.touches : [],
    keys: Array.isArray(stored?.keys) ? stored.keys : [],
    scrolls: Number(stored?.scrolls) || 0,
    clicks: Number(stored?.clicks) || 0,
  };
  const keyDownAt = new Map();
  let lastPersist = 0;

  const persist = () => {
    const now = Date.now();
    if (now - lastPersist < 1000) return;
    lastPersist = now;
    try {
      sessionStorage.setItem(BEHAVIOR_SAMPLES_KEY, JSON.stringify({
        startedAt: state.startedAt,
        moves: state.moves.slice(-60),
        touches: state.touches.slice(-60),
        keys: state.keys.slice(-60),
        scrolls: state.scrolls,
        clicks: state.clicks,
      }));
    } catch { /* storage unavailable — in-memory only */ }
  };

  const onPointerMove = (e) => {
    state.moves.push({ x: e.clientX, y: e.clientY, t: Date.now() });
    if (state.moves.length > 300) state.moves.splice(0, state.moves.length - 300);
    persist();
  };
  const onPointerDown = (e) => {
    state.clicks++;
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      state.touches.push({ t: Date.now() });
    }
    persist();
  };
  const onTouch = () => {
    state.touches.push({ t: Date.now() });
    persist();
  };
  const onScroll = () => { state.scrolls++; persist(); };
  const onKeyDown = (e) => {
    if (!keyDownAt.has(e.code)) keyDownAt.set(e.code, Date.now());
  };
  const onKeyUp = (e) => {
    const down = keyDownAt.get(e.code);
    if (down !== undefined) {
      keyDownAt.delete(e.code);
      state.keys.push({ down, up: Date.now() });
      if (state.keys.length > 300) state.keys.splice(0, state.keys.length - 300);
      persist();
    }
  };

  const opts = { passive: true };
  window.addEventListener('pointermove', onPointerMove, opts);
  window.addEventListener('pointerdown', onPointerDown, opts);
  window.addEventListener('touchstart', onTouch, opts);
  window.addEventListener('touchmove', onTouch, opts);
  window.addEventListener('scroll', onScroll, opts);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  return {
    snapshot() {
      return {
        moves: state.moves,
        touches: state.touches,
        keys: state.keys,
        scrolls: state.scrolls,
        clicks: state.clicks,
        dwellMs: Date.now() - state.startedAt,
      };
    },
    stop() {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('touchstart', onTouch);
      window.removeEventListener('touchmove', onTouch);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      persist();
    },
  };
}
