// Loc & Key demo video. Draws every frame from the game's own code (scene, game, analytics, checks),
// adds captions and cards, and pipes the frames to ffmpeg. The soundtrack comes from soundtrack.py.
// Usage: MODULES=/path/with/node_modules node video/make_video.mjs [preview]
//   needs @napi-rs/canvas in MODULES, ffmpeg on PATH, python3 with numpy for the music.
import { createRequire } from 'node:module';
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire((process.env.MODULES || process.cwd()) + '/');
const { createCanvas, GlobalFonts } = require('@napi-rs/canvas');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const OUT = path.join(HERE, 'build');
fs.mkdirSync(OUT, { recursive: true });

for (const f of ['Regular', 'Medium', 'SemiBold', 'Bold', 'ExtraBold']) GlobalFonts.registerFromPath(`/usr/share/fonts/opentype/inter/Inter-${f}.otf`, 'Inter');
GlobalFonts.registerFromPath('/usr/share/fonts/opentype/inter/InterDisplay-Bold.otf', 'InterDisplay');
globalThis.document = { createElement: () => createCanvas(1, 1) }; // scene.js caches its background on a canvas

const { W: RW, H: RH, drawRoom, drawMarkers, drawDialogue, drawToast, bounds, BOX } = await import(path.join(ROOT, fs.existsSync(path.join(ROOT, 'src')) ? 'src/scene.js' : 'scene.js'));
const { report } = await import(path.join(ROOT, fs.existsSync(path.join(ROOT, 'src')) ? 'src/analytics.js' : 'analytics.js'));
const { checkLine } = await import(path.join(ROOT, fs.existsSync(path.join(ROOT, 'src')) ? 'src/checks.js' : 'checks.js'));
const { lineById, TAG_INFO } = await import(path.join(ROOT, fs.existsSync(path.join(ROOT, 'src')) ? 'src/episode.js' : 'episode.js'));
const { simulate } = await import(path.join(ROOT, 'tools-simulate.mjs'));
const SIM = simulate({ difficulty: 'mixed' });
const sample = JSON.parse(fs.readFileSync(fs.existsSync(path.join(ROOT, 'samples/sample-class.json')) ? path.join(ROOT, 'samples/sample-class.json') : path.join(ROOT, 'sample-class.json'), 'utf8'));

const W = 1920, H = 1080, FPS = 30, XF = 0.5;
const C = { ink: '#0c0f1c', txt: '#eef1f8', mut: '#929bb6', dim: '#666f8c', amber: '#ffb840', coral: '#f46060', mint: '#42d696', blue: '#6096ff', violet: '#967eff', panel: '#181d30', panel2: '#20263e' };
const F = (w, s, fam = 'Inter') => `${w} ${s}px ${fam}`;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (x) => { x = clamp(x); return x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2; };
const eout = (x) => 1 - (1 - clamp(x)) ** 3;
const lerp = (a, b, k) => a + (b - a) * k;
const fadeIn = (t, t0, d = 0.5) => eout((t - t0) / d);

// ---------- shared drawing ----------
const room = createCanvas(RW, RH), rc = room.getContext('2d');
function bg(c, t) {
  c.fillStyle = C.ink; c.fillRect(0, 0, W, H);
  const g1 = c.createRadialGradient(W * (0.78 + 0.03 * Math.sin(t * 0.3)), -80, 40, W * 0.78, -80, 1100);
  g1.addColorStop(0, 'rgba(96,150,255,0.16)'); g1.addColorStop(1, 'rgba(96,150,255,0)'); c.fillStyle = g1; c.fillRect(0, 0, W, H);
  const g2 = c.createRadialGradient(-100, H * 0.25, 40, -100, H * 0.25, 900);
  g2.addColorStop(0, 'rgba(255,184,64,0.09)'); g2.addColorStop(1, 'rgba(255,184,64,0)'); c.fillStyle = g2; c.fillRect(0, 0, W, H);
}
function text(c, s, x, y, font, color, align = 'left', alpha = 1) { c.save(); c.globalAlpha *= alpha; c.font = font; c.fillStyle = color; c.textAlign = align; c.fillText(s, x, y); c.restore(); }
function wrap(c, s, font, maxW) {
  c.font = font; const out = []; let cur = '';
  for (const w of s.split(' ')) { const t = cur ? cur + ' ' + w : w; if (c.measureText(t).width > maxW && cur) { out.push(cur); cur = w; } else cur = t; }
  if (cur) out.push(cur); return out;
}
function para(c, s, x, y, font, color, maxW, lh, alpha = 1, align = 'left') { wrap(c, s, font, maxW).forEach((l, i) => text(c, l, x, y + i * lh, font, color, align, alpha)); }
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
function logo(c, x, y, size, alpha = 1) {
  c.save(); c.globalAlpha = alpha; c.font = F(800, size, 'InterDisplay'); c.textAlign = 'left';
  const a = 'LOC ', b = '& ', k = 'KEY';
  let cx = x; c.fillStyle = C.txt; c.fillText(a, cx, y); cx += c.measureText(a).width;
  c.fillStyle = C.amber; c.fillText(b, cx, y); cx += c.measureText(b).width; c.fillStyle = C.txt; c.fillText(k, cx, y); c.restore();
}
// The room canvas placed on the frame, with a soft frame and shadow.
const RX = (W - 1440) / 2, RY = 150, RS = 1440 / RW;
function placeRoom(c, alpha = 1, zoom = 1, fx = 0.5, fy = 0.5) {
  c.save(); c.globalAlpha = alpha;
  c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 60; c.shadowOffsetY = 24;
  rr(c, RX - 10, RY - 10, 1460, 740, 26); c.fillStyle = C.panel; c.fill(); c.shadowColor = 'transparent';
  rr(c, RX, RY, 1440, 720, 18); c.clip();
  const sw = RW / zoom, sh = RH / zoom, sx = (RW - sw) * fx, sy = (RH - sh) * fy;
  c.drawImage(room, sx, sy, sw, sh, RX, RY, 1440, 720); c.restore();
}
function caption(c, t, t0, title, sub, color = C.amber) {
  const a = fadeIn(t, t0, 0.45), dy = (1 - a) * 16;
  text(c, title, W / 2, 935 + dy, F(700, 40), C.txt, 'center', a);
  if (sub) text(c, sub, W / 2, 990 + dy, F(500, 28), C.mut, 'center', a);
}
function kicker(c, s, a = 1) { text(c, s, RX, 112, F(700, 22), C.amber, 'left', a); }
function cursor(c, x, y, down = false) {
  const px = RX + x * RS, py = RY + y * RS;
  c.save(); c.translate(px, py); c.scale(1.5, 1.5);
  if (down) { c.fillStyle = 'rgba(255,184,64,0.35)'; c.beginPath(); c.arc(0, 0, 18, 0, Math.PI * 2); c.fill(); }
  c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 22); c.lineTo(6, 16); c.lineTo(10, 26); c.lineTo(14, 24); c.lineTo(10, 15); c.lineTo(18, 15); c.closePath();
  c.fillStyle = '#fff'; c.fill(); c.strokeStyle = '#111'; c.lineWidth = 1.5; c.stroke(); c.restore();
}
const center = (id) => { const b = bounds(id); return [b.x + b.w / 2, b.y + b.h * 0.55]; };
const typed = (s, t, t0, cps = 30) => s.slice(0, Math.max(0, Math.floor((t - t0) * cps)));

// ---------- data ----------
const v10 = sample.versions['v1.0'], v11 = sample.versions['v1.1'];
const rep10 = report(sample.plays['v1.0'], sample.plays.original).find((r) => r.lineId === 14);
const rep11 = report(sample.plays['v1.1'], sample.plays.original).find((r) => r.lineId === 14);
const LONG = 'Look very carefully under the pot that is the second biggest of all the pots standing on the left side of the big window, next to the cabinet.';
const FIX = v11[14];

// ---------- segments: [name, seconds, draw(c, t)] ----------
const SEGS = [];
const seg = (name, dur, fn, marks = []) => SEGS.push({ name, dur, fn, marks });

seg('title', 5, (c, t) => {
  bg(c, t);
  const a = fadeIn(t, 0.2, 0.8);
  c.save(); c.translate(0, (1 - a) * 30); logo(c, 260, 470, 150, a); c.restore();
  text(c, 'Translate the game. Let the players prove it.', 264, 560, F(600, 46), C.txt, 'left', fadeIn(t, 0.9));
  text(c, 'Language learners localize a small escape room. Classmates play it.', 264, 630, F(500, 32), C.mut, 'left', fadeIn(t, 1.5));
  text(c, 'Where players go wrong first shows which sentence lost its meaning.', 264, 676, F(500, 32), C.mut, 'left', fadeIn(t, 1.9));
  text(c, 'ConstructEd 2026', 264, 900, F(700, 22), C.amber, 'left', fadeIn(t, 2.4));
});

seg('problem', 7, (c, t) => {
  bg(c, t);
  text(c, 'THE PROBLEM', 260, 300, F(700, 22), C.amber, 'left', fadeIn(t, 0.1));
  para(c, 'In class, a sentence gets a red pen: right or wrong.', 260, 400, F(700, 62, 'InterDisplay'), C.txt, 1400, 76, fadeIn(t, 0.3));
  para(c, 'But language exists to make someone do something: find the station, take the medicine, open the right door.', 260, 560, F(500, 38), C.mut, 1300, 54, fadeIn(t, 2.0));
  para(c, 'Learners rarely see what their words do to a real reader.', 260, 740, F(600, 42), C.txt, 1300, 56, fadeIn(t, 4.2));
});

seg('setup', 6, (c, t) => {
  bg(c, t);
  drawRoom(rc, {});
  const s = typed(v10[12], t, 1.2);
  if (t > 1.0) drawDialogue(rc, 'You', s, { hintNext: false });
  placeRoom(c, fadeIn(t, 0, 0.6));
  kicker(c, '1 · PLAY  —  Episode 2: The Greenhouse', fadeIn(t, 0.2));
  caption(c, t, 0.6, 'Team 4 translated a Korean escape room into English.', 'Every puzzle depends on understanding one sentence precisely.');
});

// Line 14, the player reads it and lifts Pot B first, then Pot C.
const B = center('potB'), Cc = center('potC'), start = [640, 380];
seg('play', 13, (c, t) => {
  bg(c, t);
  let lifted = [], lift = null, toast = null;
  const tB = 6.0, tC = 9.6;
  if (t > tB) { lifted = ['potB']; if (t < tB + 0.45) lift = { id: 'potB', k: (t - tB) / 0.45 }; if (t < tB + 2.2) toast = 'Nothing under this pot.'; }
  if (t > tC) { lifted = ['potB', 'potC']; if (t < tC + 0.45) lift = { id: 'potC', k: (t - tC) / 0.45 }; }
  drawRoom(rc, { lifted, lift, hover: t > 4.8 && t < tB ? 'potB' : t > 8.6 && t < tC ? 'potC' : null });
  if (t < tC) drawDialogue(rc, "Grandma's note", typed(v10[14], t, 0.4, 28), { hintNext: false });
  else { drawDialogue(rc, 'Note under the pot', typed(v10[15], t, tC + 0.6, 30), { hintNext: false }); }
  drawToast(rc, toast);
  placeRoom(c);
  // pointer path
  let p = start;
  if (t < tB) p = [lerp(start[0], B[0], ease((t - 3.8) / 1.0)), lerp(start[1], B[1], ease((t - 3.8) / 1.0))];
  else if (t < tC) p = [lerp(B[0], Cc[0], ease((t - 8.0) / 1.0)), lerp(B[1], Cc[1], ease((t - 8.0) / 1.0))];
  else p = Cc;
  cursor(c, p[0], p[1], (t > tB && t < tB + 0.25) || (t > tC && t < tC + 0.25));
  kicker(c, '1 · PLAY  —  Team 4, version 1.0');
  if (t < 6.8) caption(c, t, 0.3, '“Look under the second big pot left from window.”', 'The original meant: the second-biggest pot on the left side.');
  else caption(c, t, 6.8, 'The game logs each player’s first move after every instruction.', 'This player lifted Pot B first: the second pot counting from the window.');
}, [['tick', 6.0], ['error', 6.15], ['tick', 9.6], ['ok', 9.7]]);

seg('report', 11, (c, t) => {
  bg(c, t);
  drawRoom(rc, {});
  rc.fillStyle = 'rgba(12,15,28,0.25)'; rc.fillRect(0, 0, RW, RH);
  const n = Math.min(5, Math.floor((t - 0.8) / 0.45) + 1);
  const plays = sample.plays['v1.0'].slice(0, Math.max(0, n));
  if (n > 0) drawMarkers(rc, { ...rep10, topDecoy: n >= 3 ? rep10.topDecoy : null }, plays);
  drawDialogue(rc, 'Line 14 · Team 4 · v1.0', v10[14], { hintNext: false });
  placeRoom(c);
  kicker(c, '2 · PLAYTEST REPORT');
  if (t < 5.2) caption(c, t, 0.5, '3 of 5 players lifted Pot B first.', 'Players of the Korean original never did.');
  else caption(c, t, 5.2, 'So the sentence is the problem, not the puzzle.', 'Line 14 is flagged. The report never shows the answer, only where meaning broke.');
}, [['tick', 0.8], ['tick', 1.25], ['tick', 1.7], ['tick', 2.15], ['tick', 2.6], ['error', 5.3]]);

seg('patch', 14, (c, t) => {
  bg(c, t);
  drawRoom(rc, {});
  let line;
  if (t < 1.2) line = v10[14];
  else if (t < 5.6) line = typed(LONG, t, 1.2, 36);
  else if (t < 6.4) line = LONG;
  else line = typed(FIX, t, 6.6, 26);
  const { overflow } = drawDialogue(rc, "Grandma's note", line, { overflowCheck: true, hintNext: false });
  if (overflow) { rc.fillStyle = C.coral; rc.font = F(700, 17); rc.fillText('Too long for the text box', BOX.x + BOX.w - 250, BOX.y - 14); }
  placeRoom(c);
  // checks panel
  const meas = (s) => { rc.font = F(500, 27); return rc.measureText(s.replace('{coins}', '12')).width; };
  const res = checkLine(lineById(14), line || ' ', { measure: meas, maxWidth: BOX.textW, maxLines: BOX.lines });
  const px = RX + 1440 - 470, py = RY + 30, a = fadeIn(t, 0.6);
  c.save(); c.globalAlpha = a; rr(c, px, py, 440, 212, 18); c.fillStyle = 'rgba(24,29,48,0.94)'; c.fill(); c.strokeStyle = 'rgba(255,255,255,0.15)'; c.stroke();
  text(c, 'PUBLISH CHECKS', px + 24, py + 40, F(700, 17), C.dim);
  const rows = [['fits', 'Fits the game’s text box'], ['placeholders', 'Keeps placeholders like {coins}'], ['script', 'No Korean left in the line']];
  rows.forEach(([id, label], i) => {
    const r = res.find((x) => x.id === id); const ok = id === 'script' ? !r : r ? r.ok : false;
    c.fillStyle = ok ? C.mint : C.coral; c.beginPath(); c.arc(px + 34, py + 82 + i * 44, 8, 0, Math.PI * 2); c.fill();
    text(c, label, px + 56, py + 91 + i * 44, F(500, 24), ok ? C.txt : '#ffb0b0');
  });
  c.restore();
  kicker(c, '3 · TRANSLATE & PATCH  —  the game’s real text box');
  if (t < 6.4) caption(c, t, 0.4, 'The team rewrites only that line.', 'Publishing waits until the line fits the box and keeps its placeholders.');
  else caption(c, t, 6.4, '“Second-biggest” is about size. “On the left side of” is about place.', 'Translator’s note: players read “second” as a position, so I made it about size.');
}, [['error', 4.6], ['ok', 12.6]]);

seg('retest', 7, (c, t) => {
  bg(c, t);
  drawRoom(rc, {});
  rc.fillStyle = 'rgba(12,15,28,0.25)'; rc.fillRect(0, 0, RW, RH);
  const n = Math.min(5, Math.floor((t - 0.6) / 0.35) + 1);
  if (n > 0) drawMarkers(rc, { ...rep11, topDecoy: null }, sample.plays['v1.1'].slice(0, n));
  drawDialogue(rc, 'Line 14 · Team 4 · v1.1', v11[14], { hintNext: false });
  placeRoom(c);
  kicker(c, '2 · PLAYTEST REPORT  —  version 1.1, five new players');
  caption(c, t, 0.5, 'Version 1.1: 5 of 5 new players went straight to the right pot.', 'No line is flagged. The fix came from the team, not from an answer key.');
}, [['tick', 0.6], ['tick', 0.95], ['tick', 1.3], ['tick', 1.65], ['tick', 2.0], ['ok', 2.4]]);

seg('class', 10, (c, t) => {
  bg(c, t);
  text(c, 'IN A REAL CLASS', 260, 230, F(700, 22), C.amber, 'left', fadeIn(t, 0.1));
  para(c, 'No accounts. No server. No names.', 260, 320, F(700, 62, 'InterDisplay'), C.txt, 1400, 76, fadeIn(t, 0.3));
  const steps = [
    ['1', 'Share a playtest link', 'The link carries the team’s translated lines.', C.blue],
    ['2', 'Each player gets a code', 'LK-4kq-cfi-1b0q0v-0', C.amber],
    ['3', 'Paste the codes into the report', 'Codes from another version are rejected.', C.mint],
  ];
  steps.forEach(([n, h, s, col], i) => {
    const a = fadeIn(t, 1.2 + i * 1.3), x = 260 + i * 480, y = 440 + (1 - a) * 30;
    c.save(); c.globalAlpha = a; rr(c, x, y, 440, 330, 26); c.fillStyle = C.panel; c.fill(); c.strokeStyle = 'rgba(255,255,255,0.1)'; c.stroke();
    c.fillStyle = col; c.beginPath(); c.arc(x + 60, y + 70, 30, 0, Math.PI * 2); c.fill();
    text(c, n, x + 60, y + 82, F(800, 32), C.ink, 'center');
    para(c, h, x + 36, y + 160, F(700, 34), C.txt, 380, 42);
    if (i === 1) { rr(c, x + 36, y + 220, 368, 64, 14); c.fillStyle = C.panel2; c.fill(); c.setLineDash([6, 6]); c.strokeStyle = 'rgba(255,184,64,0.7)'; c.stroke(); c.setLineDash([]); text(c, s, x + 220, y + 262, F(700, 27, 'monospace'), C.amber, 'center'); }
    else para(c, s, x + 36, y + 240, F(500, 26), C.mut, 380, 34);
    c.restore();
  });
  text(c, 'The code holds only the first object each player touched and how long it took.', 260, 900, F(500, 28), C.mut, 'left', fadeIn(t, 5.5));
});

seg('teacher', 8, (c, t) => {
  bg(c, t);
  // teacher chart drawn like the demo's Teacher tab
  const g = rc.createLinearGradient(0, 0, 0, RH); g.addColorStop(0, '#1b2034'); g.addColorStop(1, '#121626'); rc.fillStyle = g; rc.fillRect(0, 0, RW, RH);
  rc.fillStyle = C.dim; rc.font = F(700, 14); rc.fillText('CLASS 2-3 · ALL 8 TEAMS · FIRST VERSIONS (SAMPLE DATA)', 70, 78);
  rc.fillStyle = C.txt; rc.font = F(800, 36); rc.fillText('Where players went the wrong way first', 70, 124);
  const rows = [['LOCATION', 17, C.blue], ['COMPARISON', 13, C.amber], ['ORDER', 9, C.violet], ['CONDITION', 6, C.mint], ['NEGATION', 2, '#a3abc2']];
  rows.forEach(([tag, n, col], i) => {
    const y = 180 + i * 80, x0 = 330, bw = 780, k = eout((t - 0.5 - i * 0.25) / 0.9);
    rc.fillStyle = C.txt; rc.font = F(700, 22); rc.fillText(TAG_INFO[tag].label, 70, y + 22);
    rc.fillStyle = C.mut; rc.font = F(500, 16); rc.fillText(TAG_INFO[tag].example, 70, y + 46);
    rc.fillStyle = 'rgba(255,255,255,0.06)'; rr(rc, x0, y + 4, bw, 30, 15); rc.fill();
    rc.fillStyle = col; rr(rc, x0, y + 4, Math.max(30, bw * n / 17 * k), 30, 15); rc.fill();
    rc.fillStyle = C.txt; rc.font = F(800, 24); rc.fillText(String(Math.round(n * k)), x0 + bw + 22, y + 28);
  });
  placeRoom(c);
  kicker(c, '4 · TEACHER VIEW');
  caption(c, t, 0.4, 'The teacher sees which kinds of sentences broke across the class.', 'Location lines broke most, so that is the next grammar lesson.');
});

seg('trust', 9, (c, t) => {
  bg(c, t);
  text(c, '5 · CAN YOU TRUST A FLAG?', 260, 230, F(700, 22), C.amber, 'left', fadeIn(t, 0.1));
  para(c, 'Tested on 4,000 simulated classes.', 260, 320, F(700, 58, 'InterDisplay'), C.txt, 1400, 72, fadeIn(t, 0.3));
  text(c, '5 playtesters, one mistranslated line that misleads 60% of readers. Made-up players, not real learners.', 260, 385, F(500, 28), C.mut, 'left', fadeIn(t, 0.8));
  const rows = [['Loc & Key: same wrong object, compared with the original', SIM['FLAGGED (Loc & Key rule)']],
    ['Same threshold, no comparison with the original', SIM['No comparison with the original']],
    ['Any wrong first move', SIM['Any wrong first move']]];
  text(c, 'finds the broken line', 1060, 470, F(600, 22), C.mint, 'left', fadeIn(t, 1.2));
  text(c, 'flags a line that was fine', 1420, 470, F(600, 22), C.coral, 'left', fadeIn(t, 1.2));
  rows.forEach(([name, v], i) => {
    const y = 520 + i * 120, a = fadeIn(t, 1.3 + i * 0.6), k = eout((t - 1.5 - i * 0.6) / 1.0);
    c.save(); c.globalAlpha = a;
    if (i === 0) { rr(c, 230, y - 22, 1540, 100, 18); c.fillStyle = C.panel2; c.fill(); }
    para(c, name, 260, y + 26, F(i === 0 ? 700 : 500, 28), i === 0 ? C.txt : C.mut, 760, 36);
    for (const [x0, val, col] of [[1060, v.found, C.mint], [1420, v.falseFlag, C.coral]]) {
      c.fillStyle = 'rgba(255,255,255,0.06)'; rr(c, x0, y + 4, 240, 30, 15); c.fill();
      c.fillStyle = col; rr(c, x0, y + 4, Math.max(30, 240 * val * k), 30, 15); c.fill();
      text(c, `${Math.round(val * 100 * k)}%`, x0 + 256, y + 30, F(800, 28), C.txt, 'left');
    }
    c.restore();
  });
  text(c, 'Comparing with players of the original keeps hard puzzles from being blamed on the translation.', 260, 930, F(600, 30), C.txt, 'left', fadeIn(t, 4.2));
}, [['tick', 1.6], ['tick', 2.2], ['tick', 2.8]]);

seg('end', 7, (c, t) => {
  bg(c, t);
  text(c, 'No AI grades the language.', W / 2, 420, F(800, 76, 'InterDisplay'), C.txt, 'center', fadeIn(t, 0.2));
  text(c, 'A sentence works when the people who read it do the right thing.', W / 2, 500, F(500, 38), C.mut, 'center', fadeIn(t, 0.9));
  c.save(); c.globalAlpha = fadeIn(t, 1.8); logo(c, W / 2 - 250, 700, 84); c.restore();
  text(c, 'Play it: dain0415k.github.io/loc-and-key', W / 2, 800, F(600, 34), C.amber, 'center', fadeIn(t, 2.3));
  text(c, 'Sample class data is made up. Built with plain JavaScript and canvas.', W / 2, 1000, F(500, 22), C.dim, 'center', fadeIn(t, 2.8));
});

// ---------- timeline ----------
const STARTS = []; let acc = 0;
SEGS.forEach((s, i) => { STARTS.push(acc); acc += s.dur - (i < SEGS.length - 1 ? XF : 0); });
const TOTAL = acc;
const frameCv = createCanvas(W, H), fc = frameCv.getContext('2d');
const tmpCv = createCanvas(W, H), tc = tmpCv.getContext('2d');
function frameAt(T) {
  let i = SEGS.length - 1; while (i > 0 && T < STARTS[i]) i--;
  fc.globalAlpha = 1; SEGS[i].fn(fc, T - STARTS[i]);
  if (i > 0 && T - STARTS[i] < XF) { // crossfade from the previous segment
    SEGS[i - 1].fn(tc, T - STARTS[i - 1]);
    fc.save(); fc.globalAlpha = 1 - ease((T - STARTS[i]) / XF); fc.drawImage(tmpCv, 0, 0); fc.restore();
  }
  // thin progress line
  fc.fillStyle = 'rgba(255,255,255,0.08)'; fc.fillRect(0, H - 6, W, 6);
  fc.fillStyle = C.amber; fc.fillRect(0, H - 6, W * T / TOTAL, 6);
  return frameCv;
}

if (process.argv[2] === 'preview') {
  const pv = path.join(OUT, 'preview'); fs.mkdirSync(pv, { recursive: true });
  for (const [name, t] of [['title', 3], ['problem', 6], ['setup', 4], ['play', 3], ['play', 6.3], ['play', 11], ['report', 4], ['report', 8], ['patch', 5], ['patch', 13], ['retest', 5], ['class', 8], ['teacher', 6], ['trust', 7], ['end', 5]]) {
    const i = SEGS.findIndex((s) => s.name === name);
    fs.writeFileSync(path.join(pv, `${name}_${t}.png`), await frameAt(STARTS[i] + t).encode('png'));
  }
  console.log('preview in', pv, 'total', TOTAL.toFixed(1), 's'); process.exit(0);
}

const events = [];
SEGS.forEach((s, i) => { if (i) events.push(['whoosh', STARTS[i] + XF / 2]); for (const [k, at] of s.marks) events.push([k, STARTS[i] + at]); });
fs.writeFileSync(path.join(OUT, 'events.json'), JSON.stringify({ total: TOTAL, events }));
execFileSync('python3', [path.join(HERE, 'soundtrack.py'), path.join(OUT, 'events.json'), path.join(OUT, 'music.wav')], { stdio: 'inherit' });
const outFile = path.join(HERE, 'loc-and-key-demo.mp4');
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-',
  '-i', path.join(OUT, 'music.wav'), '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', outFile], { stdio: ['pipe', 'inherit', 'inherit'] });
const N = Math.round(TOTAL * FPS);
for (let n = 0; n < N; n++) {
  const buf = frameAt(n / FPS).data();
  if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
}
ff.stdin.end();
await new Promise((r) => ff.on('close', r));
console.log('wrote', outFile, TOTAL.toFixed(1), 's');
