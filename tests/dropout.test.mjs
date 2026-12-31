// Online with more than two people: watching a match, dropping out of it and coming back.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TWINSTICK } from '../net/state.js';
import { GAMES, gap, room, goFor, quietFor } from './online.mjs';

const same = (w, k, what = '') => { const h = w.host.m, g = w.sides[k].m; assert.deepEqual(g.score, h.score, what); assert.equal(g.phase, h.phase, what); assert.ok(Math.abs(g.clock - h.clock) < 0.5); h.cars.forEach((c, i) => { assert.ok(gap(c.p, g.cars[i].p) < 0.7, `${what} person ${k}, car ${i}: ${gap(c.p, g.cars[i].p)}`); assert.equal(!!g.cars[i].bot, !!c.bot); }); };
const told = (w, k, type) => w.events[k].filter((e) => e.type === type).length;

for (const [name, Match, o, game] of GAMES) test(`${name}: two play and others watch, whoever made the room`, () => {
  for (const seats of [[0, 1, null, null], [null, 0, 1]]) {
    const w = room(Match, o, game, { seats }), go = seats.map((c) => c === null ? undefined : goFor(game)(c)), quiet = quietFor(game); let jump = 0; const k = seats.lastIndexOf(null) || 1;
    try {
      for (let i = 0; i < 60 * 15; i++) { const p = w.sides[k].m.cars[0].p, x = p.x, z = p.z, ph = w.sides[k].m.phase; w.frame(1 / 60, go); if (i > 60 && ph === 'play' && w.sides[k].m.phase === 'play') jump = Math.max(jump, Math.hypot(p.x + w.sides[k].gap[0][0] - x, p.z + (w.sides[k].gap[0][2] ?? 0) - z)); }
      for (let i = 0; i < 60 * 4; i++) w.frame(1 / 60, seats.map(() => quiet)); for (let j = 1; j < seats.length; j++) { same(w, j, name); assert.equal(told(w, j, 'basket'), told(w, 0, 'basket')); }
      assert.ok(w.host.m.time > 17, 'nobody waits for a watcher'); assert.ok(jump < 4, `the picture jumped by ${jump}`);
    } finally { w.end(); }
  }
});

for (const [name, Match, o, game] of GAMES) test(`${name}: the computer takes over for somebody who drops out, until they are back`, () => {
  const seats = [0, 1, 2, 3], w = room(Match, o, game, { seats, size: 2, patience: 3 }), go = seats.map((k) => goFor(game)(k)), run = (s, i = go) => { for (let n = 0; n < 60 * s; n++) w.frame(1 / 60, i); }, h = w.host;
  try {
    run(6); w.cut[2] = true; run(2); assert.ok(h.waiting && w.sides[1].waiting && w.sides[3].waiting, 'the others wait a moment'); const c = h.m.clock; run(1); assert.equal(h.m.clock, c);
    run(4); assert.deepEqual([...h.absent], [2]); assert.ok(h.m.cars[2].bot && !h.waiting && !w.sides[1].waiting); assert.ok(h.m.time > 8); assert.ok(w.sides[1].m.cars[2].bot && w.sides[3].absent.has(2), 'the others see the computer driving');
    if (game === TWINSTICK) assert.equal(h.m.cars[2].sticks, null);
    let at = { ...h.m.cars[2].p }, far = 0; for (let i = 0; i < 300 || (i < 1200 && far <= 5); i++) { w.frame(1 / 60, go); const p = h.m.cars[2].p; far += gap(at, p); at = { ...p }; } assert.ok(far > 5, 'it drives'); // how much ground it covers: it may be guarding its hoop, from side to side
    w.cut[2] = false; run(1.5); assert.equal(h.absent.size, 0); assert.equal(h.m.cars[2].bot, null); assert.equal(w.sides[2].m.cars[2].bot, null); if (game === TWINSTICK) assert.ok(h.m.cars[2].sticks); assert.ok(w.sides[2].mine.length < 60, String(w.sides[2].mine.length));
    // gone for good, and then back with the game loaded again
    w.asleep[2] = true; h.leave(2); run(3); assert.ok(h.m.cars[2].bot && !h.waiting); w.reload(2); h.join(2); w.asleep[2] = false; run(1.5); assert.equal(h.m.cars[2].bot, null); assert.equal(h.absent.size, 0); assert.ok(h.others.get(2).used > 100);
    run(4, seats.map(() => quietFor(game))); for (const k of [1, 2, 3]) same(w, k, name);
  } finally { w.end(); }
});

test('somebody who never says a word is taken for gone, and one who joins late gets the match as it is', () => {
  const [, Match, o, game] = GAMES[0], seats = [0, 1, 2], w = room(Match, o, game, { seats, size: 2, patience: 2 }), go = seats.map((k) => goFor(game)(k)), run = (s) => { for (let n = 0; n < 60 * s; n++) w.frame(1 / 60, go); };
  try { w.asleep[2] = true; run(12); assert.deepEqual([...w.host.absent], [2]); assert.ok(w.host.m.time > 9); w.reload(2); w.host.join(2); w.asleep[2] = false; run(0.4); const late = w.sides[2]; assert.ok(Math.abs(late.m.clock - w.host.m.clock) < 0.5); assert.equal(late.m.phase, w.host.m.phase); run(1); assert.equal(w.host.absent.size, 0); } finally { w.end(); }
});
