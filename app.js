// Wires the room, the game, the checks and the report into the four tabs of the demo.
import { EPISODE, TAG_INFO, lineById, actLines } from './episode.js';
import { checkLine, allPass, fillVars } from './checks.js';
import { newRun, click, next, confused, playerResult } from './game.js';
import { report, solvedClean, lineStats, FLAG_RULE } from './analytics.js';
import { W, H, BOX, DPR, hit, drawRoom, drawMarkers, drawDialogue, drawToast, measureWith, SHORT, NAMES } from './scene.js';
import { encodeVersion, decodeVersion, encodeResult, parseCodes, versionTag } from './share.js';
import sample from './sample.js';

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
canvas.width = W * DPR; canvas.height = H * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
const panel = document.getElementById('panel');
const hintEl = document.getElementById('stagehint');
const nextBtn = document.getElementById('nextBtn');
const confusedBtn = document.getElementById('confusedBtn');
const keysRow = document.getElementById('keys');
const objSel = document.getElementById('objSel');
const live = document.getElementById('live');
const tourEl = document.getElementById('tour');

const TAG_COL = { LOCATION: '#6096ff', COMPARISON: '#ffb840', ORDER: '#967eff', CONDITION: '#42d696', NEGATION: '#a3abc2', PLACEHOLDER: '#e0b84a', STORY: '#7d86a3' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const now = () => performance.now();
const pct = (x) => Math.round(x * 100);

// ---------- saved state (only what the visitor adds; the sample class is read-only) ----------
const KEY = 'lockey-demo-v1';
const fresh = () => ({ extraPlays: {}, yours: null, yourNotes: {}, draft: null, shared: {} });
let S;
try { S = { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { S = fresh(); }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode: keep in memory */ } };

function versions() {
  const v = [
    { id: 'v1.0', label: 'Team 4 · v1.0 (first try)', texts: sample.versions['v1.0'], team: 'Team 4' },
    { id: 'v1.1', label: 'Team 4 · v1.1 (after their patch)', texts: sample.versions['v1.1'], team: 'Team 4' },
  ];
  if (S.yours) v.push({ id: 'yours', label: 'Your patch', texts: S.yours.texts, team: 'Your team' });
  for (const [tag, sh] of Object.entries(S.shared || {})) v.push({ id: 'shared-' + tag, label: `${sh.team} \u00b7 shared with you`, texts: sh.texts, team: sh.team, shared: true });
  return v;
}
const version = (id) => versions().find((v) => v.id === id) || versions()[0];
const playsFor = (id) => [...(sample.plays[id] || []), ...(S.extraPlays[id] || [])];
const baseline = () => sample.plays.original;
const repFor = (id) => report(playsFor(id), baseline());

// ---------- UI state ----------
const UI = {
  tab: 'play',
  play: { version: 'v1.0', run: null, added: false, tester: false, shareLink: '' },
  report: { version: 'v1.0', lineId: 14 },
  tr: { lineId: 14 },
  hover: null, toast: null, toastTimer: null, anim: null, lastShown: null, tour: -1,
};

function toast(msg, ms = 2200) {
  UI.toast = msg; live.textContent = msg; clearTimeout(UI.toastTimer);
  UI.toastTimer = setTimeout(() => { UI.toast = null; draw(); }, ms);
  draw();
}

// ---------- tabs ----------
document.querySelectorAll('#tabs button').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));
function setTab(t) {
  UI.tab = t; UI.hover = null;
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
  render();
}
document.getElementById('reset').addEventListener('click', () => {
  S = fresh(); save(); UI.play.version = 'v1.0'; UI.report.version = 'v1.0'; startRun(); setTab('play'); toast('Demo reset');
});

function render() { renderPanel(); draw(); }

// ---------- canvas ----------
function draw() {
  ctx.clearRect(0, 0, W, H);
  if (UI.tab === 'play') drawPlay();
  else if (UI.tab === 'report') drawReport();
  else if (UI.tab === 'translate') drawTranslate();
  else drawTeacher();
  drawToast(ctx, UI.toast);
  updateBar();
}

function drawPlay() {
  const r = UI.play.run;
  drawRoom(ctx, { hour: r.hour, lifted: r.lifted, drawerOpen: r.drawerOpen, keyFound: r.keyFound, doorOpen: r.done, lift: UI.anim, hover: r.done ? null : UI.hover });
  if (r.shown !== null) {
    const l = lineById(r.shown); drawDialogue(ctx, l.speaker, r.texts[l.id] || '', { hintNext: !l.act });
    if (UI.lastShown !== r.shown) { UI.lastShown = r.shown; live.textContent = `${l.speaker}: ${fillVars(r.texts[l.id] || '', EPISODE.vars)}`; }
  } else UI.lastShown = null;
  if (r.done) banner('You escaped the greenhouse', UI.play.tester ? 'Your result code is on the right.' : 'Your first moves are on the right.');
}

function drawReport() {
  const id = UI.report.version, rep = repFor(id).find((x) => x.lineId === UI.report.lineId);
  drawRoom(ctx, {});
  ctx.fillStyle = 'rgba(12,15,28,0.25)'; ctx.fillRect(0, 0, W, H);
  drawMarkers(ctx, rep, playsFor(id));
  const l = lineById(UI.report.lineId);
  drawDialogue(ctx, `Line ${l.id} · ${version(id).label}`, version(id).texts[l.id] || '', { hintNext: false });
}

function drawTranslate() {
  drawRoom(ctx, {});
  const l = lineById(UI.tr.lineId);
  const { overflow } = drawDialogue(ctx, l.speaker, draftText(l.id), { overflowCheck: true, hintNext: false });
  if (overflow) { ctx.fillStyle = '#f46060'; ctx.font = '700 15px Inter, system-ui, sans-serif'; ctx.fillText('Too long for the text box', BOX.x + BOX.w - 230, BOX.y - 12); }
}

function banner(title, sub) {
  ctx.fillStyle = 'rgba(12,15,28,0.5)'; ctx.fillRect(0, 0, W, 470);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb840'; ctx.font = '800 50px Inter, system-ui, sans-serif'; ctx.fillText(title, W / 2, H / 2 - 10);
  ctx.fillStyle = '#eef1f8'; ctx.font = '500 22px Inter, system-ui, sans-serif'; ctx.fillText(sub, W / 2, H / 2 + 34);
  ctx.textAlign = 'left';
}

// Teacher chart: wrong first moves by kind of sentence, across the class.
function classTagTotals() {
  const t = { LOCATION: 0, COMPARISON: 0, ORDER: 0, CONDITION: 0, NEGATION: 0 };
  for (const team of sample.otherTeams) for (const k in t) t[k] += team.v10[k] || 0;
  for (const r of repFor('v1.0')) for (const tag of r.tags) if (tag in t) t[tag] += r.decoyN;
  return t;
}
function drawTeacher() {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1b2034'); g.addColorStop(1, '#121626');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#666f8c'; ctx.font = '700 14px Inter, system-ui, sans-serif'; ctx.fillText('CLASS 2-3 · ALL 8 TEAMS · FIRST VERSIONS', 70, 78);
  ctx.fillStyle = '#eef1f8'; ctx.font = '800 36px Inter, system-ui, sans-serif'; ctx.fillText('Where players went the wrong way first', 70, 124);
  const t = classTagTotals(), max = Math.max(...Object.values(t), 1);
  const rows = Object.entries(t).sort((a, b) => b[1] - a[1]);
  rows.forEach(([tag, n], i) => {
    const y = 180 + i * 80, x0 = 330, bw = 780;
    ctx.fillStyle = '#eef1f8'; ctx.font = '700 22px Inter, system-ui, sans-serif'; ctx.fillText(TAG_INFO[tag].label, 70, y + 22);
    ctx.fillStyle = '#929bb6'; ctx.font = '500 16px Inter, system-ui, sans-serif'; ctx.fillText(TAG_INFO[tag].example, 70, y + 46);
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.beginPath(); ctx.roundRect(x0, y + 4, bw, 30, 15); ctx.fill();
    ctx.fillStyle = TAG_COL[tag]; ctx.beginPath(); ctx.roundRect(x0, y + 4, Math.max(30, bw * n / max), 30, 15); ctx.fill();
    ctx.fillStyle = '#eef1f8'; ctx.font = '800 24px Inter, system-ui, sans-serif'; ctx.fillText(String(n), x0 + bw + 22, y + 28);
  });
  ctx.fillStyle = '#666f8c'; ctx.font = '500 15px Inter, system-ui, sans-serif';
  ctx.fillText('Each count is one player whose first move after a line was wrong. A line with two kinds counts for both.', 70, H - 30);
}

// ---------- the bar under the canvas ----------
function updateBar() {
  const show = UI.tab === 'play';
  nextBtn.style.display = confusedBtn.style.display = keysRow.style.display = show ? '' : 'none';
  if (!show) {
    hintEl.textContent = { report: 'Numbered dots: each player\u2019s first move after the line. Green ring: what the line asks for. Red ring: the most common wrong move.',
      translate: 'The text box on the left is the game\u2019s real one. It turns red if your line does not fit.',
      teacher: 'Counts come from what players did, not from grading the English.' }[UI.tab];
    return;
  }
  const r = UI.play.run, l = r.shown !== null ? lineById(r.shown) : null;
  if (r.done) { hintEl.textContent = version(UI.play.version).shared ? 'Done. Send your result code to the team.' : 'Done. Add your play to the report, or play again.'; nextBtn.disabled = true; confusedBtn.disabled = true; return; }
  nextBtn.disabled = false;
  if (l && !l.act) { hintEl.textContent = 'Click the room or press Next to keep reading.'; nextBtn.textContent = 'Next line \u25b8'; }
  else if (l && l.act) { hintEl.textContent = 'Do what the line says: click an object in the room.'; nextBtn.textContent = 'Hide line'; }
  else { hintEl.textContent = 'Line hidden. Click objects in the room, or show the line again.'; nextBtn.textContent = 'Show line again'; }
  confusedBtn.disabled = !r.activeLine;
  const marked = r.activeLine && r.log.confused.includes(r.activeLine.id);
  confusedBtn.classList.toggle('on', !!marked);
  confusedBtn.textContent = marked ? 'Marked as confusing' : 'This line confused me';
}

nextBtn.addEventListener('click', () => {
  const r = UI.play.run; if (r.done) return;
  if (r.shown === null && r.activeLine) { r.shown = r.activeLine.id; draw(); return; }
  next(r, now()); afterStep();
});
confusedBtn.addEventListener('click', () => {
  const r = UI.play.run; if (!r.activeLine || r.done) return;
  confused(r); toast('Noted. The report counts this line as confusing.'); renderPanel();
});

function canvasPoint(e) {
  const b = canvas.getBoundingClientRect();
  return [(e.clientX - b.left) * W / b.width, (e.clientY - b.top) * H / b.height];
}
canvas.addEventListener('mousemove', (e) => {
  if (UI.tab !== 'play') return;
  const [x, y] = canvasPoint(e), r = UI.play.run;
  const inBox = r.shown !== null && y >= BOX.y;
  const h = inBox ? null : hit(x, y);
  canvas.style.cursor = h || (r.shown !== null && !lineById(r.shown).act) ? 'pointer' : 'default';
  if (h !== UI.hover) { UI.hover = h; draw(); }
});
canvas.addEventListener('mouseleave', () => { if (UI.hover) { UI.hover = null; draw(); } });
canvas.addEventListener('click', (e) => {
  if (UI.tab !== 'play') return;
  const r = UI.play.run; if (r.done) return;
  const [x, y] = canvasPoint(e);
  if (r.shown !== null && !lineById(r.shown).act) { next(r, now()); afterStep(); return; }
  if (r.shown !== null && y >= BOX.y) return; // clicks on the text box itself do nothing
  const obj = hit(x, y); if (obj) actOn(obj);
});
function actOn(obj) {
  const r = UI.play.run; if (r.done) return;
  if (r.shown !== null && !lineById(r.shown).act) return;
  if (obj.startsWith('pot') && r.stage === 'pots') animateLift(obj);
  click(r, obj, now());
  if (r.message) toast(r.message); else { UI.toast = null; }
  afterStep();
}
function animateLift(id) {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const t0 = now();
  const step = () => { const k = (now() - t0) / 450; UI.anim = k >= 1 ? null : { id, k }; draw(); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
for (const id of ['potA', 'potB', 'potC', 'potD', 'potE', 'clock', 'dial', 'bookRed', 'bookBlue', 'door', 'can']) objSel.add(new Option(NAMES[id], id));
document.getElementById('useBtn').addEventListener('click', () => { if (UI.tab === 'play') actOn(objSel.value); });
document.addEventListener('keydown', (e) => {
  if (UI.tab !== 'play' || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'n' || e.key === 'N') { e.preventDefault(); nextBtn.click(); }
});
function afterStep() { renderPanel(); draw(); }

function startRun() {
  UI.play.run = newRun(version(UI.play.version).texts, now());
  UI.play.added = false; UI.play.shareLink = '';
}

// A playtest link: #play=<the team's version>. The visitor becomes a playtester for that team.
let lastHash = '';
function readHash() {
  if (location.hash === lastHash) return false;
  lastHash = location.hash;
  const m = location.hash.match(/^#play=([A-Za-z0-9_-]+)$/);
  if (!m) return false;
  const d = decodeVersion(m[1]);
  if (!d) { setTimeout(() => toast('This playtest link is broken. Ask the team to copy it again.', 4000)); return false; }
  const tag = versionTag(d.texts);
  (S.shared ||= {})[tag] = d; save();
  UI.play.version = 'shared-' + tag; UI.play.tester = true;
  return true;
}
window.addEventListener('hashchange', () => { if (readHash()) { startRun(); setTab('play'); } });
function shareLinkFor(v) { return location.origin + location.pathname + '#play=' + encodeVersion(v.team || 'Team', v.texts); }
async function copyText(text, okMsg) {
  try { await navigator.clipboard.writeText(text); toast(okMsg); } catch { toast('Select the text and copy it yourself.'); }
}

// ---------- panels ----------
function chips(tags) {
  return `<div class="chips">${tags.map((t) => `<span class="chip" style="color:${TAG_COL[t]};background:${TAG_COL[t]}22">${esc(TAG_INFO[t].label)}</span>`).join('')}</div>`;
}
function versionSelect(id, cur, list = versions()) {
  return `<select id="${id}">${list.map((v) => `<option value="${v.id}" ${v.id === cur ? 'selected' : ''}>${esc(v.label)}</option>`).join('')}</select>`;
}

function renderPanel() {
  if (UI.tab === 'play') panelPlay();
  else if (UI.tab === 'report') panelReport();
  else if (UI.tab === 'translate') panelTranslate();
  else panelTeacher();
}

function panelPlay() {
  const r = UI.play.run, vid = UI.play.version, v = version(vid), tester = !!v.shared;
  let h = tester
    ? `<h2>Playtest for ${esc(v.team)}</h2>
  <p class="muted">${esc(v.team)} translated this room from Korean into English and wants to know if their sentences work. Read each line and do what it says. When you escape, you get a short code to send back to them.</p>`
    : `<h2>Play the room</h2>
  <p class="muted">You are a playtester. A team of English learners translated this room from Korean. Read each line and do what it says. Your first click after each instruction is what the team will see.</p>`;
  h += `<h3>Version</h3>${versionSelect('playVer', vid)}`;
  if (!r.done) {
    h += `<h3>Instructions read so far</h3><table class="mine">${actLines().map((l) => {
      const f = r.log.first[l.id];
      const state = f ? 'first move logged' : (r.activeLine?.id === l.id ? 'reading now' : 'not yet');
      return `<tr><td>Line ${l.id}</td><td style="text-align:right" class="muted">${state}</td></tr>`;
    }).join('')}</table>
    <p class="muted" style="margin-top:12px">If a line makes no sense to you, press <b>This line confused me</b>. Lines that confuse two or more players get a check mark in the report.</p>
    <div class="row"><button class="ghost" id="restart">Start over</button></div>`;
  } else {
    h += `<h3>Your first moves</h3><table class="mine">${actLines().map((l) => {
      const f = r.log.first[l.id]; const okk = f && f.obj === l.target;
      return `<tr><td><b>Line ${l.id}</b><div class="muted">${esc(r.texts[l.id])}</div></td><td style="text-align:right;white-space:nowrap">${f ? `<span class="${okk ? 'ok' : 'no'}">${esc(SHORT[f.obj])}</span><div class="muted">${f.dt}s</div>` : '\u2013'}</td></tr>`;
    }).join('')}</table>
    <p class="muted" style="margin-top:10px">Wrong first moves are not your mistake. They show the team which sentence to fix.</p>`;
    if (tester) {
      const code = encodeResult(r.texts, r);
      h += `<h3>Your result code</h3><div class="code" id="codeOut">${esc(code)}</div>
      <p class="muted">Send this code to ${esc(v.team)}. It holds only what you clicked first after each instruction and how long that took. No name, nothing else.</p>
      <div class="row"><button class="primary" id="copyCode">Copy code</button><button class="ghost" id="restart">Play again</button></div>`;
    } else {
      h += `<div class="row">${UI.play.added ? '<button class="primary" id="seeReport">See the report</button>' : '<button class="primary" id="addPlay">Add my play to the report</button>'}<button class="ghost" id="restart">Play again</button></div>`;
    }
  }
  if (!tester) {
    h += `<h3>Playtest with a real class</h3>
    <p class="muted">Send classmates a link to this version. Each one plays on their own device and gets a short result code. Paste the codes into the report. No accounts and no server.</p>
    <div class="row"><button class="ghost" id="shareBtn">Copy playtest link</button></div>
    ${UI.play.shareLink ? `<input class="linkbox" id="shareOut" readonly value="${esc(UI.play.shareLink)}" aria-label="Playtest link">` : ''}`;
  }
  panel.innerHTML = h;
  panel.querySelector('#playVer').onchange = (e) => { UI.play.version = e.target.value; UI.play.tester = !!version(e.target.value).shared; startRun(); render(); };
  panel.querySelector('#restart').onclick = () => { startRun(); render(); };
  const add = panel.querySelector('#addPlay');
  if (add) add.onclick = () => {
    const mine = (S.extraPlays[vid] ||= []);
    mine.push(playerResult(r, vid, `You ${mine.length + 1}`)); save();
    UI.play.added = true; UI.report.version = vid; toast('Added. You are the last numbered dot.'); renderPanel();
  };
  const see = panel.querySelector('#seeReport');
  if (see) see.onclick = () => { UI.report.version = vid; setTab('report'); };
  const cc = panel.querySelector('#copyCode');
  if (cc) cc.onclick = () => copyText(panel.querySelector('#codeOut').textContent, 'Code copied');
  const sb = panel.querySelector('#shareBtn');
  if (sb) sb.onclick = () => { UI.play.shareLink = shareLinkFor(v); renderPanel(); panel.querySelector('#shareOut')?.select(); copyText(UI.play.shareLink, 'Playtest link copied'); };
}

function panelReport() {
  const vid = UI.report.version, plays = playsFor(vid), rep = repFor(vid);
  const flagged = rep.filter((x) => x.flagged).length;
  const clean = solvedClean(plays);
  let h = `<h2>Playtest report</h2>
  <p class="muted">What players did right after reading each instruction. Nobody grades the English.</p>
  <h3>Version</h3>${versionSelect('repVer', vid)}
  <div class="kpis"><div class="kpi"><div class="v">${plays.length}</div><div class="l">players</div></div>
  <div class="kpi"><div class="v" style="color:${flagged ? 'var(--coral)' : 'var(--mint)'}">${flagged}</div><div class="l">lines flagged</div></div>
  <div class="kpi"><div class="v">${clean}<span class="muted" style="font-size:15px"> / ${plays.length}</span></div><div class="l">solved with no wrong first move</div></div></div>`;
  for (const x of rep) {
    const l = lineById(x.lineId), b = x.baseline;
    const badge = x.n < FLAG_RULE.minPlayers ? `<span class="flag warn">NEEDS ${FLAG_RULE.minPlayers} PLAYERS</span>` : x.flagged ? '<span class="flag">FLAGGED</span>' : x.check ? '<span class="flag warn">CHECK</span>' : '<span class="flag ok">WORKS</span>';
    const col = x.flagged ? 'var(--coral)' : 'var(--mint)';
    h += `<div class="card ${x.flagged ? 'flagged' : ''} ${x.lineId === UI.report.lineId ? 'sel' : ''}" data-line="${x.lineId}">
      <div class="head"><b>Line ${x.lineId}</b>${badge}</div>${chips(l.tags)}
      <div class="quote">\u201c${esc(version(vid).texts[x.lineId])}\u201d</div>
      <div class="barrow"><span>This version</span><div class="bar"><i style="width:${pct(x.decoyShare)}%;background:${col}"></i></div><span>${x.decoyN} of ${x.n} wrong</span></div>
      <div class="barrow"><span>Original</span><div class="bar"><i style="width:${pct(b.decoyShare)}%;background:#7d86a3"></i></div><span>${b.decoyN} of ${b.n} wrong</span></div>
      ${x.topDecoy ? `<p class="muted" style="margin-top:6px">Most common wrong move: <b style="color:var(--txt)">${esc(SHORT[x.topDecoy.obj])}</b>. Those players ${esc(x.topDecoy.meaning)}.</p>` : ''}
      <p class="muted">Median time to first move ${x.medianTime ?? '\u2013'}s (original ${b.medianTime}s)${x.confusedN ? ` \u00b7 ${x.confusedN} marked it confusing` : ''}</p>
      ${x.hint ? `<div class="hint">${esc(x.hint)}</div>` : ''}
      ${x.flagged || x.check ? `<div class="row"><button class="primary fix" data-line="${x.lineId}">Fix this line</button></div>` : ''}
    </div>`;
  }
  h += `<h3>Add playtest codes</h3>
  <p class="muted">Paste the result codes your playtesters sent you, one per line. Codes from another version are left out.</p>
  <textarea id="codes" placeholder="LK-…" aria-label="Playtest codes"></textarea>
  <div class="row"><button class="ghost" id="addCodes">Add codes</button><span class="muted" id="codeMsg"></span></div>
  <details><summary>How a line gets flagged</summary><p class="muted"><b>Flagged:</b> at least ${FLAG_RULE.minPlayers} players read it, at least ${pct(FLAG_RULE.minShare)}% of them went to the <i>same</i> wrong object first, and that is at least ${pct(FLAG_RULE.minLift)} points more than players of the Korean original did. <b>Check:</b> the wrong first moves are spread over several objects but still well above the original, or ${FLAG_RULE.confusedN} players pressed “This line confused me”.</p></details>
  <details><summary>How much can you trust a flag?</summary><p class="muted">We tested the rule on 4,000 simulated classes per setting (made-up players, not real learners). With 5 playtesters and a translation that misleads 60% of readers, the broken line was flagged 78% of the time, and a line that was translated fine was flagged 9% of the time. Without the comparison with the original, a fine line was flagged 33% of the time. So a flag means “look here first”, and the retest of version 1.1 confirms the fix. With 6 or more playtesters, false flags drop to about 5%.</p></details>`;
  panel.innerHTML = h;
  panel.querySelector('#repVer').onchange = (e) => { UI.report.version = e.target.value; render(); };
  panel.querySelector('#addCodes').onclick = () => {
    const res = parseCodes(panel.querySelector('#codes').value, version(vid).texts);
    const list = (S.extraPlays[vid] ||= []); const seen = new Set(list.map((p) => p.code).filter(Boolean));
    let added = 0;
    for (const c of res.ok) { if (seen.has(c.code)) continue; seen.add(c.code); list.push({ player: `Code ${list.length + 1}`, code: c.code, first: c.first, confused: c.confused }); added++; }
    save();
    const parts = [`Added ${added}.`];
    if (res.ok.length - added) parts.push(`${res.ok.length - added} already in.`);
    if (res.wrongVersion.length) parts.push(`${res.wrongVersion.length} from another version.`);
    if (res.bad.length) parts.push(`${res.bad.length} not a code.`);
    render(); panel.querySelector('#codeMsg').textContent = parts.join(' ');
  };
  panel.querySelectorAll('.card').forEach((c) => c.addEventListener('click', () => { UI.report.lineId = +c.dataset.line; render(); }));
  panel.querySelectorAll('.fix').forEach((b) => b.addEventListener('click', (e) => {
    e.stopPropagation(); ensureDraft(vid); UI.tr.lineId = +b.dataset.line; setTab('translate');
  }));
}

// ---------- translate & patch ----------
function ensureDraft(from = 'v1.0') {
  from = version(from).id;
  if (S.draft && S.draft.from === from && version(from).id === from) return;
  S.draft = { from, texts: { ...version(from).texts }, notes: {} }; save();
}
const draftText = (id) => { ensureDraft(S.draft?.from || 'v1.0'); return S.draft.texts[id] ?? ''; };
const measureFilled = () => { const m = measureWith(ctx); return (s) => m(fillVars(s, EPISODE.vars)); };
const checksFor = (id, text) => checkLine(lineById(id), text, { measure: measureFilled(), maxWidth: BOX.textW, maxLines: BOX.lines });

function wordDiff(a, b) {
  const A = a.split(/\s+/).filter(Boolean), B = b.split(/\s+/).filter(Boolean);
  const dp = Array.from({ length: A.length + 1 }, () => new Array(B.length + 1).fill(0));
  for (let i = A.length - 1; i >= 0; i--) for (let j = B.length - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out = []; let i = 0, j = 0;
  while (i < A.length && j < B.length) {
    if (A[i] === B[j]) { out.push(esc(A[i])); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) out.push(`<del>${esc(A[i++])}</del>`);
    else out.push(`<ins>${esc(B[j++])}</ins>`);
  }
  while (i < A.length) out.push(`<del>${esc(A[i++])}</del>`);
  while (j < B.length) out.push(`<ins>${esc(B[j++])}</ins>`);
  return out.join(' ');
}

function panelTranslate() {
  ensureDraft(S.draft?.from || 'v1.0');
  const d = S.draft, from = version(d.from), rep = repFor(d.from);
  const l = lineById(UI.tr.lineId), x = rep.find((r) => r.lineId === l.id);
  const changed = EPISODE.lines.filter((ln) => (d.texts[ln.id] || '').trim() !== (from.texts[ln.id] || '').trim());
  const bases = versions().filter((v) => v.id !== 'yours' || S.yours);
  let h = `<h2>Translate &amp; patch</h2>
  <p class="muted">You are on Team 4. Rewrite the lines the playtest flagged. The room on the left shows your line in the game\u2019s own text box.</p>
  <h3>Start from</h3>${versionSelect('fromVer', d.from, bases)}
  <ul class="lines">${EPISODE.lines.map((ln) => {
    const ok = allPass(checksFor(ln.id, d.texts[ln.id])), rr = rep.find((r) => r.lineId === ln.id);
    const edited = changed.includes(ln);
    const badge = edited ? '<span class="flag edit">EDITED</span>' : rr?.flagged ? '<span class="flag">FLAGGED</span>' : '';
    return `<li data-line="${ln.id}" class="${ln.id === l.id ? 'sel' : ''}"><span class="dot ${ok ? '' : 'bad'}"></span><span class="n">${ln.id}</span><span class="t">${esc(fillVars(d.texts[ln.id] || '', {}))}</span>${badge}</li>`;
  }).join('')}</ul>
  <h3>Korean original \u00b7 line ${l.id}</h3><div class="src" lang="ko">${esc(l.src)}</div>${chips(l.tags)}
  <p class="muted">${l.act ? `This line has to make clear: <b style="color:var(--txt)">${esc(l.must)}</b>` : l.tags.includes('PLACEHOLDER') ? 'Keep <b style="color:var(--txt)">{coins}</b>. The game puts the number there.' : 'Story line. No puzzle depends on it, so tone matters most.'}</p>
  ${x?.flagged ? `<div class="hint">${x.decoyN} of ${x.n} players went to <b>${esc(SHORT[x.topDecoy.obj])}</b> first. They ${esc(x.topDecoy.meaning)}.</div>` : ''}
  <h3>Your line</h3><textarea class="main" id="lineText" spellcheck="true">${esc(d.texts[l.id])}</textarea>
  <div class="prev">In ${esc(from.label)}: ${esc(from.texts[l.id])}</div>
  <div id="diffBox" class="diff" style="margin-top:6px"></div>
  <ul class="checks" id="checkList"></ul>
  <h3>Translator\u2019s note (optional)</h3><textarea id="noteText" placeholder="Why I changed it, in a sentence">${esc(d.notes[l.id] || '')}</textarea>
  <details><summary>Show the teacher\u2019s model line</summary><p class="muted" style="color:var(--txt)">${esc(sample.reference[l.id])}</p></details>
  <h3>Publish</h3><p class="muted" id="pubState"></p>
  <div class="row"><button class="primary" id="publish">Publish as your patch</button><button class="ghost" id="undoLine">Undo this line</button></div>`;
  panel.innerHTML = h;
  const ta = panel.querySelector('#lineText');
  const refresh = () => {
    const r2 = checksFor(l.id, d.texts[l.id]);
    panel.querySelector('#checkList').innerHTML = r2.map((c) => `<li class="${c.ok ? '' : 'bad'}">${esc(c.text)}</li>`).join('');
    const a = from.texts[l.id] || '', b = d.texts[l.id] || '';
    panel.querySelector('#diffBox').innerHTML = a.trim() === b.trim() ? '' : wordDiff(a, b);
    const ch = EPISODE.lines.filter((ln) => (d.texts[ln.id] || '').trim() !== (from.texts[ln.id] || '').trim());
    const ok = EPISODE.lines.every((ln) => allPass(checksFor(ln.id, d.texts[ln.id])));
    const pub = panel.querySelector('#publish');
    pub.disabled = !ch.length || !ok;
    panel.querySelector('#pubState').textContent = !ch.length ? 'Change at least one line to publish.' : !ok ? `${ch.length} line${ch.length > 1 ? 's' : ''} changed. Fix the red checks first.` : `${ch.length} line${ch.length > 1 ? 's' : ''} changed and every check passes.`;
    const li = panel.querySelector(`.lines li[data-line="${l.id}"]`);
    li.querySelector('.dot').classList.toggle('bad', !allPass(r2));
    li.querySelector('.t').textContent = b;
    draw();
  };
  ta.addEventListener('input', () => { d.texts[l.id] = ta.value.replace(/\n/g, ' '); save(); refresh(); });
  panel.querySelector('#noteText').addEventListener('input', (e) => { d.notes[l.id] = e.target.value; save(); });
  panel.querySelectorAll('.lines li').forEach((li) => li.addEventListener('click', () => { UI.tr.lineId = +li.dataset.line; render(); }));
  panel.querySelector('#fromVer').onchange = (e) => { S.draft = null; ensureDraft(e.target.value); render(); };
  panel.querySelector('#undoLine').onclick = () => { d.texts[l.id] = from.texts[l.id]; save(); render(); };
  panel.querySelector('#publish').onclick = () => {
    S.yours = { from: d.from, texts: { ...d.texts }, at: new Date().toISOString() }; S.yourNotes = { ...d.notes };
    S.extraPlays.yours = []; save();
    UI.play.version = 'yours'; startRun(); setTab('play'); toast('Published. Play your patch to test it.', 3000);
  };
  refresh();
}

function panelTeacher() {
  const t = classTagTotals(), top = Object.entries(t).sort((a, b) => b[1] - a[1])[0];
  const team4 = { v10: repFor('v1.0').filter((x) => x.flagged).length, v11: repFor('v1.1').filter((x) => x.flagged).length };
  const teams = [...sample.otherTeams.map((x) => ({ team: x.team, a: x.flags10, b: x.flags11 })), { team: 'Team 4', a: team4.v10, b: team4.v11 }].sort((a, b) => a.team.localeCompare(b.team));
  const sumA = teams.reduce((s, x) => s + x.a, 0), sumB = teams.reduce((s, x) => s + x.b, 0);
  const lessonTip = { LOCATION: '\u201cleft of\u201d, \u201cnext to\u201d and \u201ccounting from\u201d', COMPARISON: '\u201csecond-biggest\u201d against \u201csecond\u201d', ORDER: '\u201cafter\u201d, \u201cbefore\u201d and \u201cthen\u201d', CONDITION: '\u201conly if\u201d and \u201conly after\u201d', NEGATION: '\u201cnot the one\u201d' }[top[0]];
  let h = `<h2>Teacher view</h2><p class="muted">${esc(sample.class)} \u00b7 8 teams \u00b7 made-up sample data</p>
  <div class="kpis"><div class="kpi"><div class="v" style="color:var(--coral)">${sumA}</div><div class="l">lines flagged in first versions</div></div>
  <div class="kpi"><div class="v" style="color:var(--mint)">${sumB}</div><div class="l">still flagged after one patch</div></div>
  <div class="kpi"><div class="v">${pct(1 - sumB / Math.max(sumA, 1))}%</div><div class="l">of flags fixed</div></div></div>
  <h3>Next lesson</h3><div class="lesson">Lines about <b>${esc(TAG_INFO[top[0]].label.toLowerCase())}</b> drew ${top[1]} wrong first moves, more than any other kind. A short lesson on ${lessonTip} would help most teams.</div>
  <h3>Teams</h3><table class="mine"><tr><td class="muted">Team</td><td class="muted" style="text-align:right">First version</td><td class="muted" style="text-align:right">After patch</td></tr>
  ${teams.map((x) => `<tr><td>${esc(x.team)}</td><td style="text-align:right">${x.a} flagged</td><td style="text-align:right" class="${x.b ? 'no' : 'ok'}">${x.b} flagged</td></tr>`).join('')}</table>
  <h3>Team 4 version history</h3><table class="mine">
  <tr><td><b>v1.0</b></td><td>${team4.v10} lines flagged \u00b7 ${solvedClean(playsFor('v1.0'))} of ${playsFor('v1.0').length} solved cleanly</td></tr>
  <tr><td><b>v1.1</b></td><td>${team4.v11} lines flagged \u00b7 ${solvedClean(playsFor('v1.1'))} of ${playsFor('v1.1').length} solved cleanly</td></tr>
  ${Object.entries(sample.notes['v1.1']).map(([id, n]) => `<tr><td class="muted">Line ${id}</td><td class="muted">${esc(n)}</td></tr>`).join('')}
  ${S.yours ? `<tr><td><b>Yours</b></td><td>${repFor('yours').filter((x) => x.flagged).length} lines flagged \u00b7 ${playsFor('yours').length} plays so far</td></tr>` : ''}</table>
  <h3>Run it in class</h3>
  <ol class="plan">
    <li><b>Lesson 1, translate.</b> Teams of three localize the room. Publishing waits until every line fits the box and keeps its placeholders.</li>
    <li><b>Lesson 2, playtest.</b> Teams swap playtest links with a partner class. Each player sends back a result code.</li>
    <li><b>Lesson 3, patch.</b> Teams paste the codes, read the flagged lines, write v1.1 with a translator\u2019s note, and test again.</li>
  </ol>
  <p class="muted">Two weeks later, a transfer task: each student writes directions to a hidden object in a picture and a partner follows them. The <a href="https://github.com/dain0415k/loc-and-key/blob/main/TEACHER-GUIDE.md" target="_blank" rel="noopener">teacher guide</a> has the lesson steps, the transfer task and what to look for.</p>`;
  panel.innerHTML = h;
}

// ---------- guided tour for first-time visitors and judges ----------
const TOUR = [
  { title: 'Play a translated room', text: 'Team 4 translated this Korean escape room into English. Read the lines and lift the pot that line 14 describes.',
    go: () => { UI.play.version = 'v1.0'; UI.play.tester = false; startRun(); setTab('play'); } },
  { title: 'See where meaning broke', text: '3 of 5 players lifted Pot B first. Players of the Korean original never did, so the sentence is the problem, not the puzzle.',
    go: () => { UI.report.version = 'v1.0'; UI.report.lineId = 14; setTab('report'); } },
  { title: 'Fix only that line', text: 'The team rewrites line 14 in the game\u2019s real text box. Checks stop a line that overflows or drops {coins}.',
    go: () => { ensureDraft('v1.0'); UI.tr.lineId = 14; setTab('translate'); } },
  { title: 'Check the patch', text: 'With v1.1, no line is flagged and 5 of 5 new players solve the room without a wrong first move.',
    go: () => { UI.report.version = 'v1.1'; UI.report.lineId = 14; setTab('report'); } },
  { title: 'Teach what broke', text: 'The teacher sees which kinds of sentences broke across the class, and what to teach next.',
    go: () => setTab('teacher') },
  { title: 'Use it with a real class', text: 'Send a version as a playtest link. Each player gets a short code, and the team pastes the codes into its report. No accounts, no server.',
    go: () => { UI.play.version = 'v1.0'; UI.play.tester = false; startRun(); UI.play.shareLink = shareLinkFor(version('v1.0')); setTab('play'); } },
];
function showTour(i) {
  UI.tour = i;
  if (i < 0 || i >= TOUR.length) { tourEl.hidden = true; UI.tour = -1; return; }
  TOUR[i].go();
  tourEl.hidden = false;
  tourEl.innerHTML = `<div class="tstep">${i + 1} of ${TOUR.length}</div><b>${esc(TOUR[i].title)}</b><p>${esc(TOUR[i].text)}</p>
    <div class="row">${i ? '<button class="ghost" id="tBack">Back</button>' : ''}<button class="primary" id="tNext">${i === TOUR.length - 1 ? 'Done' : 'Next'}</button><button class="link" id="tClose">Close</button></div>`;
  tourEl.querySelector('#tNext').onclick = () => showTour(i + 1);
  tourEl.querySelector('#tBack')?.addEventListener('click', () => showTour(i - 1));
  tourEl.querySelector('#tClose').onclick = () => showTour(-1);
  tourEl.querySelector('#tNext').focus();
}
document.getElementById('tourBtn').addEventListener('click', () => showTour(0));

// ---------- go ----------
readHash();
startRun();
render();
if (document.fonts?.ready) document.fonts.ready.then(() => draw());
