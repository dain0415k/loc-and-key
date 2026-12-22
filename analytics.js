// Turns playtest logs into a localization QA report. A line is flagged when many players went to
// the same wrong object after reading it, and players of the original version did not.
// The thresholds were chosen with simulated playtests (tools-simulate.mjs, EVALUATION.md).
import { actLines, lineById } from './episode.js';

const median = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

export function lineStats(lineId, plays) {
  const line = lineById(lineId);
  const firsts = plays.map((p) => p.first[lineId]).filter(Boolean);
  const counts = {};
  for (const f of firsts) counts[f.obj] = (counts[f.obj] || 0) + 1;
  const n = firsts.length;
  const decoyN = firsts.filter((f) => f.obj !== line.target).length;
  let topDecoy = null;
  for (const [obj, c] of Object.entries(counts)) if (obj !== line.target && (!topDecoy || c > topDecoy.count)) topDecoy = { obj, count: c, meaning: line.decoys[obj] || 'another object' };
  return { lineId, n, counts, decoyN, decoyShare: n ? decoyN / n : 0, topDecoy,
    medianTime: median(firsts.map((f) => f.dt)), confusedN: plays.filter((p) => p.confused.includes(lineId)).length };
}

// FLAGGED: at least minPlayers played the line, at least minShare of them touched the SAME wrong
// object first, and that share is at least minLift above the share of original-version players
// who touched that object. CHECK (weaker): the wrong first moves are spread over several objects but
// still well above the original (checkShare/checkLift), or confusedN players pressed "This line confused me".
export const FLAG_RULE = { minPlayers: 3, minShare: 0.4, minLift: 0.3, checkShare: 0.4, checkLift: 0.25, confusedN: 2 };

export function flagLine(s, b, rule = FLAG_RULE) {
  if (s.n < rule.minPlayers) return { flagged: false, check: false };
  const same = s.topDecoy ? s.topDecoy.count / s.n : 0;
  const sameBase = s.topDecoy && b.n ? (b.counts[s.topDecoy.obj] || 0) / b.n : 0;
  const flagged = same >= rule.minShare && same - sameBase >= rule.minLift;
  const spread = s.decoyShare >= rule.checkShare && s.decoyShare - b.decoyShare >= rule.checkLift;
  return { flagged, check: !flagged && (spread || s.confusedN >= rule.confusedN), sameShare: same, sameBaseShare: sameBase };
}

export function report(plays, baselinePlays) {
  return actLines().map((l) => {
    const s = lineStats(l.id, plays), b = lineStats(l.id, baselinePlays);
    const { flagged, check } = flagLine(s, b);
    return { ...s, baseline: b, flagged, check, tags: l.tags, hint: flagged ? hintFor(l, s) : null };
  });
}

function hintFor(line, s) {
  const d = s.topDecoy; if (!d) return null;
  const what = { LOCATION: 'where', COMPARISON: 'which one by size or order', ORDER: 'what comes first', CONDITION: 'when it is allowed', NEGATION: 'which one it is not' };
  const asks = line.tags.filter((t) => what[t]).map((t) => what[t]).join(' and ');
  return `Most players ${d.meaning}. This line has to say ${asks}. Is that clear in your sentence?`;
}

export const solvedClean = (plays) => plays.filter((p) => actLines().every((l) => p.first[l.id] && p.first[l.id].obj === l.target)).length;
