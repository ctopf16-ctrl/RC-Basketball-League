// The controller: sticks and triggers, moving round menus, and buttons that carry over from the screen before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { steady, drive, nearest, gamepad } from '../pad/pad.js';
import { Match, STEP } from '../twinstick/js/sim.js';
import { twin, readTwin, clearTwin } from '../twinstick/js/twin.js';

const btn = (...on) => Array.from({ length: 17 }, (_, i) => ({ pressed: on.includes(i), value: on.includes(i) ? 1 : 0 }));
const pads = (...list) => Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => list }, configurable: true });
const xbox = (axes, on = [], more = {}) => ({ connected: true, mapping: 'standard', index: 0, axes, buttons: btn(...on), ...more });

test('a worn stick does nothing in the middle, and starts from nothing at the edge of that', () => {
  assert.equal(steady(0.12, 0.12).l, 0); assert.ok(steady(0.2, 0).x < 0.05); assert.equal(steady(1, 0).x, 1); assert.ok(Math.abs(steady(0.7, 0.7).x - Math.SQRT1_2) < 1e-6);
  pads(xbox([0.1, -0.1, 0, 0])); assert.equal(gamepad().move.l, 0); assert.equal(gamepad().active, false); pads(xbox([0, -1, 0, 0])); assert.equal(gamepad().move.y, 1); pads(xbox([0, 0, 0, 0], [14])); assert.equal(gamepad().move.x, -1, 'the D-pad drives too');
});
test('the controller you are pressing is the one that counts, and a phone part posing as one is left out', () => {
  pads(null, { connected: true, mapping: '', index: 3, axes: [0, 0], buttons: btn(5) }, xbox([0, 0, 0, 0], [], { index: 1 }), xbox([0, 0, 0, 0], [0], { index: 2 })); const g = gamepad(); assert.ok(g.buttons[0].pressed && !g.buttons[5].pressed); pads(null, null); assert.equal(gamepad(), null);
});
const G = (x, y, rt = 0, lt = 0) => { const b = btn(); b[7].value = rt; b[6].value = lt; return { buttons: b, move: steady(x, y) }; };
test('triggers: the stick only steers. No triggers: the stick drives. Aiming never starts by accident', () => {
  const s = {}; assert.equal(drive(G(0, 1), s, 0.016, false).throttle, 1); assert.equal(drive(G(0, -1), s, 0.016, false).throttle, -1);
  assert.equal(drive(G(0, 1), s, 0.016, true).aim, 0, 'pushing up to drive'); assert.equal(drive(G(0, 1), s, 0.016, true).throttle, 1); drive(G(0, 0), s, 0.016, true); assert.equal(drive(G(0, 1), s, 0.016, true).aim, 1); drive(G(0, 0), s, 0.016, false);
  assert.equal(drive(G(1, 0, 0.6), s, 0.016, false).throttle, 0.6); const c = drive(G(1, 0), s, 0.016, false); assert.ok(c.throttle === 0 && c.steer === 1, 'off the trigger the car coasts'); assert.equal(drive(G(0, 1, 1), s, 0.016, true).aim, 1); assert.equal(drive(G(0, 0, 0, 1), s, 0.016, false).throttle, -1);
  let t; for (let i = 0; i < 30; i++) t = drive(G(0, 1), s, 0.016, false).throttle; assert.equal(t, 1, 'one brush of a trigger does not take the stick away for good');
});
test('menus: left and right stay on the row, up and down go to the next one', () => {
  const b = (l, t, w = 80, h = 40) => ({ l, t, r: l + w, b: t + h }), l = [b(0, 0), b(90, 0), b(180, 0), b(0, 50), b(90, 50), b(0, 120, 200, 60)];
  assert.equal(nearest(l[0], l.map((q, i) => i ? q : b(-900, -900)), 'right'), 1); const to = (i, d) => { const rest = l.map((q, k) => k).filter((k) => k !== i), n = nearest(l[i], rest.map((k) => l[k]), d); return n < 0 ? -1 : rest[n]; };
  assert.equal(to(2, 'right'), -1); assert.equal(to(2, 'down'), 4); assert.equal(to(4, 'down'), 5); assert.equal(to(5, 'up'), 4); assert.equal(to(1, 'down'), 4); assert.equal(to(3, 'up'), 0);
});
test('Twin Stick: a bumper flips its side with the stick still held, and a pull shoots without a second flip', () => {
  globalThis.document ??= { querySelectorAll: () => [] }; clearTwin(); twin.sling = false; const g = (l, r, ...on) => ({ axes: [0, -l, 0, -r], buttons: btn(...on) }), step = (q) => readTwin(1 / 60, new Set(), q).twin, n0 = twin.side.map((s) => s.n);
  for (let i = 0; i < 6; i++) step(g(1, 1)); let r = step(g(1, 1, 4, 5)); assert.ok(r[2] === 1 && r[3] === 1 && r[0] === 1, 'both flip, and it keeps driving'); r = step(g(1, 1, 4, 5)); assert.deepEqual(twin.side.map((s, i) => (s.n - n0[i] + 4) % 4), [1, 1], 'once per press');
  clearTwin(); step(g(0, 0)); step(g(0, 0, 5)); assert.equal(twin.side[1].f, 1, 'from the middle it flips forward');
  // Slingshot: pull back, bumpers, then let the sticks spring home
  clearTwin(); const m = new Match({ practice: true, shot: 'aim', seed: 3 }), c = m.cars[0]; m.phase = 'play'; Object.assign(c.p, { x: 20, z: 0 }); m.grab(c); m.ball.holdT = 1; m.events.length = 0; const seen = [];
  const go = (q, k) => { for (let i = 0; i < k; i++) { twin.sling = m.owner === c; const inp = readTwin(1 / 60, new Set(), q); for (let j = 0; j < Math.round(1 / 60 / STEP); j++) m.step(inp); seen.push(...m.events.splice(0).map((e) => e.type)); } };
  go(g(0, 0), 2); go(g(-0.7, -0.7), 30); go(g(-0.7, -0.7, 4, 5), 4); go(g(-0.7, -0.7), 20); assert.equal(seen.filter((t) => t === 'shoot').length, 1, seen.join()); const x = c.p.x; go(g(-0.3, -0.3), 1); go(g(0, 0), 20); assert.ok(!seen.includes('flip'), seen.join()); assert.ok(Math.abs(c.p.x - x) < 1);
});
