// The escape room as a small state machine. It records what a player does after reading each line.
import { EPISODE, lineById } from './episode.js';

export const OBJECTS = ['potA', 'potB', 'potC', 'potD', 'potE', 'clock', 'dial', 'bookRed', 'bookBlue', 'door', 'can'];

export function newRun(texts, now = 0) {
  // texts: { [lineId]: string } for the version being played
  const run = { texts, stage: 'reading', queue: [12, 13, 14], shown: null, shownAt: now, hour: 12,
    lifted: [], drawerOpen: false, keyFound: false, done: false,
    log: { first: {}, actions: [], confused: [] }, message: null, activeLine: null };
  return advance(run, now);
}

// Show the next line in the reading queue, or hand control to the player.
export function advance(run, now = 0) {
  if (run.queue.length) {
    run.shown = run.queue.shift(); run.shownAt = now;
    const line = lineById(run.shown);
    if (line.act) { run.activeLine = { id: line.id, at: now }; if (run.stage === 'reading') run.stage = 'pots'; }
    return run;
  }
  run.shown = null;
  if (run.stage === 'reading') run.stage = 'pots';
  return run;
}

function logFirst(run, obj, now) {
  const a = run.activeLine; if (!a) return;
  if (!(a.id in run.log.first)) run.log.first[a.id] = { obj, dt: Math.round((now - a.at) / 100) / 10 };
}

export function confused(run) {
  const id = run.shown && lineById(run.shown).act ? run.shown : run.activeLine?.id;
  if (id && !run.log.confused.includes(id)) run.log.confused.push(id);
  return run;
}

export function click(run, obj, now = 0) {
  if (run.done) return run;
  if (run.shown !== null) { // reading a line: clicking the scene is an action once the act line is on screen
    if (!lineById(run.shown).act) return run;
  }
  run.message = null;
  run.log.actions.push({ obj, t: now, stage: run.stage });
  const stageObjects = { pots: ['potA', 'potB', 'potC', 'potD', 'potE'], clock: ['clock', 'dial'], books: ['bookRed', 'bookBlue'] };
  if ((stageObjects[run.stage] || []).includes(obj)) logFirst(run, obj, now);

  if (obj === 'door') { run.message = 'The door is locked.'; return run; }
  if (obj === 'can') { run.message = 'An empty watering can.'; return run; }

  if (run.stage === 'pots' && obj.startsWith('pot')) {
    if (!run.lifted.includes(obj)) run.lifted.push(obj);
    if (obj === 'potC') { run.stage = 'clock'; run.shown = null; run.queue = [15]; return advance(run, now); }
    run.message = 'Nothing under this pot.'; return run;
  }
  if (run.stage === 'clock') {
    if (obj === 'clock') { run.hour = run.hour % 12 + 1; run.message = `The clock strikes ${run.hour}.`; return run; }
    if (obj === 'dial') {
      if (run.hour === 3) { run.drawerOpen = true; run.stage = 'books'; run.shown = null; run.queue = [16]; return advance(run, now); }
      run.hour = 12; run.message = 'The dial clicks, but the drawer stays shut. The clock goes back to 12.'; return run;
    }
  }
  if (run.stage === 'books') {
    if (obj === 'bookRed') { run.message = 'Just an old recipe book.'; return run; }
    if (obj === 'bookBlue') { run.keyFound = true; run.stage = 'end'; run.shown = null; run.activeLine = null; run.queue = [17, 18]; return advance(run, now); }
  }
  if (obj.startsWith('pot')) run.message = 'You already checked the pots.';
  else if (obj.startsWith('book')) run.message = 'A red book and a blue book.';
  else if (obj === 'clock' || obj === 'dial') run.message = run.stage === 'pots' ? 'The clock and a dial lock on the cabinet.' : 'The drawer is already open.';
  return run;
}

// Called when the player closes the last line.
export function next(run, now = 0) {
  const wasLast = run.stage === 'end' && run.queue.length === 0;
  const line = run.shown !== null ? lineById(run.shown) : null;
  if (line && line.act) { run.shown = null; return run; } // the act line can be hidden; the player still acts on it
  advance(run, now);
  if (wasLast && run.shown === null) run.done = true;
  return run;
}

export const playerResult = (run, version, player) => ({ player, version, first: run.log.first, confused: run.log.confused });
