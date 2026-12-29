import test from 'node:test';
import assert from 'node:assert/strict';
import { pack, unpack, diff, patch, ticking, ROOFTOP, TWINSTICK, SHOEBOX } from '../net/state.js';
import { think as roofBrain } from '../js/bots.js';
import { person } from '../tools/person.mjs';
import { think as boxBrain } from '../shoebox/js/bots.js';
import { Sync } from '../net/sync.js';
import { GAMES, Roof, Box, STEP, gap, pair, roofGo, boxGo, goFor } from './online.mjs';

const wire = (o) => JSON.parse(JSON.stringify(o));

for (const [name, Match, o] of GAMES) test(`${name}: a match copied mid-play carries on the same way`, () => {
  const drift = []; let size = 0;
  for (let seed = 1; seed <= 18; seed++) {
    const a = new Match({ size: 2, seed, allBots: true, ...o }), b = new Match({ size: 2, seed: 99, allBots: true, ...o });
    for (let i = 0; i < 120 * (5 + (seed % 6 + 1) * 3); i++) a.step(); a.events = [];
    const text = JSON.stringify(pack(a)); size = Math.max(size, text.length); unpack(b, JSON.parse(text));
    unpack(a, JSON.parse(text)); // numbers travel rounded: round the first match too, so any difference from here on is something that wasn't copied
    assert.deepEqual(wire(pack(b)), wire(pack(a))); assert.ok(b.cars.every((c) => c !== a.cars[c.id])); assert.ok(!b.ball.holder || b.cars.includes(b.ball.holder));
    for (let i = 0; i < 36; i++) { a.step(); b.step(); } drift.push(Math.max(...a.cars.map((c, i) => gap(c.p, b.cars[i].p))));
  }
  const worst = Math.max(...drift); console.log(`${name}: ${size} bytes for four cars, worst drift ${worst} after 0.3 s`); assert.ok(worst < 1e-6, String(drift)); assert.ok(size < 12000);
});

for (const [name, Match, o, game] of GAMES) {
  const go = goFor(game);
  test(`${name}: both sides end up in the same match over a poor connection`, () => {
    const w = pair(Match, o, game, { lag: 0.08, jitter: 0.04, loss: 0.1 }); let off = 0, n = 0, ahead = 0;
    try {
      for (let i = 0; i < 60 * 40; i++) { w.frame(1 / 60, [go(0), go(1)]); if (i > 200) { n++; ahead += w.guest.mine.length * STEP; off += Math.hypot(...w.guest.gap[0]); } }
      const quiet = () => (game === SHOEBOX ? { aim: null, btn: false } : { steer: 0, throttle: 0, aim: 0.5, bend: null });
      for (let i = 0; i < 60 * 5; i++) w.frame(1 / 60, [quiet, quiet]);
      const [h, g] = [w.host.m, w.guest.m]; console.log(`${name}: score ${h.score}, guest ahead ${(ahead / n * 1000).toFixed(0)} ms, mean glide ${(off / n).toFixed(2)}`);
      assert.deepEqual(g.score, h.score); assert.equal(g.overtime, h.overtime); assert.ok(Math.abs(g.clock - h.clock) < 0.5); h.cars.forEach((c, i) => assert.ok(gap(c.p, g.cars[i].p) < 0.6, `car ${i}: ${gap(c.p, g.cars[i].p)}`));
      assert.ok(ahead / n < 0.32, 'the guest should not lag further and further behind'); // 80-120 ms each way, plus a little in hand
      const told = (k, type) => w.events[k].filter((e) => e.type === type).length; for (const type of ['go', 'basket', 'steal', 'overtime']) assert.equal(told(1, type), told(0, type), type);
      assert.ok(w.events[1].every((e) => !e.car || g.cars.includes(e.car)), 'events point at this side\'s cars');
    } finally { w.end(); }
  });
}
test('your own car answers on the very next step for both people', () => {
  const w = pair(Roof, { shot: 'aim' }, ROOFTOP, { lag: 0.15 }), still = () => ({ steer: 0, throttle: 0, aim: 0.5, bend: null }), gas = () => ({ ...still(), throttle: 1 });
  try { for (let i = 0; i < 60 * 4; i++) w.frame(1 / 60, [still, still]); const x = w.guest.m.cars[1].p.x; for (let i = 0; i < 8; i++) w.frame(1 / 60, [still, gas]); assert.ok(Math.abs(w.guest.m.cars[1].p.x - x) > 0.2); assert.ok(Math.abs(w.host.m.cars[1].p.x - x) < 0.05); } finally { w.end(); }
});
test('a dropped connection stops the match for both, and it picks up again', () => {
  const w = pair(Box, {}, SHOEBOX); const go = [boxGo(0), boxGo(1)];
  try {
    for (let i = 0; i < 300; i++) w.frame(1 / 60, go); w.cut[1] = true; for (let i = 0; i < 70; i++) w.frame(1 / 60, go); assert.ok(w.host.waiting && w.guest.waiting);
    const c = w.host.m.clock; for (let i = 0; i < 120; i++) w.frame(1 / 60, go); assert.equal(w.host.m.clock, c);
    w.cut[1] = false; for (let i = 0; i < 90; i++) w.frame(1 / 60, go); assert.ok(!w.host.waiting && !w.guest.waiting); assert.ok(w.host.m.clock < c);
  } finally { w.end(); }
});
for (const [name, Match, o, game] of GAMES) test(`${name}: two friends on one team against the computer`, () => {
  const w = pair(Match, o, game, { humans: [0, 1], size: 2 }), go = goFor(game);
  try { for (let i = 0; i < 60 * 30; i++) w.frame(1 / 60, [go(0), go(1)]); assert.equal(w.host.m.cars.filter((c) => c.bot).length, 2);
    for (let i = 0; i < 15 && String(w.guest.m.score) !== String(w.host.m.score); i++) w.frame(1 / 60, [go(0), go(1)]); // the guest is a moment ahead, so it may have just seen a basket the host is about to give
    assert.ok(w.host.m.cars[0].team === 0 && w.host.m.cars[1].team === 0); assert.deepEqual(w.guest.m.score, w.host.m.score); } finally { w.end(); }
});

// real play: each side driven by a computer driver's brain, but through the same controls a person has
for (const [name, Match, o, game] of GAMES) test(`${name}: a real match online scores the same on both sides`, () => {
  const w = pair(Match, o, game, { lag: 0.05, jitter: 0.02, loss: 0.03, seed: 8 }), brain = [{ seed: 0.4 }, { seed: 0.6 }], think = game === SHOEBOX ? boxBrain : roofBrain;
  const hands = {}, thumbs = (k) => (m) => { const p = hands[k] ??= person(m, k, { seed: k + 3 }); return p.step(); }; // two sticks: the pretend person, as only a person has those
  const go = [0, 1].map((k) => game === TWINSTICK ? thumbs(k) : (m) => { const c = m.cars[k]; c.bot = brain[k]; const out = { ...think(m, c, STEP) }; c.bot = null; return { ...out, aim: game === SHOEBOX ? out.aim && { ...out.aim } : null }; });
  try {
    let snaps = 0; for (let i = 0; i < 60 * 150; i++) { const at = w.guest.m.cars[1].p, x = at.x, z = at.z, ph = w.guest.m.phase; w.frame(1 / 60, go); if (ph === 'play' && w.guest.m.phase === 'play' && Math.hypot(w.guest.m.cars[1].p.x - x, w.guest.m.cars[1].p.z - z) > 4) snaps++; }
    const quiet = () => (game === SHOEBOX ? { aim: null, btn: false } : { steer: 0, throttle: 0, aim: 0.5, bend: null }); for (let i = 0; i < 45; i++) w.frame(1 / 60, [quiet, quiet]); // the last messages are still on their way
    console.log(`${name}: ${w.host.m.score.join('-')}, ${w.host.m.phase}, guest pulled back ${snaps} times`); assert.ok(w.host.m.score[0] + w.host.m.score[1] > 0); assert.deepEqual(w.guest.m.score, w.host.m.score);
    for (const type of ['basket', 'steal', 'swat', 'over']) assert.equal(w.events[1].filter((e) => e.type === type).length, w.events[0].filter((e) => e.type === type).length, type);
    const shots = (k) => w.events[k].filter((e) => e.type === 'shoot').length; console.log(`shots seen: ${shots(0)} and ${shots(1)}`);
  } finally { w.end(); }
});

test('you see and hear each thing you do once', () => {
  const w = pair(Roof, { shot: 'aim' }, ROOFTOP, { lag: 0.05, jitter: 0.02, loss: 0.03 });
  try { for (let i = 0; i < 60 * 60; i++) w.frame(1 / 60, [roofGo(0), roofGo(1)]); const n = (k) => w.events[k].filter((e) => e.type === 'flip' && e.car.id === 1).length; console.log(`flips by the guest: ${n(0)} real, ${n(1)} seen`); assert.ok(n(0) > 10 && Math.abs(n(1) - n(0)) <= 2); } finally { w.end(); }
});
test('a small state plus the last whole one gives the state back', () => {
  for (const [name, Match, o] of GAMES) for (const allBots of [true, false]) {
    const wire = (x) => JSON.parse(JSON.stringify(x)), m = new Match({ size: 2, seed: 4, allBots, ...o }), go = (n) => { for (let i = 0; i < n; i++) m.step({ steer: 0.3, throttle: 1, aim: { x: 1, z: 0 }, btn: i % 90 < 40 }); m.events = []; };
    go(500); const was = pack(m); go(4); const tree = wire(pack(m)), t = ticking(was, tree, 4 * STEP), key = { tree, rate: new Map([...t.up.map((i) => [i, 1]), ...t.down.map((i) => [i, -1])]) }; let n = 0;
    for (let j = 0; j < 30; j++) { go(40); n += 40; const real = wire(pack(m)), got = patch(key, wire(diff(key, real, n * STEP)), n * STEP); const near = (a, b, at) => { if (typeof a === 'number' && typeof b === 'number') return assert.ok(Math.abs(a - b) < 0.0052, `${name} ${at}: ${a} ${b}`); if (!a || typeof a !== 'object') return assert.equal(a, b, `${name} ${at}`); assert.deepEqual(Object.keys(b).sort(), Object.keys(a).sort(), `${name} ${at}`); for (const k in a) near(a[k], b[k], at + '.' + k); }; near(real, got, 'state'); }
  }
});
test('messages made to break a page are ignored', () => {
  const people = [0, 1], m = new Roof({ humans: people }), g = new Roof({ humans: people }), o = { people, game: ROOFTOP, send() {} }, s = new Sync(m, { ...o, host: true, me: 0 }), t = Date.now(); s.receive({ i: [[1e12, [0, 0, 0, 0, null]]], n: 1 }, 1); assert.ok(Date.now() - t < 200 && s.others.get(1).queue.size === 200);
  const junk = [null, 5, 'x', [], {}, { i: 5, n: 1 }, { i: [5], n: 1 }, { i: [[1, 'abcde']], n: 1 }, { i: [[1, [1, 2]]], n: 1 }, { i: [[1, [{}, 0, 0, 0, 0]]], n: 1 }, { i: [], n: 'x' }, { i: [], n: 1e300 }, { i: [[-5, [0, 0, 0, 0, 0]]], n: 1 }];
  for (const j of junk) for (const car of [1, 0, 7, '__proto__', undefined]) s.receive(j, car); for (let i = 0; i < 300; i++) s.step({ steer: 0, throttle: 0 }); s.leave(9); s.join(9); s.leave('__proto__');
  const bad = pack(m); bad.cars[0].team = 5; unpack(g, JSON.parse(JSON.stringify(bad).replace('{', '{"__proto__":{"bad":1},"constructor":1,'))); assert.equal(g.bad, undefined); assert.ok(g instanceof Roof && g.constructor === Roof); assert.equal(g.cars[0].team, 0);
  bad.ball.holder = '@__proto__'; bad.ball.last = '@9'; unpack(g, bad); assert.equal(g.ball.holder, null); assert.equal(g.ball.last, null);
  // a guest, given a good whole state and then bad ones and bad changes to it
  const v = new Sync(g, { ...o, host: false, me: 1 }), good = JSON.parse(JSON.stringify({ s: pack(m), f: [[0, 0, 0, 0.45, null], [0, 0, 0, 0.45, null]] })), a = [0, 0], go = (d) => { v.receive(JSON.parse(d)); v.begin(1 / 60); for (let i = 0; i < 3; i++) v.step({ steer: 0, throttle: 1 }); v.flush(); g.events = []; };
  go(JSON.stringify({ k: 1, n: 10, a, t: good, up: [1, -4, 'x', 1e9], down: {} })); assert.equal(v.keys.length, 1);
  const worse = (f) => { const c = JSON.parse(JSON.stringify(good)); f(c); return JSON.stringify({ k: 2, n: 11, a, t: c }); };
  for (const d of [worse((c) => { c.s.cars = []; }), worse((c) => { c.s.cars[0] = null; }), worse((c) => { c.s.cars[1].p.x = 'here'; }), worse((c) => { c.s.ball = null; }), worse((c) => { c.f = [1]; }), worse((c) => { c.f[0] = [9e9, 0, 0, 0, 0]; }), worse((c) => { c.s.score = '12'; }), '{"k":2,"n":11,"a":[0,0],"t":7}', '{"k":2,"n":11,"a":5,"t":{}}']) go(d);
  assert.equal(v.keys.length, 1); let n = 20;
  for (const p of ['"r":5', '"r":"B","l":[1]', '"r":"C","l":[]', '"r":"C","l":5', '"r":"A","l":[1]', '"r":"é","l":[]', `"r":"${'_'.repeat(200)}","l":[${'null,'.repeat(1199)}null]`, '"r":"","l":[],"d":[99999]', '"r":"","l":[],"d":["__proto__"]', '"r":"","l":[],"x":[[0,"__proto__",{"bad":1}]]', '"r":"","l":[],"x":[["__proto__","bad",1]]', '"r":"","l":[],"x":[[0,"constructor",1]]', '"r":"","l":[],"x":[5]', '"r":"C","l":["x"]', '"r":"","l":[],"x":[[1,"cars",[]]]']) go(`{"k":1,"n":${n++},"a":[0,0],${p}}`);
  go(`{"k":77,"n":${n++},"a":[0,0],"r":"","l":[]}`); go('{"e":[null,5,{"type":5},{"type":"steal","car":"@9"},{"type":"steal","car":{"a":1}},{"type":"basket","team":7},{"type":"bump"}]}'); go('{"e":7}');
  assert.equal({}.bad, undefined); assert.equal(g.bad, undefined); assert.ok(g instanceof Roof); assert.equal(g.cars.length, 2); assert.ok(g.cars.every((c) => Number.isFinite(c.p.x) && c.stats)); go(`{"k":1,"n":${n++},"a":[0,0],"r":"","l":[]}`); assert.equal(v.stateN, n - 1);
});
