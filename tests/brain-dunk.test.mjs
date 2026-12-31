// Jump Slam and Ramp Slam drivers: situations where there is a right answer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, STEP, HOOPS } from '../js/sim.js';
import { COURTS } from '../courts/roof.js';
import { JUMP } from '../js/config.js';
import { slot, line, meetsIt, passes } from '../js/brain-dunk.js';
import { ramps, inReach } from '../js/dunk.js';
import { out, reset } from '../js/brain.js';

const idle = {};
const put = (c, x, z, vx = 0, vz = 0, fx = 1, fz = 0) => { Object.assign(c.p, { x, y: 0.98, z }); c.v = { x: vx, y: 0, z: vz }; c.f = { x: fx, y: 0, z: fz }; };
function setup(o) { const m = new Match({ size: 1, skill: 1, seed: 5, allBots: true, ...o }); m.phase = 'play'; return m; }
// alone with the ball: until the slam goes in, or `secs`
function alone(o, x, z, secs = 14) { const m = setup({ practice: true, allBots: false, humans: [], ...o }), [c] = m.cars; c.bot = {}; put(c, x, z); m.grab(c); for (let t = 0; t < secs; t += STEP) { m.step(idle); for (const e of m.events.splice(0)) if (e.type === 'basket') return { t, pts: e.pts }; } return null; }

test('they know beforehand when the slam will be there', () => {
  for (const [d, n] of [[32, 0], [22, 0], [14, 0], [30, 1]]) {
    const m = setup({ shot: 'jump', practice: true }), [c] = m.cars, h = HOOPS[0]; put(c, h.x - d, 0, 15); c.p.y = 1.1; c.v.y = JUMP.high; c.dunk.hop = JUMP.gravity; c.grounded = false; m.grab(c); c.bot = null;
    const { from } = slot(d, 0, 1.1, 15, JUMP.high, n, 0, JUMP.gravity); let real = 9, left = n; for (let t = 0; t < 2 && real > 8; t += STEP) { const go = left > 0 && t > 0.1; if (go) left--; m.step({ steer: 0, throttle: 1, left: go, right: go }); if (inReach(m, c) && (!n || t > 0.58)) real = t; }
    assert.ok(Math.abs(from - real) < 0.08, `from ${d} with ${n}: said ${from}, was ${real}`);
  }
  assert.equal(slot(60, 0, 1.1, 15, JUMP.high, 0, 0, JUMP.gravity).len, 0); assert.equal(slot(28, 0, 1.1, 15, JUMP.low, 0, 0, JUMP.gravity).len, 0);
});
test('alone with the ball every level gets a slam in soon, on every court', () => {
  for (const shot of ['jump', 'ramp']) for (const { id } of COURTS) for (const skill of [0, 2]) { const got = alone({ shot, skill, court: id, seed: 3 }, -18, 14, 20); assert.ok(got, `${shot} on ${id}, level ${skill}: nothing in 20 s`); }
});
test('better drivers get more out of it', () => {
  for (const shot of ['jump', 'ramp']) { const sum = [0, 2].map((skill) => { let s = 0; for (let i = 0; i < 12; i++) s += alone({ shot, skill, seed: 20 + i }, -30 + i * 3, i % 2 ? 18 : -12)?.pts || 0; return s; }); assert.ok(sum[1] > sum[0] + 4, `${shot}: ${sum}`); }
});
test('lined up and near the ramp they go up it, also with somebody close', () => {
  const m = setup({ shot: 'ramp', skill: 2 }), [c, d] = m.cars, r = ramps.find((q) => q.end === 0 && !q.side), u = r.long + 12; put(c, r.x - u, r.z, 30); put(d, r.x - u + 2, r.z + 11, 25); m.grab(c); let up = 0; for (let t = 0; t < 1.6; t += STEP) { m.step(idle); up = Math.max(up, c.p.y); } assert.ok(up > 6, String(up));
});
test('the way onto a ramp is a curve that ends straight behind it', () => {
  const r = ramps.find((q) => q.end === 0 && !q.side); let q = line(r, r.x - 50, r.z, 1, 0); assert.ok(q.on && Math.abs(q.z - r.z) < 0.1 && q.x > r.x - 50);
  q = line(r, r.x + 4, r.z + 20, 1, 0); assert.ok(!q.on && q.x < r.x - r.long, 'beside it: round again, not into the wall');
});
test('they only go up for a block they can reach', () => {
  const m = setup({ shot: 'jump' }), [c, d] = m.cars, h = HOOPS[0]; put(c, h.x - 22, 0, 15); c.p.y = 6; c.v.y = 16; c.grounded = false; m.grab(c); c.safe = 0;
  put(d, h.x - 12, 2, 0, 0, -1); assert.ok(meetsIt(m, d)); put(d, h.x - 50, 20); assert.ok(!meetsIt(m, d));
});
test('surrounded, with a free team-mate in front of the hoop: pass', () => {
  let n = 0; for (let seed = 1; seed < 9; seed++) { const m = setup({ shot: 'jump', size: 3, skill: 2, seed }), [a, b, e, x, y, z] = m.cars, h = HOOPS[0]; put(a, h.x - 14, 20, 0, 0, 0, 1); put(b, h.x - 28, -12); put(e, -40, 0); put(x, a.p.x + 4, 24); put(y, a.p.x - 5, 20); put(z, a.p.x, 14); m.grab(a); a.safe = 0; m.ball.holdT = 1; a.bot = { mode: 'ball' }; reset(); if (passes(m, a, STEP)) { n++; assert.ok(out.action && out.pass); assert.equal(m.openMate(a), b); } } assert.ok(n >= 6, `${n} of 8`);
});
test('nobody goes for a pass when the team-mate is covered', () => {
  const m = setup({ shot: 'jump', size: 2, skill: 2 }), [a, b, x, y] = m.cars; put(a, 0, 0, 25); put(b, 30, 10); put(x, 32, 9); put(y, 28, 14); m.grab(a); m.ball.holdT = 1; a.bot = { mode: 'ball' }; for (let i = 0; i < 40; i++) { reset(); assert.ok(!passes(m, a, STEP)); }
});
test('a driver who takes over in mid-play, knowing nothing, just plays on', () => {
  for (const shot of ['jump', 'ramp']) for (let seed = 1; seed < 5; seed++) { const m = setup({ shot, size: 2, seed }); for (let i = 0; i < 120 * 12; i++) { if (i % 150 === 0) for (const c of m.cars) c.bot = {}; m.step(idle); } for (const c of m.cars) { assert.ok(Number.isFinite(c.p.x + c.p.y + c.p.z)); assert.ok(JSON.stringify(c.bot).length < 900); for (const v of Object.values(c.bot)) assert.ok(v === undefined || v === null || typeof v !== 'object'); } }
});
test('no match falls asleep: there is always another try', () => {
  for (const shot of ['jump', 'ramp']) for (const size of [1, 3]) { const m = new Match({ shot, size, skill: 2, minutes: 2, allBots: true, seed: 31 }); let since = 0, worst = 0; for (let i = 0; i < 120 * 300 && m.phase !== 'over'; i++) { m.step(idle); if (m.phase === 'play') since += STEP; for (const e of m.events.splice(0)) if (['slam', 'block', 'basket'].includes(e.type)) since = 0; worst = Math.max(worst, since); } assert.ok(worst < 45, `${shot} ${size}: ${worst.toFixed(0)} s`); }
});
