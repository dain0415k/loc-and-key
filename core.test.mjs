import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { EPISODE, lineById, actLines } from './episode.js';
import { checkLine, wrapText, placeholders, allPass, fillVars } from './checks.js';
import { newRun, click, next, confused } from './game.js';
import { report, lineStats, solvedClean } from './analytics.js';

const sample = JSON.parse(fs.readFileSync(new URL('./sample-class.json', import.meta.url)));
const measure = (s) => s.length * 12; // 12 px per character in tests
const opts = { measure, maxWidth: 480, maxLines: 2 };

test('wrapText breaks lines at the box width', () => {
  const lines = wrapText('Look under the second-biggest pot to the left of the window.', measure, 240);
  assert.ok(lines.length >= 3);
  assert.ok(lines.every((l) => measure(l) <= 240));
});

test('checks: overflow, missing placeholder and leftover Korean are caught', () => {
  const l17 = lineById(17);
  assert.ok(allPass(checkLine(l17, 'You found {coins} seeds!', opts)));
  const missing = checkLine(l17, 'You found 12 seeds!', opts);
  assert.equal(missing.find((r) => r.id === 'placeholders').ok, false);
  const renamed = checkLine(l17, 'You found {coin} seeds!', opts);
  assert.equal(renamed.find((r) => r.id === 'placeholders').ok, false);
  const long = checkLine(lineById(14), 'Look very very carefully under the pot that is the second biggest of all the pots standing on the left side of the big window.', opts);
  assert.equal(long.find((r) => r.id === 'fits').ok, false);
  const ko = checkLine(lineById(13), 'Grandma 창문', opts);
  assert.equal(ko.find((r) => r.id === 'script').ok, false);
  assert.deepEqual(placeholders('{b} and {a}'), ['{a}', '{b}']);
  assert.equal(fillVars('You found {coins} seeds!', EPISODE.vars), 'You found 12 seeds!');
});

test('every sample version passes the publish checks', () => {
  for (const [v, texts] of Object.entries({ reference: sample.reference, ...sample.versions })) {
    for (const l of EPISODE.lines) assert.ok(allPass(checkLine(l, texts[l.id], opts)), `${v} line ${l.id}`);
  }
});

test('a clean run logs the target as the first action for every act line', () => {
  let t = 0; let r = newRun(sample.reference, t);
  while (r.shown !== null && !lineById(r.shown).act) r = next(r, (t += 1000));
  assert.equal(r.shown, 14);
  r = click(r, 'potC', (t += 6000));
  assert.equal(r.stage, 'clock'); assert.equal(r.shown, 15);
  for (let i = 0; i < 3; i++) r = click(r, 'clock', (t += 1000));
  assert.equal(r.hour, 3);
  r = click(r, 'dial', (t += 1000));
  assert.equal(r.stage, 'books'); assert.equal(r.shown, 16);
  r = click(r, 'bookBlue', (t += 3000));
  assert.equal(r.shown, 17);
  r = next(r, (t += 1000)); assert.equal(r.shown, 18);
  r = next(r, (t += 1000)); assert.equal(r.done, true);
  assert.deepEqual(Object.fromEntries(Object.entries(r.log.first).map(([k, v]) => [k, v.obj])), { 14: 'potC', 15: 'clock', 16: 'bookBlue' });
  assert.equal(r.log.first[14].dt, 6);
});

test('a wrong first action is logged, and the player can still finish', () => {
  let t = 0; let r = newRun(sample.versions['v1.0'], t);
  r = next(next(r, 1), 2);
  r = click(r, 'potB', (t += 20000));
  assert.match(r.message, /Nothing/);
  r = click(r, 'potC', (t += 2000));
  r = confused(r);
  r = click(r, 'dial', (t += 2000));
  assert.equal(r.hour, 12); assert.equal(r.stage, 'clock');
  for (let i = 0; i < 3; i++) r = click(r, 'clock', (t += 500));
  r = click(r, 'dial', (t += 500));
  r = click(r, 'bookRed', (t += 500));
  r = click(r, 'bookBlue', (t += 500));
  assert.equal(r.log.first[14].obj, 'potB');
  assert.equal(r.log.first[15].obj, 'dial');
  assert.equal(r.log.first[16].obj, 'bookRed');
  assert.deepEqual(r.log.confused, [15]);
});

test('report flags lines 14 and 15 of Team 4 v1.0 and explains the decoy', () => {
  const rep = report(sample.plays['v1.0'], sample.plays.original);
  const byId = Object.fromEntries(rep.map((r) => [r.lineId, r]));
  assert.equal(byId[14].flagged, true);
  assert.equal(byId[14].topDecoy.obj, 'potB');
  assert.match(byId[14].hint, /second pot counting from the window/);
  assert.equal(byId[15].flagged, true);
  assert.equal(byId[16].flagged, false);
  assert.equal(byId[14].baseline.decoyN, 0);
  assert.equal(solvedClean(sample.plays['v1.0']), 2);
  assert.equal(solvedClean(sample.plays.original), 5);
});

test('one confused player does not flag a line; a mistake also made in the original does not either', () => {
  const plays = [0, 1, 2, 3].map((i) => ({ player: 'X' + i, first: { 14: { obj: i === 0 ? 'potA' : 'potC', dt: 5 }, 15: { obj: 'clock', dt: 3 }, 16: { obj: 'bookBlue', dt: 2 } }, confused: i === 0 ? [14] : [] }));
  const rep = report(plays, plays);
  assert.ok(rep.every((r) => !r.flagged && !r.check));
  const s = lineStats(14, plays); assert.equal(s.decoyN, 1); assert.equal(s.medianTime, 5);
});

test('flag rule: same wrong object flags, scattered wrong moves only get a check', async () => {
  const { report } = await import('./analytics.js');
  const mk = (o14) => ({ first: { 14: { obj: o14, dt: 3 }, 15: { obj: 'clock', dt: 3 }, 16: { obj: 'bookBlue', dt: 3 } }, confused: [] });
  const base = ['potC', 'potC', 'potC', 'potC', 'potB', 'potC'].map(mk);
  const same = report(['potB', 'potB', 'potB', 'potC', 'potC'].map(mk), base).find((x) => x.lineId === 14);
  assert.equal(same.flagged, true);
  const spread = report(['potA', 'potB', 'potD', 'potC', 'potC'].map(mk), base).find((x) => x.lineId === 14);
  assert.equal(spread.flagged, false);
  assert.equal(spread.check, true);
  const hardOriginal = ['potB', 'potB', 'potB', 'potC', 'potC', 'potC'].map(mk);
  const sameAsOriginal = report(['potB', 'potB', 'potC', 'potC', 'potC'].map(mk), hardOriginal).find((x) => x.lineId === 14);
  assert.equal(sameAsOriginal.flagged, false);
});

test('simulated playtests: comparing with the original cuts false flags', async () => {
  const { simulate } = await import('./tools-simulate.mjs');
  const r = simulate({ trials: 600, difficulty: 'mixed' });
  assert.ok(r['FLAGGED (Loc & Key rule)'].falseFlag < r['No comparison with the original'].falseFlag / 2);
  assert.ok(r['FLAGGED (Loc & Key rule)'].found > 0.6);
});
