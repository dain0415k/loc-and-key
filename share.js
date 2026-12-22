// Lets a real class use the demo with no server: a team shares its version as a link,
// each playtester gets a short result code, and the team pastes the codes into its report.
import { EPISODE, actLines } from './episode.js';
import { OBJECTS } from './game.js';

const LINE_IDS = EPISODE.lines.map((l) => l.id);

// Small stable hash of a version's texts, so a result code can be matched to the version it was played on.
export function versionTag(texts) {
  let h = 2166136261;
  const s = LINE_IDS.map((id) => (texts[id] || '').trim()).join('\u241e');
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return (h % 46656).toString(36).padStart(3, '0'); // 3 base-36 characters
}

const b64e = (str) => {
  const bytes = new TextEncoder().encode(str);
  let bin = ''; for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const b64d = (s) => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
};

// A shared version travels in the link's hash: #play=<team name and lines>.
export function encodeVersion(team, texts) {
  return b64e(JSON.stringify({ t: String(team || 'Team').slice(0, 40), l: LINE_IDS.map((id) => texts[id] || '') }));
}
export function decodeVersion(s) {
  try {
    const o = JSON.parse(b64d(s));
    if (!o || !Array.isArray(o.l) || o.l.length !== LINE_IDS.length || !o.l.every((x) => typeof x === 'string')) return null;
    const texts = {}; LINE_IDS.forEach((id, i) => { texts[id] = o.l[i].slice(0, 300); });
    return { team: String(o.t || 'Team').slice(0, 40), texts };
  } catch { return null; }
}

// Result code, for example LK-4kq-cfi-1b0q0v-0: version tag, first object per instruction,
// seconds to that first move (tenths, 2 base-36 digits each), and which instructions confused the player.
const OBJ_CH = 'abcdefghijk';
export function encodeResult(texts, run) {
  const acts = actLines();
  const objs = acts.map((l) => { const f = run.log.first[l.id]; return f ? OBJ_CH[OBJECTS.indexOf(f.obj)] : 'z'; }).join('');
  const times = acts.map((l) => { const f = run.log.first[l.id]; const v = f ? Math.min(1295, Math.round(f.dt * 10)) : 0; return v.toString(36).padStart(2, '0'); }).join('');
  const conf = acts.reduce((m, l, i) => m | (run.log.confused.includes(l.id) ? 1 << i : 0), 0).toString(36);
  return `LK-${versionTag(texts)}-${objs}-${times}-${conf}`;
}

export function decodeResult(code) {
  const m = String(code).trim().toUpperCase().match(/^LK-([0-9A-Z]{3})-([A-KZ]{3})-([0-9A-Z]{6})-([0-9A-Z])$/);
  if (!m) return null;
  const acts = actLines(), first = {};
  const objs = m[2].toLowerCase(), times = m[3].toLowerCase();
  acts.forEach((l, i) => {
    if (objs[i] === 'z') return;
    first[l.id] = { obj: OBJECTS[OBJ_CH.indexOf(objs[i])], dt: parseInt(times.slice(i * 2, i * 2 + 2), 36) / 10 };
  });
  const bits = parseInt(m[4], 36);
  const confusedIds = acts.filter((l, i) => bits & (1 << i)).map((l) => l.id);
  return { tag: m[1].toLowerCase(), first, confused: confusedIds };
}

// Turns pasted text (codes separated by spaces, commas or new lines) into plays for one version.
export function parseCodes(text, texts) {
  const tag = versionTag(texts), ok = [], wrongVersion = [], bad = [];
  for (const raw of String(text).split(/[\s,;]+/).filter(Boolean)) {
    const r = decodeResult(raw);
    if (!r) bad.push(raw); else if (r.tag !== tag) wrongVersion.push(raw); else ok.push({ code: raw.toUpperCase(), first: r.first, confused: r.confused });
  }
  return { ok, wrongVersion, bad };
}
