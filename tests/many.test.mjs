// Online with more than two people: a full court.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SHOEBOX, ROOFTOP } from '../net/state.js';
import { think as roofBrain } from '../js/bots.js';
import { think as boxBrain } from '../shoebox/js/bots.js';
import { GAMES, STEP, gap, room, goFor, quietFor } from './online.mjs';

const same = (w, k, what = '') => { const h = w.host.m, g = w.sides[k].m; assert.deepEqual(g.score, h.score, what); assert.equal(g.phase, h.phase, what); assert.ok(Math.abs(g.clock - h.clock) < 0.5); h.cars.forEach((c, i) => { assert.ok(gap(c.p, g.cars[i].p) < 0.7, `${what} person ${k}, car ${i}: ${gap(c.p, g.cars[i].p)}`); assert.equal(!!g.cars[i].bot, !!c.bot); }); };
const told = (w, k, type) => w.events[k].filter((e) => e.type === type).length;

for (const [name, Match, o, game] of GAMES) test(`${name}: a full court of people`, () => {
  const size = game === SHOEBOX ? 2 : 3, seats = Array.from({ length: size * 2 }, (_, i) => i), go = seats.map((k) => goFor(game)(k)), quiet = quietFor(game), secs = 24;
  const w = room(Match, o, game, { lag: 0.06, jitter: 0.03, loss: 0.05, seats, size });
  try {
    for (let i = 0; i < 60 * secs; i++) w.frame(1 / 60, go); const { fast, sure, n, most } = w.sent, each = (fast + n * 90 + sure * 1.1) / secs * 8 / 1000;
    for (let i = 0; i < 60 * 4; i++) w.frame(1 / 60, seats.map(() => quiet));
    console.log(`${name}: ${seats.length} cars, ${Math.round(fast / n)} bytes a state (most ${most}), ${(n / secs).toFixed(0)} a second, ${each.toFixed(0)} kbit/s to each guest, ${(each * 5 / 1000).toFixed(2)} Mbit/s to five`);
    for (const k of seats.slice(1)) { same(w, k, name); for (const type of ['go', 'basket', 'steal']) assert.equal(told(w, k, type), told(w, 0, type), type); }
    assert.ok(fast / n < 1200, 'a state fits in one packet'); assert.ok(each * 5 < 1500);
  } finally { w.end(); }
});

// each person driven by a computer driver's brain, through the controls a person has
for (const [name, Match, o, game] of GAMES.filter((g) => g[3] === ROOFTOP || g[0] === 'tow')) test(`${name}: a real match between ${game === SHOEBOX ? 'four' : 'six'} scores the same for everyone`, () => {
  const size = game === SHOEBOX ? 2 : 3, seats = Array.from({ length: size * 2 }, (_, i) => i), think = game === SHOEBOX ? boxBrain : roofBrain, brain = seats.map((k) => ({ seed: 0.3 + k / 10 })), w = room(Match, o, game, { lag: 0.05, jitter: 0.02, loss: 0.03, seats, size, seed: 3 });
  const go = seats.map((k) => (m) => { const c = m.cars[k]; if (c.bot) return quietFor(game)(); c.bot = brain[k]; const out = { ...think(m, c, STEP) }; c.bot = null; return { ...out, aim: game === SHOEBOX ? out.aim && { ...out.aim } : null }; });
  try {
    let secs = 0; for (; secs < 45 || (secs < 120 && !(w.host.m.score[0] + w.host.m.score[1])); secs++) for (let i = 0; i < 60; i++) w.frame(1 / 60, go); for (let i = 0; i < 60; i++) w.frame(1 / 60, seats.map(() => quietFor(game)));
    const apart = () => seats.some((k) => String(w.sides[k].m.score) !== String(w.host.m.score) || ['basket', 'steal'].some((type) => told(w, k, type) !== told(w, 0, type))); for (let i = 0; i < 15 && apart(); i++) w.frame(1 / 60, seats.map(() => quietFor(game))); // guests are a moment ahead, and news takes a moment to arrive
    const { fast, n } = w.sent; console.log(`${name}: ${w.host.m.score.join('-')} in ${secs} s, ${Math.round(fast / n)} bytes a state`);
    assert.ok(w.host.m.score[0] + w.host.m.score[1] > 0); for (const k of seats.slice(1)) { assert.deepEqual(w.sides[k].m.score, w.host.m.score); for (const type of ['basket', 'steal']) assert.equal(told(w, k, type), told(w, 0, type), type); }
  } finally { w.end(); }
});
