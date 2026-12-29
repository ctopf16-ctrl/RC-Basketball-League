// The rooftop courts: every one is sound, and every game can be played on it, in both sets of rules (js and twinstick/js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { COURTS, known, wallAt, around, floorAt, free, sketch } from '../courts/roof.js';
import * as roof from '../js/sim.js';
import * as twin from '../twinstick/js/sim.js';
import { COURT, HOOP, THROW } from '../js/config.js';
import { COURT as COURT2 } from '../twinstick/js/config.js';
import { ramps } from '../js/dunk.js';
import { pack, unpack } from '../net/state.js';

const { abs, hypot } = Math, SETS = [['rooftop', roof, COURT, ['aim', 'flip', 'pop', 'jump', 'ramp', 'oop']], ['twin stick', twin, COURT2, ['aim']]];
const near = (a, b, by, say) => assert.ok(abs(a - b) <= by, `${say}: ${a} and ${b}`);

test('there are ten rooftop courts besides the home court, each with its own name and line', () => {
  assert.equal(COURTS[0].id, 'home'); assert.equal(COURTS.length, 11);
  for (const k of ['id', 'name', 'line', 'art']) { const l = COURTS.map((c) => c[k]).filter((x) => x !== undefined); assert.equal(new Set(l).size, l.length, k); }
  assert.equal(known('bowl'), 'bowl'); assert.equal(known('nowhere'), 'home'); assert.equal(known(null), 'home');
});

test('the home court is as it always was, also after playing somewhere else', () => {
  for (const [name, { court, HOOPS }, C] of SETS) {
    const look = () => JSON.stringify([C, HOOPS]); court('home'); const was = look();
    assert.deepEqual([C.halfL, C.halfW, C.corner, C.fillet, C.plan, HOOP.y, THROW.threeLine], [66, 42, 19, 7.5, null, 10.5, 33], name); near(HOOPS[0].x, 61.8, 1e-9, name); assert.equal(HOOPS[0].z, 0);
    for (const c of COURTS) { court(c.id); assert.equal(C.id, c.id); assert.doesNotThrow(() => sketch(c)); } court('home'); assert.equal(look(), was, name); court('nowhere'); assert.equal(look(), was, name);
  }
});

for (const [name, { court, shell, HOOPS }, C] of SETS) test(`${name}: every court is the same from both ends, its hoops hang on the wall, and nothing stands in the way of them`, () => {
  for (const { id } of COURTS) {
    court(id); const [a, b] = HOOPS, w = {}; near(a.x, -b.x, 1e-9, id); near(a.z, -b.z, 1e-9, id);
    for (const h of HOOPS) { wallAt(C, h.wx, h.wz, w); near(w.w, 0, 0.02, `${id}: hoop on the wall`); near(hypot(h.nx, h.nz), 1, 1e-9, id); near(floorAt(C, h.x + h.nx * 8, h.z + h.nz * 8), 0, 0.01, `${id}: flat in front of the hoop`); }
    for (const [x, z] of around(C, 6)) near(wallAt(C, x, z, w).w ?? w.w, 0, 1e-6, `${id}: outline`);
    for (let x = -C.halfL + 4; x < C.halfL; x += 7) for (let z = -C.halfW + 4; z < C.halfW; z += 7) { const p = shell({ x, y: 1, z }, {}).d, q = shell({ x: -x, y: 1, z: -z }, {}).d; near(p, q, 1e-9, `${id} at ${x}, ${z}`); }
    for (const r of C.slams || []) { wallAt(C, r.x, r.z, w); assert.ok(w.w > 6, `${id}: a Slam ramp against the wall`); for (const q of C.posts || []) assert.ok(hypot(q.x - r.x, q.z - r.z) > q.r + 5, `${id}: a Slam ramp against a pillar`); }
  }
  court('home');
});

for (const [name, { Match, shell }, , shots] of SETS) for (const shot of shots) test(`${name}, ${shot}: the computer plays on every court, scores at both ends and stays inside`, () => {
  for (const { id } of COURTS) {
    const at = {}, made = [0, 0]; let low = 9;
    for (const seed of [1, 2]) { const m = new Match({ size: shot === 'oop' ? 2 : 1, seed, shot, skill: 2, allBots: true, minutes: 2, court: id });
      assert.equal(m.court, id); for (const c of m.cars) { assert.ok(shell(c.p, at).d > 0.5, `${id}: starts inside`); }
      for (let i = 0; i < 120 * 170 && m.phase !== 'over'; i++) { m.step({ steer: 0, throttle: 0 }); for (const e of m.events) if (e.type === 'basket') made[e.team]++; m.events.length = 0; if (i % 4) continue; for (const c of m.cars) low = Math.min(low, shell(c.p, at).d); low = Math.min(low, shell(m.ball.p, at).d + 0.5); assert.ok(Number.isFinite(m.ball.p.x), id); } }
    assert.ok(low > 0.3, `${id}: went ${low} into the wall`); assert.ok(made[0] && made[1], `${id}: ${made}`);
  }
});

test('a car starts, and starts again, on free ground', () => {
  for (const { id } of COURTS) for (const [name, { Match }, C] of SETS) { const m = new Match({ size: 3, seed: 5, shot: name === 'rooftop' ? 'ramp' : 'aim', court: id }); for (const c of m.cars) { const { x, z } = free(C, c.p.x, c.p.z, name === 'rooftop' ? ramps : null); near(hypot(x - c.p.x, z - c.p.z), 0, 3.5, `${name} ${id}`); } }
});

test('a match on another court is the same again with the same seed, and can be sent to somebody else', () => {
  for (const id of ['corners', 'towers', 'launch']) { const go = () => new roof.Match({ size: 2, seed: 9, shot: 'aim', skill: 1, allBots: true, minutes: 2, court: id }), a = go(), run = (m, n) => { for (let i = 0; i < n; i++) m.step({ steer: 0, throttle: 0 }); };
    run(a, 2000); const p = a.cars.map((c) => c.p.x), b = go(); run(b, 2000); assert.deepEqual(b.cars.map((c) => c.p.x), p, id);
    const c = go(); unpack(c, JSON.parse(JSON.stringify(pack(a)))); assert.equal(c.court, id); near(c.ball.p.x, a.ball.p.x, 0.02, id); }
});

test('online: two people on a new court see the same match', async () => {
  const { GAMES, pair, goFor, gap } = await import('./online.mjs');
  for (const [name, id] of [['aim', 'corners'], ['ramp', 'launch'], ['sling', 'towers'], ['pop', 'hump']]) {
    const [, Match, o, game] = GAMES.find((g) => g[0] === name), w = pair(Match, { ...o, court: id }, game), go = goFor(game);
    try { for (let i = 0; i < 60 * 25; i++) w.frame(1 / 60, [go(0), go(1)]); assert.equal(w.guest.m.court, id); assert.ok(gap(w.host.m.ball.p, w.guest.m.ball.p) < 12, `${name} on ${id}: the ball is in two places`); for (const k of [0, 1]) assert.ok(gap(w.host.m.cars[k].p, w.guest.m.cars[k].p) < 9, `${name} on ${id}: car ${k}`); } finally { w.end(); }
  }
});
