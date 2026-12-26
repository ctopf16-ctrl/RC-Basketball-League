import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, STEP, shell, strike, moveBall } from '../bigair/js/sim.js';
import { HOOP, CAR, BALL } from '../bigair/js/config.js';
const idle = { x: 0, y: 0, jump: false, jets: false };
const run = (m, s, inp = idle, each) => { for (let i = 0; i < s / STEP; i++) { m.step(typeof inp === 'function' ? inp(m) : inp); each && each(m); } };
const free = () => { const m = new Match({ practice: true, seed: 4 }); m.phase = 'play'; return m; };

test('a jump into the underside of the ball sends up a tall arc', () => {
  const m = free(), c = m.cars[0]; Object.assign(m.ball.p, { x: c.p.x, y: 6.5 }); let top = 0;
  run(m, 2, (m) => ({ ...idle, jump: m.time < 0.2 }), () => { top = Math.max(top, m.ball.p.y); }); console.log('arc', top.toFixed(1)); assert.ok(top > 15);
});
test('driving into a resting ball throws a rainbow, and some speeds score', () => {
  let made = [], peak = 0; for (let d = 6; d < 30; d += 1) { const m = free(), c = m.cars[0]; c.p.x = -d; Object.assign(m.ball.p, { x: 0, y: BALL.radius }); run(m, 4, { ...idle, x: 1 }, () => { peak = Math.max(peak, m.ball.p.y); for (const e of m.events.splice(0)) if (e.type === 'basket') made.push(d); }); }
  console.log('run-ups that score from halfway', made.join(' '), 'peak', peak.toFixed(1)); assert.ok(peak > 20 && made.length > 0 && made.length < 14);
});
test('the ball only counts on the way down', () => {
  const p = { x: HOOP.x, y: 8 }, v = { x: 0, y: 45 }; let hi = 0; for (let i = 0; i < 200; i++) { moveBall(p, v, STEP); hi = Math.max(hi, p.y); } assert.ok(hi < HOOP.y);
  const m = free(); Object.assign(m.ball.p, { x: HOOP.x, y: 22 }); run(m, 1.2); assert.equal(m.score[0], 2);
});
test('hitting from under the centre lifts more than hitting on top', () => {
  const lo = strike({ x: 0, y: 0 }, 0.7, 0.71, { x: 25, y: 5 }), hi = strike({ x: 0, y: 0 }, 0.8, -0.6, { x: 25, y: 5 }); assert.ok(lo.y > 20 && hi.y < 0);
});
test('cars climb walls, fly on jets and come back onto their wheels', () => {
  const m = free(), c = m.cars[0]; let top = 0; m.ball.p.x = -20; run(m, 3, { ...idle, x: 1 }, () => { top = Math.max(top, c.p.y); }); console.log('climb', top.toFixed(1)); assert.ok(top > 12);
  const f = free(), d = f.cars[0]; top = 0; run(f, 1.6, (m) => ({ x: 0, y: 1, jump: m.time < 0.2, jets: true }), () => { top = Math.max(top, d.p.y); }); console.log('flew', top.toFixed(1)); assert.ok(top > 14 && top < 47);
  run(f, 4); assert.ok(d.grounded && Math.abs(Math.sin(d.a)) < 0.2 && Math.cos(d.a) * d.m > 0.9);
});
test('turning round is quick', () => { const m = free(), c = m.cars[0]; m.ball.p.x = 40; run(m, 0.6, { ...idle, x: 1 }); assert.ok(c.v.x > 15); run(m, 0.3, { ...idle, x: -1 }); assert.ok(c.v.x < 0 && c.m === -1); });
test('wild driving never leaves the court', () => {
  const m = new Match({ seed: 9, skill: 2, size: 2 }), o = {};
  run(m, 90, (m) => ({ x: Math.sin(m.time * 1.7), y: Math.cos(m.time * 2.3), jump: m.time % 0.7 < 0.2, jets: m.time % 3 < 1.6 }), () => { for (const c of m.cars) { assert.ok(Number.isFinite(c.p.x + c.a + c.v.y)); assert.ok(shell(c.p.x, c.p.y, o).d > 0.3); } assert.ok(shell(m.ball.p.x, m.ball.p.y, o).d > 1.4, `ball ${o.d}`); m.events.length = 0; });
});
test('bot games finish with believable scores', () => {
  for (const size of [1, 2]) for (const skill of [0, 1, 2]) { const T = []; for (const seed of [3, 14, 25]) {
    const m = new Match({ size, skill, minutes: 3, allBots: true, seed: seed + skill }), n = {}; let t = 0; while (m.phase !== 'over' && t < 1200) { m.step(idle); t += STEP; for (const e of m.events.splice(0)) n[e.type] = (n[e.type] || 0) + 1; }
    T.push(`${m.score.join('-')}${m.overtime ? ' ot' : ''} (hits ${n.hit}, alley ${m.cars.reduce((a, c) => a + c.stats.alleys, 0)}, 3s ${m.cars.reduce((a, c) => a + c.stats.threes, 0)}, blocks ${n.block || 0}, own ${m.score[0] + m.score[1] - m.cars.reduce((a, c) => a + c.stats.pts, 0)})`); assert.equal(m.phase, 'over'); assert.ok(m.score[0] + m.score[1] > 1 && m.score[0] + m.score[1] < 60);
  } console.log(`${size}v${size} skill ${skill}: ${T.join('  ')}`); }
});
