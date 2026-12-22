import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { encodeVersion, decodeVersion, encodeResult, decodeResult, parseCodes, versionTag } from './share.js';
import { newRun, click, next } from './game.js';

const sample = JSON.parse(fs.readFileSync(new URL('./sample-class.json', import.meta.url)));
const v10 = sample.versions['v1.0'], v11 = sample.versions['v1.1'];

test('a shared version survives the link, Korean and quotes included', () => {
  const texts = { ...v10, 13: '할머니 "quotes" & <tags>' };
  const d = decodeVersion(encodeVersion('Team 4', texts));
  assert.equal(d.team, 'Team 4');
  assert.deepEqual(d.texts, texts);
  assert.equal(decodeVersion('not-a-version'), null);
});

test('versions get different tags', () => {
  assert.notEqual(versionTag(v10), versionTag(v11));
  assert.equal(versionTag(v10), versionTag({ ...v10 }));
});

test('a result code round-trips first moves, times and confusion', () => {
  let t = 0; const run = newRun(v10, t);
  next(run, t += 1000); next(run, t += 1000); // to line 14
  click(run, 'potB', t += 19400); click(run, 'potC', t += 2000);
  click(run, 'dial', t += 6200); for (let i = 0; i < 3; i++) click(run, 'clock', t += 500); click(run, 'dial', t += 500);
  run.log.confused.push(16);
  click(run, 'bookBlue', t += 4000);
  const code = encodeResult(v10, run);
  assert.match(code, /^LK-[0-9a-z]{3}-[a-k]{3}-[0-9a-z]{6}-[0-9a-z]$/);
  const r = decodeResult(code);
  assert.equal(r.tag, versionTag(v10));
  assert.equal(r.first[14].obj, 'potB'); assert.equal(r.first[14].dt, 19.4);
  assert.equal(r.first[15].obj, 'dial'); assert.equal(r.first[16].obj, 'bookBlue');
  assert.deepEqual(r.confused, [16]);
  const p = parseCodes(`${code}\n${code.toLowerCase()}, LK-xxx, ${encodeResult(v11, run)}`, v10);
  assert.equal(p.ok.length, 2); assert.equal(p.bad.length, 1); assert.equal(p.wrongVersion.length, 1);
});
