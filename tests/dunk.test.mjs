// The three dunk games: every way up to the rim, what it is worth, and how the other side stops it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, STEP, HOOPS } from '../js/sim.js';
import { DUNK, HOOP, THROW } from '../js/config.js';
import { button, flight, ramps } from '../js/dunk.js';

const H = HOOPS[0], idle = { steer: 0, throttle: 0, drift: false, left: false, right: false };
// a car driving straight at its hoop with the ball, `far` from it
function start(shot, far, speed, o = {}) {
  const m = new Match({ practice: true, seed: 4, ...o, shot }), c = m.cars[0]; m.phase = 'play'; for (const q of m.cars) if (q !== c) Object.assign(q.p, { x: -50, z: 25 });
  Object.assign(c.p, { x: H.x - far, y: 0.98, z: 0 }); c.f = { x: 1, y: 0, z: 0 }; c.v = { x: speed, y: 0, z: 0 }; c.u = { x: 0, y: 1, z: 0 }; m.grab(c); return m;
}
// plays for some seconds. press(t, m, car): is the button down?
function run(m, press, { secs = 5, drive = 1, each } = {}) {
  const got = [], c = m.cars[0]; for (let t = 0; t < secs; t += STEP) { const b = !!press(t, m, c); m.step({ ...idle, throttle: drive, left: b, right: b }); each?.(t, m, c); for (const e of m.events.splice(0)) got.push({ ...e, t }); if (got.some((e) => e.type === 'basket')) break; } return got;
}
const kinds = (l) => l.map((e) => e.type), basket = (l) => l.find((e) => e.type === 'basket');
const tap = (ok) => { let was = false; return (t, m, c) => (was = !was && ok(t, m, c)); }; // press for one step, whenever ok says so
const slams = (t, m, c) => m.ball.holder === c && !c.grounded && button(m, c)[1] && c.dunk.slam < 0;

test('Jump Slam: hold, let go, tap at the rim', () => {
  const m = start('jump', 42, 25), at = tap(slams), l = run(m, (t, m, c) => (t > 0.3 && t < 0.72) || at(t, m, c)), b = basket(l);
  assert.ok(b, kinds(l).join()); assert.ok(b.slam && b.pts === 2); assert.deepEqual(m.score, [2, 0]); assert.equal(m.cars[0].stats.makes, 1);
  assert.ok(kinds(l).indexOf('jump') < kinds(l).indexOf('slam'));
});
test('Jump Slam: a longer hold jumps higher, and a tap barely jumps', () => {
  const top = (hold) => { let y = 0; run(start('jump', 60, 20), (t) => t > 0.3 && t < 0.3 + hold, { secs: 2.5, each: (t, m, c) => { y = Math.max(y, c.p.y); } }); return y; };
  const [a, b, c] = [0.05, 0.25, 0.6].map(top); assert.ok(a < b && b < c, [a, b, c].join()); assert.ok(a < DUNK.low && c > HOOP.y);
});
test('Jump Slam: the dots say where it goes: gold means the slam is there', () => {
  let n = 0; for (const far of [30, 36, 42, 50, 60]) for (const hold of [0.25, 0.45]) { let good = null; const m = start('jump', far, 22), at = tap(slams), l = run(m, (t, m, c) => { if (t < 0.3 + hold) good = flight(m, c)?.good ?? good; return (t > 0.3 && t < 0.3 + hold) || at(t, m, c); }, { secs: 3.5 }); if (good) { n++; assert.ok(basket(l), `${far} ${hold}: gold, but no slam`); } }
  assert.ok(n >= 2);
});
test('taking off outside the arc is worth three', () => {
  const from = []; for (const far of [36, 40, 44, 48, 52]) { const at = tap(slams), m = start('jump', far, 30), l = run(m, (t, m, c) => (t > 0.26 && t < 0.78) || at(t, m, c)), b = basket(l); if (b) { from.push(b.pts); assert.equal(b.pts, m.cars[0].dunk.from > THROW.threeLine ? 3 : 2); } }
  assert.ok(from.length > 1);
});
test('a flip in the air on the way is a point more', () => {
  let done = false; const at = tap(slams), m = start('jump', 46, 25), l = run(m, (t, m, c) => (t > 0.26 && t < 0.78) || at(t, m, c) || (!done && !c.grounded && c.p.y > 3 && (done = true))), b = basket(l);
  assert.ok(kinds(l).includes('trick')); assert.ok(b?.slam, kinds(l).join()); assert.equal(b.tricks, 1); assert.equal(b.pts, 3);
});
test('a press a little too soon still slams', () => {
  let when = null; run(start('jump', 42, 25), (t) => t > 0.3 && t < 0.72, { each: (t, m, c) => { if (when === null && slams(t, m, c)) when = t; } }); assert.ok(when);
  const l = run(start('jump', 42, 25), (t) => (t > 0.3 && t < 0.72) || (t > when - 0.15 && t < when - 0.11)); assert.ok(basket(l)?.slam, kinds(l).join()); assert.ok(!kinds(l).includes('trick'));
});

test('Ramp Slam: up the big ramp for three, and there are three ramps at each hoop', () => {
  assert.equal(ramps.length, 6); for (const e of [0, 1]) assert.equal(ramps.filter((r) => r.end === e).length, 3);
  const at = tap(slams), m = start('ramp', 68, 28), l = run(m, (t, m, c) => (t > 0.6 && t < 0.64) || at(t, m, c)), b = basket(l); assert.ok(b?.slam, kinds(l).join()); assert.equal(b.pts, 3);
});
test('Ramp Slam: a car can sit on a ramp and drive off it, and the ball rolls down it', () => {
  for (const r of ramps) {
    const m = new Match({ practice: true, seed: 2, shot: 'ramp' }), c = m.cars[0]; m.phase = 'play'; Object.assign(c.p, { x: r.x - r.dx * 3, y: r.high + 2, z: r.z - r.dz * 3 }); Object.assign(m.ball.p, { x: r.x - r.dx * 2, y: r.high + 4, z: r.z - r.dz * 2 }); c.noCatch = 9;
    let on = false; for (let i = 0; i < 120 * 4; i++) { m.step(i < 120 ? idle : { ...idle, throttle: 1 }); on ||= c.grounded && c.p.y > 1.8; assert.ok(Number.isFinite(c.p.x + c.p.y + m.ball.p.y)); assert.ok(c.p.y > 0.3 && m.ball.p.y > 0.5, 'nothing sinks into it'); } assert.ok(on, 'it stood on the ramp');
  }
});

test('Alley-Oop: lob it, jump for it, and it goes in by itself', () => {
  let went = false; const m = start('oop', 62, 25), l = run(m, (t, m, c) => (t > 0.3 && t < 0.34) || (m.ball.oop && c.grounded && t > 0.5 && !went && button(m, c)[1] && (went = true))), k = kinds(l), b = basket(l);
  assert.ok(k.indexOf('lob') >= 0 && k.indexOf('lob') < k.indexOf('jump') && k.indexOf('jump') < k.indexOf('meet') && k.indexOf('meet') < k.indexOf('slam'), k.join()); assert.ok(b.oop && b.slam); assert.equal(b.pts, 3, 'lobbed from outside the arc');
});
test('Alley-Oop: a lob nobody goes for just comes down', () => {
  const m = start('oop', 50, 0), l = run(m, (t) => t > 0.3 && t < 0.34, { secs: 6, drive: -0.2 }); assert.ok(kinds(l).includes('lob')); assert.ok(!basket(l)); assert.equal(m.ball.oop, null); assert.ok(m.ball.p.y < 8);
});
test('Alley-Oop: a team-mate can finish it', () => {
  const m = start('oop', 52, 0, { practice: false, size: 2, skill: 0 }), [a, b] = m.cars; for (const q of m.cars) q.bot = null; let up = false; Object.assign(b.p, { x: H.x - 34, y: 0.98, z: 2 }); b.f = { x: 1, y: 0, z: 0 }; b.v = { x: 14, y: 0, z: 0 };
  const inp = m.cars.map(() => idle), got = []; for (let t = 0; t < 5 && !got.some((e) => e.type === 'basket'); t += STEP) { const now = m.ball.oop && b.grounded && !up && button(m, b)[1]; if (now) up = true; const lob = t > 0.3 && t < 0.34; inp[a.id] = { ...idle, left: lob, right: lob }; inp[b.id] = { ...idle, throttle: m.ball.oop ? 0.6 : 0, steer: 0, left: now, right: now }; m.step(inp); got.push(...m.events.splice(0)); }
  const e = got.find((q) => q.type === 'basket'); assert.ok(e?.oop, kinds(got).join()); assert.equal(e.by, b); assert.equal(e.assist, a);
});

test('a flip near somebody in the air goes up and knocks it loose', () => {
  const m = start('jump', 40, 22, { practice: false, size: 1, skill: 0 }), [c, d] = m.cars; c.bot = d.bot = null; c.safe = 0; let pressed = false; const got = [];
  for (let t = 0; t < 3; t += STEP) { const b = t > 0.3 && t < 0.72; if (t < 1) { Object.assign(d.p, { x: H.x - 10, y: 0.98, z: 3 }); Object.assign(d.v, { x: 0, y: 0, z: 0 }); d.f = { x: -1, y: 0, z: 0 }; } const go = !pressed && t > 1.02 && button(m, d)[0] === 'Block'; if (go) pressed = true; m.step([{ ...idle, throttle: 1, left: b, right: b }, { ...idle, left: go, right: go }]); got.push(...m.events.splice(0)); if (got.some((e) => e.type === 'block')) break; }
  assert.ok(pressed && kinds(got).includes('leap')); assert.ok(kinds(got).includes('block'), kinds(got).join()); assert.notEqual(m.ball.holder, c); assert.equal(d.stats.blocks, 1);
});
test('there is no shooting in these games: on the ground the button never throws at the hoop', () => {
  for (const shot of DUNK.games) { const l = run(start(shot, 30, 0), (t) => t > 0.4 && t < 0.44, { secs: 1, drive: 0 }); assert.ok(!kinds(l).includes('shoot') && !kinds(l).includes('pop'), `${shot}: ${kinds(l)}`); }
});
test('the other games are as they were: no ramps, no slams', () => {
  for (const shot of ['aim', 'flip', 'pop']) { const m = new Match({ shot, size: 1, skill: 2, minutes: 1, allBots: true, seed: 6 }), k = new Set(); for (let i = 0; i < 120 * 40; i++) { m.step(idle); for (const e of m.events.splice(0)) k.add(e.type); } for (const e of ['jump', 'slam', 'lob', 'leap', 'trick']) assert.ok(!k.has(e), `${shot}: ${e}`); assert.equal(m.ramps, null); }
});
for (const shot of DUNK.games) for (const size of [1, 3]) test(`computer drivers play a whole match of ${shot}, ${size} a side`, () => {
  const m = new Match({ shot, size, skill: 1, minutes: 3, allBots: true, seed: 12 }); let n = 0, made = 0, dunks = 0; while (m.phase !== 'over' && n++ < 120 * 900) { m.step(idle); for (const e of m.events.splice(0)) if (e.type === 'basket') { made++; dunks += !!e.slam; } }
  assert.equal(m.phase, 'over'); for (const s of m.score) assert.ok(s >= 1 && s <= 70, `score ${m.score}`); assert.ok(dunks >= made * 0.5, `${dunks} slams of ${made}`); for (const c of m.cars) assert.ok(Number.isFinite(c.p.x + c.p.y + c.p.z));
});
