// The computer drivers of Twin Stick, in situations with one clear answer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, STEP, HOOPS, flat, steerToward } from '../twinstick/js/sim.js';
import { CAR } from '../twinstick/js/config.js';
import { think } from '../twinstick/js/bots.js';
import { COURTS } from '../courts/roof.js';

// spots: [car, x, z, heading in degrees, speed]. Cars that are not named stand far away, and nobody drives the ones in `still`
function scene(shot, skill, spots, { size = 1, ball = null, still = [], seed = 5, court = 'home' } = {}) {
  const m = new Match({ size, skill, shot, seed, court, allBots: true }); m.phase = 'play';
  for (const [i, x, z, deg = 0, v = 0] of spots) { const c = m.cars[i], a = deg * Math.PI / 180; Object.assign(c.p, { x, y: CAR.rideHeight, z }); c.f = { x: Math.cos(a), y: 0, z: Math.sin(a) }; c.v = { x: c.f.x * v, y: 0, z: c.f.z * v }; c.speed = v; }
  for (const i of still) m.cars[i].bot = null; if (ball !== null) { m.grab(m.cars[ball]); m.cars[ball].safe = 0; m.ball.holdT = 1; } m.events.length = 0; return m;
}
const none = { steer: 0, throttle: 0 };
function run(m, secs, each) { const seen = []; for (let i = 0; i < secs / STEP; i++) { m.step(none); for (const e of m.events.splice(0)) seen.push({ at: i * STEP, ...e }); if (each?.(m, i * STEP) === false) break; } return seen; }
const H = HOOPS[0];

test('open in front of the hoop they shoot soon, and good drivers mostly score', () => {
  for (const shot of ['flip', 'aim']) for (const skill of [0, 2]) {
    let shots = 0, made = 0; for (let seed = 1; seed <= 12; seed++) { const m = scene(shot, skill, [[0, 30, 6, -10, 20], [1, -60, 30]], { ball: 0, still: [1], seed }), seen = run(m, 6, (m) => m.phase === 'play'); shots += seen.some((e) => ['shoot', 'basket'].includes(e.type) && e.at < 4.5); made += seen.some((e) => e.type === 'basket' && e.team === 0); }
    assert.ok(shots >= 11, `${shot} ${skill}: ${shots} tries`); if (skill) assert.ok(made >= 7, `${shot}: ${made} made`);
  }
});
test('a rival flips at them from behind: they roll away with the ball on board, with the same two sticks a person has', () => {
  for (const shot of ['flip', 'aim']) {
    let rolls = 0, kept = 0; for (let seed = 1; seed <= 20; seed++) {
      const m = scene(shot, 2, [[0, -20, 0, 0, 30], [1, -36, 3, -8, 36]], { ball: 0, still: [1], seed }), o = m.cars[1]; let rolled = false;
      for (let i = 0; i < 1 / STEP; i++) { const a = steerToward(o, m.cars[0].p.x - o.p.x, m.cars[0].p.z - o.p.z); m.step({ steer: Math.max(-1, Math.min(1, a * 2)), throttle: 1, left: i > 12 && i < 20, right: i > 12 && i < 20, direct: true }); for (const e of m.events.splice(0)) rolled ||= e.type === 'flip' && e.car.id === 0; if (m.phase !== 'play') break; }
      rolls += rolled; kept += rolled && m.owner === m.cars[0];
    }
    assert.ok(rolls >= 6, `${shot}: rolled ${rolls} times`); assert.ok(kept >= rolls * 0.5, `${shot}: kept it ${kept} of ${rolls}`);
  }
});
test('after a dodge the sticks are put down again, and what they remember is plain and small', () => {
  const m = new Match({ size: 3, skill: 2, shot: 'flip', seed: 8, allBots: true }); let used = 0, idle = 0;
  run(m, 60, (m) => { for (const c of m.cars) { if (c.sticks) { used++; if (!c.bot.dg) idle++; } for (const k in c.bot) { assert.match(k, /^[a-zA-Z]\w{0,15}$/); assert.ok(c.bot[k] === undefined || typeof c.bot[k] !== 'object', k); } } });
  assert.ok(used > 0, 'they dodge'); assert.equal(idle, 0); assert.ok(Object.keys(m.cars[0].bot).length < 45);
});
test('Quick Flick: a hoop behind them at speed is an about-turn that keeps the ball', () => {
  let turned = 0; for (let seed = 1; seed <= 10; seed++) { const m = scene('flip', 2, [[0, 10, 0, 180, 30], [1, -60, 30]], { ball: 0, still: [1], seed }), seen = run(m, 0.5); turned += seen.some((e) => e.type === 'flip' && e.back) && m.owner === m.cars[0] && m.cars[0].f.x > 0.5; } assert.ok(turned >= 7, String(turned));
});
test('Slingshot: alone and at speed they carry it in from above, or slow down for the shot, and it counts', () => {
  let slams = 0, made = 0; for (let seed = 1; seed <= 12; seed++) { const m = scene('aim', 2, [[0, 32, 0, 0, 32], [1, -60, 30]], { ball: 0, still: [1], seed }); let at = null; const seen = run(m, 7, (m) => { const c = m.cars[0]; if (m.owner === c) at = { D: flat(c.p, H), v: c.speed }; return m.phase === 'play'; }); made += seen.some((e) => e.type === 'basket' && e.team === 0); if (at.D < 5) slams++; else assert.ok(at.v < 14, `a flat shot at ${at.v} from ${at.D}`); } assert.ok(slams >= 6, `${slams} slams`); assert.ok(made >= 10, `${made} made`);
});
test('somebody dribbles straight at them: they turn to face them and take the ball, they do not run along in front', () => {
  for (const shot of ['flip', 'aim']) { let got = 0; for (let seed = 1; seed <= 8; seed++) { const m = scene(shot, 2, [[1, 40, 0, 180, 25], [0, -10, 0, 0, 0]], { ball: 1, still: [1], seed }), a = m.cars[1]; let took = false; for (let i = 0; i < 6 / STEP && !took && m.phase === 'play'; i++) { const h = HOOPS[1]; m.step({ steer: steerToward(a, h.x - a.p.x, h.z - a.p.z) * 2, throttle: flat(a.p, h) > 34 ? 0.8 : 0, direct: true }); took = m.events.splice(0).some((e) => e.type === 'steal' && e.car.id === 0); } got += took; } assert.ok(got >= 6, `${shot}: ${got} of 8`); }
});
test('a team-mate who has the ball is left alone, and nobody stands on top of them', () => {
  const m = scene('flip', 1, [[0, -20, 0, 0, 0], [1, -24, 5], [2, 20, 0, 180], [3, 30, 10, 180]], { size: 2, ball: 0, still: [0] }); run(m, 2.5, (m) => { m.cars[0].safe = 9; }); assert.equal(m.owner, m.cars[0]); assert.ok(flat(m.cars[1].p, m.cars[0].p) > 12, String(flat(m.cars[1].p, m.cars[0].p)));
});
test('an empty head, in the middle of anything, is fine', () => {
  for (const shot of ['flip', 'aim']) for (const bot of [{}, { mode: '', t: 0, seed: 0.3 }]) for (const phase of ['ready', 'play', 'goal', 'inbound', 'over']) { const m = scene(shot, 1, [[0, 10, 5, 40, 20], [1, 20, 5, 180, 20]], { ball: 0 }); if (shot === 'aim') m.cars[0].arms[0].state = m.cars[0].arms[1].state = 'up'; m.phase = phase; m.conceded = 0; for (const c of m.cars) { c.bot = { ...bot }; const o = think(m, c, STEP); assert.ok(Number.isFinite(o.steer) && Number.isFinite(o.throttle)); } }
});
test('on every court both sides find the hoop within a minute', () => {
  for (const { id } of COURTS) { const m = new Match({ size: 1, skill: 1, shot: 'aim', seed: 3, court: id, allBots: true }), n = [0, 0]; for (const e of run(m, 60)) if (e.type === 'basket') n[e.team]++; assert.ok(n[0] > 0 && n[1] > 0, `${id}: ${n}`); }
});
