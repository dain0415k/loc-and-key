// Draws the greenhouse room on a canvas and finds which object is under the pointer.
import { wrapText, fillVars } from './checks.js';
import { EPISODE, lineById } from './episode.js';

export const W = 1280, H = 640, FLOOR = 470;
export const DPR = Math.min(2, Math.max(1, globalThis.devicePixelRatio || 1));
export const FONT = '500 27px Inter, system-ui, -apple-system, "Segoe UI", "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
export const BOX = { x: 40, y: 500, w: 1200, h: 124, textW: 1110, lines: 2 };

const POTS = { potC: [95, 0.8], potB: [228, 1.0], potA: [348, 0.5], potD: [690, 0.62], potE: [812, 0.9] };
function potGeom(id) { const [cx, s] = POTS[id]; const pw = 84 * s + 24, ph = 84 * s + 20; return { cx, pw, ph, top: FLOOR - ph + 8, s }; }

export function bounds(id) {
  if (POTS[id]) { const g = potGeom(id); return { x: g.cx - g.pw / 2 - 6, y: g.top - g.ph * 0.62, w: g.pw + 12, h: FLOOR + 10 - (g.top - g.ph * 0.62) }; }
  return {
    clock: { x: 930, y: 110, w: 110, h: 110 }, dial: { x: 945, y: 385, w: 80, h: 80 },
    bookRed: { x: 702, y: 118, w: 34, h: 70 }, bookBlue: { x: 742, y: 112, w: 36, h: 76 },
    door: { x: 1110, y: 130, w: 140, h: FLOOR - 130 }, can: { x: 505, y: 405, w: 95, h: 65 },
  }[id];
}
const ALL = ['potA', 'potB', 'potC', 'potD', 'potE', 'clock', 'dial', 'bookRed', 'bookBlue', 'door', 'can'];
export function hit(x, y) {
  for (const id of ALL) { const b = bounds(id); if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return id; }
  return null;
}
export const NAMES = { potA: 'Pot A (small, next to the window)', potB: 'Pot B (biggest)', potC: 'Pot C (second-biggest on the left)', potD: 'Pot D (right side)', potE: 'Pot E (big, right side)', clock: 'Clock', dial: 'Dial lock', bookRed: 'Red book', bookBlue: 'Blue book', door: 'Door', can: 'Watering can' };
export const SHORT = { potA: 'Pot A', potB: 'Pot B', potC: 'Pot C', potD: 'Pot D', potE: 'Pot E', clock: 'Clock', dial: 'Dial', bookRed: 'Red book', bookBlue: 'Blue book', door: 'Door', can: 'Can' };

function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
function ell(c, cx, cy, rx, ry, fill) { c.fillStyle = fill; c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); c.fill(); }

function leaf(c, x, y, len, wid, angDeg, col) {
  const a = (angDeg - 90) * Math.PI / 180, ux = Math.cos(a), uy = Math.sin(a), vx = -uy, vy = ux;
  c.fillStyle = col; c.beginPath();
  for (let i = 0; i <= 20; i++) { const t = i / 20, w = Math.pow(Math.sin(Math.PI * t), 0.85) * wid / 2; const px = x + ux * len * t + vx * w, py = y + uy * len * t + vy * w; i ? c.lineTo(px, py) : c.moveTo(px, py); }
  for (let i = 20; i >= 0; i--) { const t = i / 20, w = Math.pow(Math.sin(Math.PI * t), 0.85) * wid / 2; c.lineTo(x + ux * len * t - vx * w, y + uy * len * t - vy * w); }
  c.closePath(); c.fill();
  c.strokeStyle = 'rgba(0,0,0,0.12)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x, y); c.lineTo(x + ux * len * 0.85, y + uy * len * 0.85); c.stroke();
}
function plant(c, cx, base, s) {
  const cols = ['#468054', '#569662', '#68a870'];
  for (const [ang, ln, ci] of [[-50, .95, 0], [-25, 1.05, 1], [0, 1.15, 2], [25, 1.05, 1], [50, .95, 0], [-12, .8, 2], [14, .85, 1]]) leaf(c, cx, base, 60 * s * ln, 20 * s, ang, cols[ci]);
}

let bgCache = null;
function background() {
  if (bgCache) return bgCache;
  const cv = document.createElement('canvas'); cv.width = W * DPR; cv.height = H * DPR; const c = cv.getContext('2d'); c.scale(DPR, DPR);
  let g = c.createLinearGradient(0, 0, 0, FLOOR); g.addColorStop(0, '#d6e2d2'); g.addColorStop(1, '#b2c5b0');
  c.fillStyle = g; c.fillRect(0, 0, W, FLOOR);
  g = c.createRadialGradient(525, 160, 10, 525, 160, 420); g.addColorStop(0, 'rgba(255,240,200,0.45)'); g.addColorStop(1, 'rgba(255,240,200,0)');
  c.fillStyle = g; c.fillRect(0, 0, W, FLOOR);
  g = c.createLinearGradient(0, FLOOR, 0, H); g.addColorStop(0, '#be986c'); g.addColorStop(1, '#94724c');
  c.fillStyle = g; c.fillRect(0, FLOOR, W, H - FLOOR);
  c.strokeStyle = 'rgba(110,80,50,0.28)'; c.lineWidth = 1.5;
  for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(0, FLOOR + i * 30); c.lineTo(W, FLOOR + i * 30); c.stroke(); }
  c.fillStyle = 'rgba(80,58,36,0.35)'; c.fillRect(0, FLOOR, W, 5);
  // window
  const wx = 430, wy = 70, ww = 190, wh = 270;
  c.fillStyle = '#f4f0e6'; rr(c, wx - 12, wy - 12, ww + 24, wh + 24, 6); c.fill();
  g = c.createLinearGradient(0, wy, 0, wy + wh); g.addColorStop(0, '#fad6a0'); g.addColorStop(1, '#aad2e6');
  c.fillStyle = g; c.fillRect(wx, wy, ww, wh);
  c.fillStyle = '#f4f0e6'; c.fillRect(wx + ww / 2 - 4, wy, 8, wh); c.fillRect(wx, wy + wh / 2 - 4, ww, 8);
  c.fillStyle = '#e2dac8'; rr(c, wx - 22, wy + wh + 10, ww + 44, 14, 3); c.fill();
  c.save(); c.filter = 'blur(10px)'; c.fillStyle = 'rgba(255,236,190,0.22)';
  c.beginPath(); c.moveTo(wx, wy + wh + 24); c.lineTo(wx + ww, wy + wh + 24); c.lineTo(wx + ww + 120, H); c.lineTo(wx - 110, H); c.closePath(); c.fill(); c.restore();
  // vignette
  g = c.createRadialGradient(W / 2, H * 0.45, H * 0.3, W / 2, H * 0.45, W * 0.75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.22)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  bgCache = cv; return cv;
}

export function drawRoom(c, st = {}) {
  const hour = st.hour ?? 12;
  c.drawImage(background(), 0, 0, W, H);
  // shelf, books, small plant
  c.fillStyle = '#967450'; rr(c, 680, 188, 190, 11, 3); c.fill();
  c.fillStyle = '#785a3c'; c.fillRect(696, 199, 7, 17); c.fillRect(850, 199, 7, 17);
  for (const [id, col] of [['bookRed', '#c44e48'], ['bookBlue', '#3c62b6']]) {
    const b = bounds(id); c.fillStyle = col; rr(c, b.x + 3, b.y + 4, b.w - 6, b.h - 4, 3); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(b.x + 7, b.y + 16, b.w - 14, 3); c.fillRect(b.x + 7, b.y + b.h - 16, b.w - 14, 3);
    if (st.keyFound && id === 'bookBlue') { c.strokeStyle = '#ffb840'; c.lineWidth = 4; rr(c, b.x - 2, b.y, b.w + 4, b.h + 3, 5); c.stroke(); }
  }
  plant(c, 815, 176, 0.55);
  c.fillStyle = '#c4704a'; c.beginPath(); c.moveTo(800, 172); c.lineTo(830, 172); c.lineTo(826, 188); c.lineTo(804, 188); c.fill();
  // clock
  const cx = 985, cy = 165;
  ell(c, cx, cy, 50, 50, '#363a46'); ell(c, cx, cy, 43, 43, '#faf7f0');
  c.strokeStyle = '#363a46'; c.lineCap = 'round';
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, r1 = i % 3 ? 33 : 30; c.lineWidth = i % 3 ? 2 : 3; c.beginPath(); c.moveTo(cx + Math.sin(a) * r1, cy - Math.cos(a) * r1); c.lineTo(cx + Math.sin(a) * 40, cy - Math.cos(a) * 40); c.stroke(); }
  c.lineWidth = 4; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx, cy - 32); c.stroke();
  const ha = (hour % 12) * Math.PI / 6; c.lineWidth = 6; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.sin(ha) * 21, cy - Math.cos(ha) * 21); c.stroke();
  ell(c, cx, cy, 5, 5, '#dc5a46');
  // cabinet, drawer, dial
  c.fillStyle = '#a88058'; rr(c, 905, 300, 160, FLOOR - 298, 6); c.fill();
  c.fillStyle = '#96704c'; rr(c, 915, 312, 140, 54, 4); c.fill();
  if (st.drawerOpen) { c.fillStyle = '#846240'; rr(c, 898, 330, 174, 46, 4); c.fill(); c.fillStyle = '#f4eedc'; c.fillRect(925, 338, 65, 10); }
  c.fillStyle = '#60482e'; rr(c, 972, 334, 26, 8, 3); c.fill();
  ell(c, 985, 425, 32, 32, '#54402c'); ell(c, 985, 425, 28, 28, '#e2dac8');
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; ell(c, 985 + Math.sin(a) * 21, 425 - Math.cos(a) * 21, 1.6, 1.6, '#54402c'); }
  c.strokeStyle = '#54402c'; c.lineWidth = 4; c.beginPath(); c.moveTo(985, 425); c.lineTo(985, 405); c.stroke();
  // door
  if (st.doorOpen) {
    const g = c.createLinearGradient(1110, 0, 1250, 0); g.addColorStop(0, '#fff3c8'); g.addColorStop(1, '#ffd98a');
    c.fillStyle = '#3c2c1e'; rr(c, 1104, 124, 152, FLOOR - 120, 6); c.fill();
    c.fillStyle = g; rr(c, 1112, 132, 136, FLOOR - 130, 4); c.fill();
    c.fillStyle = '#70543c'; c.beginPath(); c.moveTo(1112, 132); c.lineTo(1150, 116); c.lineTo(1150, FLOOR + 14); c.lineTo(1112, FLOOR + 2); c.fill();
    ell(c, 1140, 300, 6, 7, '#ffb840');
  } else {
    c.fillStyle = '#70543c'; rr(c, 1110, 130, 140, FLOOR - 128, 6); c.fill();
    c.fillStyle = '#806246'; rr(c, 1124, 146, 112, 130, 4); c.fill(); rr(c, 1124, 290, 112, 160, 4); c.fill();
    ell(c, 1228, 300, 8, 8, st.keyFound ? '#ffb840' : '#d6b25a');
  }
  // watering can
  c.fillStyle = '#6e9692'; rr(c, 520, 420, 56, 48, 8); c.fill();
  c.beginPath(); c.moveTo(576, 432); c.lineTo(604, 408); c.lineTo(609, 414); c.lineTo(578, 446); c.fill();
  c.strokeStyle = '#6e9692'; c.lineWidth = 6; c.beginPath(); c.arc(548, 420, 16, Math.PI, 0); c.stroke();
  for (const id of Object.keys(POTS)) pot(c, id, st);
  if (st.hover) { const b = bounds(st.hover); c.strokeStyle = 'rgba(96,150,255,0.95)'; c.lineWidth = 3; c.setLineDash([9, 7]); rr(c, b.x - 4, b.y - 4, b.w + 8, b.h + 8, 12); c.stroke(); c.setLineDash([]); }
}

function pot(c, id, st) {
  const { cx, pw, ph, top, s } = potGeom(id);
  c.save(); c.filter = 'blur(4px)'; ell(c, cx, FLOOR + 10, pw * 0.48, 8, 'rgba(40,28,16,0.35)'); c.restore();
  const up = st.lift && st.lift.id === id ? Math.sin(Math.PI * st.lift.k) * 34 : 0;
  c.save(); c.translate(0, -up);
  plant(c, cx, top - 4, 0.9 + s * 0.9);
  c.fillStyle = '#c46e48'; c.beginPath(); c.moveTo(cx - pw / 2, top); c.lineTo(cx + pw / 2, top); c.lineTo(cx + pw * 0.36, FLOOR + 8); c.lineTo(cx - pw * 0.36, FLOOR + 8); c.fill();
  c.fillStyle = '#aa5a3a'; c.beginPath(); c.moveTo(cx + pw * 0.12, top); c.lineTo(cx + pw / 2, top); c.lineTo(cx + pw * 0.36, FLOOR + 8); c.lineTo(cx + pw * 0.08, FLOOR + 8); c.fill();
  c.fillStyle = 'rgba(226,150,110,0.45)'; c.beginPath(); c.moveTo(cx - pw * 0.40, top + 14); c.lineTo(cx - pw * 0.28, top + 14); c.lineTo(cx - pw * 0.22, FLOOR + 2); c.lineTo(cx - pw * 0.31, FLOOR + 2); c.fill();
  c.fillStyle = '#9e5034'; rr(c, cx - pw / 2 - 6, top - 12, pw + 12, 20, 4); c.fill();
  c.fillStyle = 'rgba(255,240,230,0.8)'; c.font = '700 15px Inter, system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(id.slice(3), cx, top + 40);
  c.restore();
  c.textAlign = 'center';
  if ((st.lifted || []).includes(id)) { c.fillStyle = 'rgba(40,30,20,0.6)'; c.font = '600 13px Inter, system-ui, sans-serif'; c.fillText('checked', cx, FLOOR + 28); }
  c.textAlign = 'left';
}

export function drawMarkers(c, rep, plays) {
  if (!rep) return;
  const target = lineById(rep.lineId).target;
  ring(c, bounds(target), '#42d696');
  if (rep.topDecoy && rep.topDecoy.obj !== target) ring(c, bounds(rep.topDecoy.obj), '#f46060');
  const byObj = {};
  plays.forEach((p, i) => { const f = p.first[rep.lineId]; if (f) (byObj[f.obj] ||= []).push(i + 1); });
  for (const [obj, nums] of Object.entries(byObj)) {
    const b = bounds(obj), col = obj === target ? '#24aa6e' : '#e2464a';
    nums.forEach((n, k) => {
      const x = b.x + b.w / 2 + (k - (nums.length - 1) / 2) * 36, y = b.y - 26;
      c.fillStyle = col; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 16, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = '#fff'; c.font = '700 16px Inter, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(n), x, y + 1);
      c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    });
  }
}
function ring(c, b, col) { c.strokeStyle = col; c.lineWidth = 4.5; rr(c, b.x - 7, b.y - 7, b.w + 14, b.h + 14, 14); c.stroke(); }

export function measureWith(c) { c.font = FONT; return (s) => c.measureText(s).width; }

export function drawDialogue(c, speaker, text, { overflowCheck = false, hintNext = true } = {}) {
  if (text == null) return { lines: [], overflow: false };
  const t = fillVars(text, EPISODE.vars);
  const measure = measureWith(c);
  const lines = wrapText(t, measure, BOX.textW);
  const overflow = lines.length > BOX.lines || lines.some((l) => measure(l) > BOX.textW);
  c.fillStyle = 'rgba(18,21,34,0.94)'; rr(c, BOX.x, BOX.y, BOX.w, BOX.h, 16); c.fill();
  c.strokeStyle = overflow && overflowCheck ? '#f46060' : 'rgba(255,255,255,0.28)'; c.lineWidth = overflow && overflowCheck ? 4 : 2; c.stroke();
  c.fillStyle = '#ffb840'; c.font = '700 15px Inter, system-ui, sans-serif'; c.fillText(speaker.toUpperCase(), BOX.x + 30, BOX.y + 32);
  c.font = FONT;
  lines.forEach((l, i) => { const y = BOX.y + 70 + i * 36; c.fillStyle = i >= BOX.lines ? '#ff9a9a' : '#fafafc'; if (y < H - 4) c.fillText(l, BOX.x + 30, y); });
  if (hintNext) { c.fillStyle = 'rgba(255,255,255,0.65)'; c.beginPath(); c.moveTo(BOX.x + BOX.w - 40, BOX.y + BOX.h - 34); c.lineTo(BOX.x + BOX.w - 24, BOX.y + BOX.h - 26); c.lineTo(BOX.x + BOX.w - 40, BOX.y + BOX.h - 18); c.fill(); }
  return { lines, overflow };
}

export function drawToast(c, msg) {
  if (!msg) return;
  c.font = '600 20px Inter, system-ui, sans-serif'; const w = c.measureText(msg).width + 44;
  c.fillStyle = 'rgba(18,21,34,0.9)'; rr(c, W / 2 - w / 2, 22, w, 46, 23); c.fill();
  c.fillStyle = '#fafafc'; c.textAlign = 'center'; c.fillText(msg, W / 2, 52); c.textAlign = 'left';
}
