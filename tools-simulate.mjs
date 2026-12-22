// Simulated playtests for the flag rule. This is NOT data from real learners.
// It asks one question: if a translation really breaks a line, how often does the report flag it,
// and how often does it flag a line that was translated fine? Run: node tools-simulate.mjs
import { actLines } from './episode.js';
import { lineStats, FLAG_RULE, flagLine } from './analytics.js';

// Small seeded random generator so every run prints the same numbers.
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];

// How a player behaves on one line.
// acc: chance to pick the target when the sentence is clear (the puzzle's own difficulty).
// natural: the decoy that confused readers of the original drift to (hard puzzles have one).
// broken: if set, the translation points readers to this decoy; strength = share of players it misleads.
function firstMove(r, line, { acc, natural, broken, strength }) {
  const decoys = Object.keys(line.decoys);
  if (broken && r() < strength) return { obj: broken, misled: true };
  if (r() < acc) return { obj: line.target, misled: false };
  return { obj: r() < 0.6 ? natural : pick(r, decoys), misled: false };
}

function playSet(r, n, cond) {
  const plays = [];
  for (let i = 0; i < n; i++) {
    const first = {}, confused = [];
    for (const line of actLines()) {
      const c = cond[line.id];
      const m = firstMove(r, line, c);
      first[line.id] = { obj: m.obj, dt: Math.round((2 + r() * 8) * 10) / 10 };
      if (r() < (m.misled ? 0.3 : 0.05)) confused.push(line.id);
    }
    plays.push({ first, confused });
  }
  return plays;
}

const DIFFICULTY = { easy: 0.92, medium: 0.8, hard: 0.6 };
const LK = (s, b) => flagLine(s, b).flagged;
const RULES = {
  'FLAGGED (Loc & Key rule)': LK,
  'FLAGGED or CHECK': (s, b) => { const f = flagLine(s, b); return f.flagged || f.check; },
  'Any wrong object, vs original': { minPlayers: 3, minShare: 0.4, minLift: 0.25 },
  'No comparison with the original': { minPlayers: 3, minShare: 0.4, minLift: -1 },
  'Any wrong first move': { minPlayers: 1, minShare: 0.01, minLift: -1 },
};
const flags = (rule, s, b) => {
  if (typeof rule === 'function') return rule(s, b);
  return s.n >= rule.minPlayers && s.decoyShare >= rule.minShare && s.decoyShare - b.decoyShare >= rule.minLift;
};

// One trial: a team's version where exactly one act line is broken, played by n classmates,
// compared with a pool of players of the original.
export function simulate({ trials = 4000, n = 5, baselineN = 8, strength = 0.6, difficulty = 'medium', rules = RULES, seed = 7 } = {}) {
  const r = rng(seed);
  const lines = actLines();
  const out = {};
  for (const name of Object.keys(rules)) out[name] = { hit: 0, falseFlag: 0, fineLines: 0 };
  for (let t = 0; t < trials; t++) {
    const brokenLine = pick(r, lines);
    const base = {}, team = {};
    for (const l of lines) {
      const decoys = Object.keys(l.decoys);
      const natural = pick(r, decoys);
      const acc = DIFFICULTY[difficulty === 'mixed' ? pick(r, ['easy', 'medium', 'hard']) : difficulty];
      base[l.id] = { acc, natural };
      // The broken translation misleads towards a meaning; half the time it is the same one the
      // original's confused readers drift to, which is the hardest case to tell apart.
      team[l.id] = l === brokenLine ? { acc, natural, broken: r() < 0.5 ? natural : pick(r, decoys), strength } : { acc, natural };
    }
    const basePlays = playSet(r, baselineN, base), teamPlays = playSet(r, n, team);
    for (const [name, rule] of Object.entries(rules)) {
      for (const l of lines) {
        const f = flags(rule, lineStats(l.id, teamPlays), lineStats(l.id, basePlays));
        if (l === brokenLine) out[name].hit += f; else { out[name].fineLines++; out[name].falseFlag += f; }
      }
    }
  }
  const res = {};
  for (const [name, o] of Object.entries(out)) res[name] = { found: o.hit / trials, falseFlag: o.falseFlag / o.fineLines };
  return res;
}

const pct = (x) => `${Math.round(x * 100)}%`;
if (import.meta.url === `file://${process.argv[1]}`) {
  console.log('Simulated playtests (not real learners). 4,000 classes per cell. One line per version is broken.\n');
  console.log('1) Rules compared: 5 playtesters, a translation that misleads 60% of readers, mixed puzzle difficulty');
  for (const [name, v] of Object.entries(simulate({ difficulty: 'mixed' }))) console.log(`   ${name.padEnd(34)} finds the broken line ${pct(v.found).padStart(4)}   flags a fine line ${pct(v.falseFlag).padStart(4)}`);
  console.log('\n2) On a hard puzzle (only 60% of readers of the original get it right)');
  for (const [name, v] of Object.entries(simulate({ difficulty: 'hard' }))) console.log(`   ${name.padEnd(34)} finds the broken line ${pct(v.found).padStart(4)}   flags a fine line ${pct(v.falseFlag).padStart(4)}`);
  console.log('\n3) FLAGGED by class size and how badly the line is broken (mixed difficulty)');
  console.log('   playtesters   misleads 40%       misleads 60%       misleads 80%');
  for (const n of [3, 4, 5, 6, 8]) {
    const cells = [0.4, 0.6, 0.8].map((s) => { const v = simulate({ n, strength: s, difficulty: 'mixed', rules: { a: LK } }).a; return `${pct(v.found).padStart(4)} / ${pct(v.falseFlag).padStart(3)} false`; });
    console.log(`   ${String(n).padEnd(13)} ${cells.join('   ')}`);
  }
  console.log('\n4) Threshold search for FLAGGED, 5 playtesters, misleads 60%, mixed difficulty');
  const rows = [];
  for (const minShare of [0.3, 0.4, 0.5]) for (const minLift of [0.2, 0.3, 0.4]) {
    const v = simulate({ difficulty: 'mixed', rules: { a: (x, y) => flagLine(x, y, { ...FLAG_RULE, minShare, minLift }).flagged } }).a;
    rows.push({ minShare, minLift, ...v });
  }
  for (const x of rows) console.log(`   share >= ${pct(x.minShare).padEnd(4)} lift >= ${pct(x.minLift).padEnd(4)} finds ${pct(x.found).padStart(4)}  false ${pct(x.falseFlag).padStart(3)}${x.minShare === FLAG_RULE.minShare && x.minLift === FLAG_RULE.minLift ? '   <- current rule' : ''}`);
}
