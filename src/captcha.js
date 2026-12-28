// Smart custom captcha — pure challenge logic (UI: SmartCaptcha.jsx).
//
// Two stages, both self-built (no external service or keys; Cloudflare
// Turnstile can be layered in later):
//   1. Smart challenge: arithmetic / sequence problems whose difficulty
//      rises with failed attempts. The UI also rejects inhumanly fast
//      answers (see SmartCaptcha timing check).
//   2. Visual grid: pick every tile matching the requested category in
//      a shuffled 3x3 grid.
//
// `rng` is injectable so node tests can use a seeded generator.

function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

function shuffle(rng, arr) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Adaptive smart challenge. attempt 0-1 = level 0 (easy), 2-3 = level 1,
 * 4+ = level 2 (hardest). Answer is always an integer.
 */
export function makeSmartChallenge({ attempt = 0, rng = Math.random } = {}) {
  const level = attempt >= 4 ? 2 : attempt >= 2 ? 1 : 0;

  if (pick(rng, ['math', 'math', 'sequence']) === 'sequence') {
    const start = randInt(rng, 2, 8 + level * 4);
    const step = randInt(rng, 2, 5 + level * 3);
    const terms = [start, start + step, start + 2 * step, start + 3 * step];
    return {
      kind: 'sequence',
      level,
      prompt: `What comes next?\n${terms.join(',  ')},  ?`,
      answer: start + 4 * step,
    };
  }

  if (level === 0) {
    const a = randInt(rng, 3, 25);
    const b = randInt(rng, 3, 25);
    return { kind: 'math', level, prompt: `What is ${a} + ${b}?`, answer: a + b };
  }
  if (level === 1) {
    const a = randInt(rng, 4, 15);
    const b = randInt(rng, 3, 12);
    const c = randInt(rng, 2, 20);
    return { kind: 'math', level, prompt: `What is ${a} × ${b} + ${c}?`, answer: a * b + c };
  }
  const a = randInt(rng, 6, 19);
  const b = randInt(rng, 4, 15);
  const c = randInt(rng, 11, 40);
  return { kind: 'math', level, prompt: `What is ${a} × ${b} + ${c}?`, answer: a * b + c };
}

export function checkSmartAnswer(challenge, input) {
  const n = Number(String(input ?? '').trim());
  return Number.isFinite(n) && n === challenge.answer;
}

export const GRID_CATEGORIES = [
  { id: 'fruits', label: 'fruits', emoji: '🍎', tiles: ['🍎', '🍌', '🍇', '🍓', '🍒', '🍑'] },
  { id: 'animals', label: 'animals', emoji: '🐶', tiles: ['🐶', '🐱', '🦊', '🐼', '🐸', '🦁'] },
  { id: 'vehicles', label: 'vehicles', emoji: '🚗', tiles: ['🚗', '🚲', '✈️', '🚢', '🚀', '🛴'] },
  { id: 'sports', label: 'sports', emoji: '⚽', tiles: ['⚽', '🎾', '🏀', '⚾', '🎱', '🏓'] },
  { id: 'food', label: 'food', emoji: '🍕', tiles: ['🍕', '🍔', '🌮', '🍣', '🍩', '🧀'] },
];

/**
 * 3x3 visual grid. 3 tiles match the prompted category (4 at higher
 * attempts); the visitor must select exactly those tiles.
 */
export function makeGridChallenge({ attempt = 0, rng = Math.random } = {}) {
  const target = pick(rng, GRID_CATEGORIES);
  const decoyPool = GRID_CATEGORIES.filter((c) => c.id !== target.id).flatMap((c) => c.tiles);
  const correctCount = attempt >= 2 ? 4 : 3;
  const correctTiles = shuffle(rng, [...target.tiles]).slice(0, correctCount);
  const decoys = shuffle(rng, [...decoyPool]).slice(0, 9 - correctCount);
  const tiles = shuffle(rng, [
    ...correctTiles.map((emoji) => ({ emoji, correct: true })),
    ...decoys.map((emoji) => ({ emoji, correct: false })),
  ]);
  return {
    kind: 'grid',
    category: target,
    prompt: `Select all the ${target.label}`,
    tiles,
    correctIndexes: tiles
      .map((t, i) => (t.correct ? i : -1))
      .filter((i) => i >= 0),
  };
}

export function checkGridChallenge(challenge, selectedIndexes) {
  const selected = new Set(selectedIndexes ?? []);
  const correct = new Set(challenge.correctIndexes);
  if (selected.size !== correct.size) return false;
  for (const i of correct) if (!selected.has(i)) return false;
  return true;
}
