// The controller: sticks and triggers, moving round menus, and buttons that carry over from the screen before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { steady, drive, nearest, gamepad, shooting } from '../pad/pad.js';
import { GAMES, all, tidy, give, presses, words } from '../pad/controls.js';
import { Match as Roof, STEP as RSTEP } from '../js/sim.js';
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
const G = (x, y, go = 0, back = 0, shoot = false) => ({ do: { go, back }, move: steady(x, y), shoot });
test('the left stick does all the driving, unless Go or Back up is put on a button', () => {
  const s = {}; assert.equal(drive(G(0, 1), s, 0.016, false).throttle, 1); assert.equal(drive(G(0, -1), s, 0.016, false).throttle, -1); const r = drive(G(1, 0), s, 0.016, false); assert.ok(r.throttle === 1 && r.steer === 1);
  const held = drive(G(0, 1, 0, 0, true), s, 0.016, true); assert.ok(held.throttle === 1 && held.aim === 0, 'with a shooting stick the driving stick never aims'); drive(G(0, 0, 0, 0, true), s, 0.016, true); assert.equal(drive(G(0, 1, 0, 0, true), s, 0.016, true).throttle, 1);
  assert.equal(drive(G(0, 1), s, 0.016, true).aim, 0, 'without one: still pushing up to drive'); drive(G(0, 0), s, 0.016, true); assert.equal(drive(G(0, 1), s, 0.016, true).aim, 1); drive(G(0, 0), s, 0.016, false);
  assert.equal(drive(G(1, 0, 0.6), s, 0.016, false).throttle, 0.6); assert.equal(drive(G(1, 0), s, 0.016, false).throttle, 0, 'off the trigger the car coasts'); assert.equal(drive(G(0, 0, 0, 1), s, 0.016, false).throttle, -1);
  let t; for (let i = 0; i < 30; i++) t = drive(G(0, 1), s, 0.016, false).throttle; assert.equal(t, 1, 'one brush of a trigger does not take the stick away for good');
});
// the right stick as [x, y, frames], played into a real Rooftop match with the ball on the car
function shoot(path, { can = true } = {}) {
  const m = new Roof({ practice: true, shot: 'aim', seed: 3 }), c = m.cars[0], s = {}, seen = []; m.phase = 'play'; Object.assign(c.p, { x: 20, z: 0 }); c.v = { x: 0, y: 0, z: 0 }; if (can) { m.grab(c); m.ball.holdT = 1; } m.events.length = 0; let q = null, aim = 0.45; const held = () => m.owner === c;
  for (const [x, y, n] of [[0, 0, 3], ...path, [0, 0, 30]]) for (let i = 0; i < n; i++) { const r = shooting(steady(x, y), s, 1 / 60, held()); if (r.on) { aim = r.aim; q = r; } for (let j = 0; j < Math.round(1 / 60 / RSTEP); j++) m.step({ steer: 0, throttle: 0, left: r.on, right: r.on, aim: held() ? aim : undefined, bend: r.on ? r.bend : null, fake: r.fake }); seen.push(...m.events.splice(0).map((e) => e.type)); }
  return { shot: seen.includes('shoot') || seen.includes('throw'), fake: seen.includes('fake'), q, arm: c.arms[0], held: held(), sent: c.arms[0].sent, seen };
}
const spring = (x, y) => [[x * 0.7, y * 0.7, 1], [x * 0.3, y * 0.3, 1], [-x * 0.08, -y * 0.08, 1]];
test('Rooftop: push the right stick and let go to shoot, further for further, and springing back does not spoil the aim', () => {
  const far = shoot([[0, 1, 30], ...spring(0, 1)]), near = shoot([[0, 0.45, 30], ...spring(0, 0.45)]), down = shoot([[0, -1, 30], ...spring(0, -1)]); for (const r of [far, near, down]) assert.ok(r.shot && !r.fake && !r.held, r.seen.join());
  assert.ok(far.sent > 0.97 && down.sent > 0.97 && near.sent < 0.35, `${far.sent} ${near.sent} ${down.sent}`); assert.equal(far.q.bend, 0);
  assert.ok(shoot([[0.7, 0.7, 30], ...spring(0.7, 0.7)]).q.bend > 0.3); assert.ok(shoot([[-1, 0, 30], ...spring(-1, 0)]).q.bend < -0.95); assert.equal(shoot([[0.12, 0.95, 30], ...spring(0.12, 0.95)]).q.bend, 0, 'nearly straight is straight');
  assert.ok(shoot([[0, 1, 4], ...spring(0, 1)]).shot, 'a quick flick is a shot too, not a pass');
});
test('Rooftop: swinging through the middle keeps the ball, turning round the edge is only aiming, and a stick already pushed as you get the ball waits', () => {
  for (const mid of [[], [[0, 0.1, 1]]]) { const r = shoot([[0, 1, 30], ...mid, [0, -0.9, 20], ...spring(0, -0.9)]); assert.ok(r.fake && !r.shot && r.held, r.seen.join()); }
  const round = shoot([...Array.from({ length: 40 }, (_, i) => [Math.sin(i / 40 * Math.PI), Math.cos(i / 40 * Math.PI), 1]), ...spring(0, -1)]); assert.ok(round.shot && !round.fake, round.seen.join());
  const s = {}; let r; for (let i = 0; i < 20; i++) r = shooting(steady(0, 1), s, 1 / 60, i > 5); assert.equal(r.on, false); shooting(steady(0, 0), s, 1 / 60, true); assert.ok(shooting(steady(0, 1), s, 1 / 60, true).on);
});
test('LB and RB together are one flip, never two rolls, and each still rolls by itself', () => {
  const run = (id, frames) => { const c = tidy(id, {}), s = {}, seen = []; frames.forEach((on, i) => { const o = presses(id, c, (k) => on.includes(k) ? 1 : 0, s, i * 16.7); seen.push(['both', 'left', 'right'].filter((a) => o[a]).join('+')); }); return seen.filter((q, i) => q && q !== seen[i - 1]); }, n = (l, k) => Array(k).fill(l);
  for (const id of ['aim', 'flip', 'pop']) for (const gap of [0, 1, 2, 3]) for (const [a, b] of [['LB', 'RB'], ['RB', 'LB']]) assert.deepEqual(run(id, [[], ...n([a], gap), ...n(['LB', 'RB'], 8), ...n([b], 6), ...n([], 9)]), ['both'], `${id} ${a} ${gap}`);
  assert.deepEqual(run('flip', [[], ...n(['LB'], 12), [], []]), ['left']); assert.deepEqual(run('pop', [[], ['RB'], ['RB'], ...n([], 9)]), ['right'], 'a quick tap still counts'); assert.deepEqual(run('pop', [[], ['A'], [], ...n([], 5)]), ['both'], 'A is at once');
});
test('changing controls: a button does one thing in a game, busy sticks are left alone, and rubbish is put right', () => {
  const c = tidy('aim', {}); let n = give('aim', c, 'drift', 'A'); assert.deepEqual([n.drift, n.both], [['X', 'A'], ['B', 'LB+RB']]); n = give('aim', c, 'cam', 'RT', 0); assert.deepEqual(n.cam, ['RT']); n = give('aim', c, 'both', 'B', 0); assert.deepEqual(n.both, ['B', 'LB+RB']); assert.deepEqual(give('aim', c, 'cam', 'RU').cam, ['Y'], 'the right stick shoots here'); assert.deepEqual(give('flip', tidy('flip', {}), 'both', 'RU').both.at(-1), 'RU');
  assert.deepEqual(all({ aim: { move: 'Q', shoot: 'yes', both: ['A', 'A', 'NOPE', 7, 'RB+LB', 'A+B+X'], left: 'LB' }, junk: 1, pop: null }).aim, { ...c, both: ['A', 'LB+RB'] }); for (const k in GAMES) { assert.deepEqual(all(null)[k], tidy(k, all({})[k])); assert.ok(Object.values(words(k, tidy(k, {}))).every((w) => w.length && !/undefined/.test(w)), k); }
  JSON.parse(readFileSync(new URL('../pad/controls.json', import.meta.url), 'utf8'));
});
test('Save for everyone: only real controls get from the issue into the file', () => {
  const file = new URL('../pad/controls.json', import.meta.url), was = readFileSync(file, 'utf8'), go = (t) => execFileSync('node', [new URL('../tools/controls.mjs', import.meta.url).pathname], { env: { ...process.env, ISSUE: t }, stdio: 'pipe' });
  try { go('Hi\r\n```json\r\n{"pop":{"both":["X"],"evil":"<script>"},"nope":{}}\r\n```'); const j = JSON.parse(readFileSync(file, 'utf8')); assert.deepEqual(Object.keys(j), ['pop']); assert.ok(j.pop.both[0] === 'X' && !('evil' in j.pop)); go('```json\n{}\n```'); assert.equal(readFileSync(file, 'utf8'), '{}\n'); assert.throws(() => go('no controls')); } finally { writeFileSync(file, was); }
});
test('menus: left and right stay on the row, up and down go to the next one', () => {
  const b = (l, t, w = 80, h = 40) => ({ l, t, r: l + w, b: t + h }), l = [b(0, 0), b(90, 0), b(180, 0), b(0, 50), b(90, 50), b(0, 120, 200, 60)];
  assert.equal(nearest(l[0], l.map((q, i) => i ? q : b(-900, -900)), 'right'), 1); const to = (i, d) => { const rest = l.map((q, k) => k).filter((k) => k !== i), n = nearest(l[i], rest.map((k) => l[k]), d); return n < 0 ? -1 : rest[n]; };
  assert.equal(to(2, 'right'), -1); assert.equal(to(2, 'down'), 4); assert.equal(to(4, 'down'), 5); assert.equal(to(5, 'up'), 4); assert.equal(to(1, 'down'), 4); assert.equal(to(3, 'up'), 0);
});
test('Twin Stick: a bumper flips its side with the stick still held, and a pull shoots without a second flip', () => {
  globalThis.document ??= { querySelectorAll: () => [] }; clearTwin(); twin.sling = false; const g = (l, r, ...on) => ({ axes: [0, -l, 0, -r], buttons: btn(), flip: [on.includes(4), on.includes(5)] }), step = (q) => readTwin(1 / 60, new Set(), q).twin, n0 = twin.side.map((s) => s.n);
  for (let i = 0; i < 6; i++) step(g(1, 1)); let r = step(g(1, 1, 4, 5)); assert.ok(r[2] === 1 && r[3] === 1 && r[0] === 1, 'both flip, and it keeps driving'); r = step(g(1, 1, 4, 5)); assert.deepEqual(twin.side.map((s, i) => (s.n - n0[i] + 4) % 4), [1, 1], 'once per press');
  clearTwin(); step(g(0, 0)); step(g(0, 0, 5)); assert.equal(twin.side[1].f, 1, 'from the middle it flips forward');
  // Slingshot: pull back, bumpers, then let the sticks spring home
  clearTwin(); const m = new Match({ practice: true, shot: 'aim', seed: 3 }), c = m.cars[0]; m.phase = 'play'; Object.assign(c.p, { x: 20, z: 0 }); m.grab(c); m.ball.holdT = 1; m.events.length = 0; const seen = [];
  const go = (q, k) => { for (let i = 0; i < k; i++) { twin.sling = m.owner === c; const inp = readTwin(1 / 60, new Set(), q); for (let j = 0; j < Math.round(1 / 60 / STEP); j++) m.step(inp); seen.push(...m.events.splice(0).map((e) => e.type)); } };
  go(g(0, 0), 2); go(g(-0.7, -0.7), 30); go(g(-0.7, -0.7, 4, 5), 4); go(g(-0.7, -0.7), 20); assert.equal(seen.filter((t) => t === 'shoot').length, 1, seen.join()); const x = c.p.x; go(g(-0.3, -0.3), 1); go(g(0, 0), 20); assert.ok(!seen.includes('flip'), seen.join()); assert.ok(Math.abs(c.p.x - x) < 1);
});
test('Twin Stick: a button flips the way its stick points, every time, and the wheels keep following the stick', () => {
  globalThis.document ??= { querySelectorAll: () => [] }; const g = (l, r, a, b) => ({ axes: [0, -l, 0, -r], buttons: btn(), flip: [!!a, !!b] }), step = (...q) => readTwin(1 / 60, new Set(), g(...q)).twin; twin.sling = false;
  clearTwin(); step(-1, 1); for (let i = 0; i < 3; i++) { const n = twin.side[0].n, r = step(-1, 1, 1); assert.deepEqual([r[0], r[1], r[2], (r[4] - n + 4) % 4], [-1, 1, -1, 1], 'press ' + i); assert.equal(step(-1, 1)[0], -1); }
  clearTwin(); step(-1, -1); step(-1, -1, 1); let r = step(-1, -1, 1, 1); assert.deepEqual([r[2], r[3]], [-1, -1]); r = step(-1, -1); assert.deepEqual([r[0], r[1]], [0, 0], 'turning round: held back is not the brake yet'); assert.equal(step(1, 1)[0], 1, 'forward answers at once');
  clearTwin(); step(-1, -1); r = step(-1, -1, 1, 1); assert.deepEqual([r[0], r[1]], [0, 0], 'both sides from the same frame'); for (let i = 0; i < 40; i++) r = step(-1, -1); assert.deepEqual([r[0], r[1]], [-1, -1], 'still back after a moment means reverse');
});
test('Twin Stick with a controller, in real matches: both buttons throw, letting the sticks go keeps the ball, and holding them back turns you round at speed', () => {
  const play = (shot, path, x = 0) => { clearTwin(); const m = new Match({ practice: true, shot, seed: 3 }), c = m.cars[0], seen = []; m.phase = 'play'; Object.assign(c.p, { x, z: 0 }); m.grab(c); m.ball.holdT = 1; m.events.length = 0; for (const [l, r, a, b, n] of [[0, 0, 0, 0, 2], ...path]) for (let i = 0; i < n; i++) { twin.sling = shot === 'aim' && m.ball.holder === c; const inp = readTwin(1 / 60, new Set(), { axes: [0, -l, 0, -r], buttons: btn(), flip: [!!a, !!b] }); for (let j = 0; j < Math.round(1 / 60 / STEP); j++) m.step(inp); seen.push(...m.events.splice(0).map((e) => e.type)); } twin.sling = false; return { m, c, seen, held: m.ball.holder === c, shots: seen.filter((t) => t === 'shoot' || t === 'throw').length, flips: seen.filter((t) => t === 'flip').length }; };
  for (const gap of [0, 1, 4]) { let r = play('flip', [[1, 1, 0, 0, 30], [1, 1, 1, 0, gap], [1, 1, 1, 1, 4], [1, 1, 0, 0, 20]], -30); assert.equal(r.shots, 1, `quick ${gap} ${r.seen}`); r = play('aim', [[-0.7, -0.7, 0, 0, 30], [-0.7, -0.7, 1, 0, gap], [-0.7, -0.7, 1, 1, 4], [-0.7, -0.7, 0, 0, 60], [0, 0, 0, 0, 5]], 20); assert.ok(r.shots === 1 && r.flips === 0 && Math.abs(r.c.speed) < 2, `sling ${gap} ${r.seen} ${r.c.speed}`); }
  for (const shot of ['flip', 'aim']) for (const v of [1, -0.8]) { const r = play(shot, [[v, v, 0, 0, 25], [0, 0, 0, 0, 40]], shot === 'aim' ? 20 : -30); assert.ok(r.held && !r.shots && !r.flips, `${shot} ${v} ${r.seen}`); }
  const dodge = play('flip', [[1, 1, 0, 0, 30], [1, 1, 0, 1, 4], [1, 1, 0, 0, 30]], -30); assert.ok(dodge.held && dodge.flips === 1 && dodge.c.f.z < -0.2, String(dodge.seen));
  const u = play('flip', [[1, 1, 0, 0, 50], [-1, -1, 0, 0, 5], [-1, -1, 1, 1, 4], [-1, -1, 0, 0, 20], [1, 1, 0, 0, 20]], -30); assert.ok(u.held && u.c.f.x < -0.99 && u.c.speed > 25, `${u.c.f.x} ${u.c.speed}`);
});
