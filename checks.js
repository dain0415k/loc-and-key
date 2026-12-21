// Checks a localizer must pass before publishing. Pure functions, so they can be tested in Node.
export const placeholders = (s) => (s.match(/\{[a-zA-Z_]+\}/g) || []).sort();

export function wrapText(text, measure, maxWidth) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines = []; let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (measure(t) <= maxWidth || !cur) cur = t; else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}

// Returns a list of { id, ok, text } results. measure(s) gives the pixel width of s in the game font.
export function checkLine(line, text, { measure, maxWidth, maxLines = 2 }) {
  const out = [];
  const t = (text || '').trim();
  out.push({ id: 'filled', ok: t.length > 0, text: t.length ? 'Line is translated' : 'Line is empty' });
  if (!t) return out;
  const lines = wrapText(t, measure, maxWidth);
  const tooWide = lines.some((l) => measure(l) > maxWidth);
  const fits = lines.length <= maxLines && !tooWide;
  out.push({ id: 'fits', ok: fits, text: fits ? `Fits the text box (${lines.length} of ${maxLines} lines)` : `Overflows the text box (${lines.length} lines, the box holds ${maxLines})` });
  const a = placeholders(line.src), b = placeholders(t);
  const same = a.length === b.length && a.every((p, i) => p === b[i]);
  if (a.length || b.length) out.push({ id: 'placeholders', ok: same, text: same ? `Keeps ${a.join(', ')}` : `Must keep ${a.join(', ') || 'no placeholders'} (found ${b.join(', ') || 'none'})` });
  else out.push({ id: 'placeholders', ok: true, text: 'No placeholders to keep in this line' });
  if (/[\uac00-\ud7a3]/.test(t)) out.push({ id: 'script', ok: false, text: 'Still has Korean text in it' });
  return out;
}

export const allPass = (results) => results.every((r) => r.ok);
export const fillVars = (s, vars) => s.replace(/\{([a-zA-Z_]+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
