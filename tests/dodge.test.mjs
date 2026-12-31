// Long Shot: rolling left, rolling right and jumping forward with the ball.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, STEP } from '../js/sim.js';
import { CAR, DODGE, FLIP } from '../js/config.js';
import { ROOFTOP } from '../net/state.js';
import { COURTS } from '../courts/roof.js';
import { pair, roofGo, gap } from './online.mjs';

const go = { steer: 0, throttle: 1, drift: false, left: false, right: false, aim: 0.5, bend: null, roll: null };
const run = (m, s, inp = go, each) => { for (let i = 0; i < Math.round(s / STEP); i++) { m.step(inp); each?.(m); } };
function driving(o = {}) { // at full speed down the middle with the ball
  const m = new Match({ practice: true, seed: 4, ...o }), c = m.cars[0]; m.phase = 'play'; Object.assign(c.p, { x: -40, y: CAR.rideHeight, z: 0 }); Object.assign(c.f, { x: 1, y: 0, z: 0 }); m.grab(c); run(m, 0.8); m.events.length = 0; return { m, c };
}
const seen = (m, type) => m.events.filter((e) => e.type === type).length;

test('left, right and forward: the car flips that way, goes faster, and the ball stays on board', () => {
  for (const [roll, side] of [[-1, -1], [0, 0], [1, 1]]) {
    const { m, c } = driving(), v = c.speed; m.step({ ...go, roll }); assert.ok(m.flipping(c) && c.flip.side === side, `${roll}`); assert.ok(c.speed > v + 2 && Math.hypot(c.v.x, c.v.z) <= (side ? DODGE.side : DODGE.top) + 0.1, `${c.speed}`);
    const x = c.p.x; run(m, 0.5); console.log(`roll ${roll}: ${(c.p.x - x).toFixed(1)} on, ${c.p.z.toFixed(1)} across`); assert.equal(m.ball.holder, c); assert.equal(seen(m, 'flip'), 1); assert.equal(seen(m, 'throw') + seen(m, 'shoot') + seen(m, 'pass'), 0);
    assert.ok(c.p.x > x + 9); assert.ok(side ? c.p.z * side > 5 : Math.abs(c.p.z) < 0.1);
  }
});
test('holding the button is one move, and the next has to wait', () => {
  const { m, c } = driving(); run(m, 1.5, { ...go, roll: 1 }); assert.equal(seen(m, 'flip'), 1);
  const n = driving(); for (let i = 0; i < 2 / STEP; i++) n.m.step({ ...go, roll: Math.floor(i / 6) % 2 ? 0 : null }); assert.ok(seen(n.m, 'flip') <= Math.ceil(2 / DODGE.rest) && seen(n.m, 'flip') > 1, `${seen(n.m, 'flip')}`); assert.equal(n.m.ball.holder, n.c); assert.ok(c.dodge.rest === 0);
});
test('one tyre: a quick tap is a roll, held for longer it is still a hook shot, and both are still a shot', () => {
  for (const [k, side] of [['left', -1], ['right', 1]]) {
    let { m, c } = driving(); run(m, DODGE.tap - 0.05, { ...go, [k]: true }); run(m, 0.6); assert.equal(m.ball.holder, c, k); assert.equal(seen(m, 'flip'), 1); assert.equal(c.flip.side, side);
    run(m, 0.1, { ...go, [k]: true }); run(m, 0.6); assert.equal(m.ball.holder, c, 'too soon for another: nothing happens, and nothing is thrown'); assert.equal(seen(m, 'flip'), 1);
    ({ m, c } = driving()); run(m, DODGE.tap + 0.1, { ...go, [k]: true }); run(m, 0.3); assert.equal(m.ball.holder, null); assert.equal(seen(m, 'flip'), 0);
  }
  for (const late of [0, 0.03]) { const { m } = driving(); run(m, 0.03, { ...go, left: true }); run(m, 0.1, { ...go, left: true, right: true }); run(m, late, { ...go, right: true }); run(m, 0.3); assert.equal(m.ball.holder, null, 'both'); assert.equal(seen(m, 'flip'), 0); }
});
test('rolling out of a shot keeps the ball, and a shot pressed during a roll comes after it, straight', () => {
  for (const roll of [-1, 0, 1]) {
    let { m, c } = driving(); const up = { ...go, left: true, right: true }; run(m, 0.3, up); assert.equal(c.arms[0].state, 'up'); run(m, 0.1, { ...up, roll }); run(m, 0.8, up); run(m, 0.5); assert.equal(m.ball.holder, c, `out of a shot ${roll}`); assert.equal(seen(m, 'flip'), 1);
    ({ m, c } = driving()); m.step({ ...go, roll }); run(m, 0.1); run(m, FLIP.time + 0.3, up); assert.deepEqual(c.arms.map((a) => a.state), ['up', 'up']); run(m, 0.2); assert.equal(m.ball.holder, null); assert.ok(!m.ball.v.k, 'no bend');
  }
});
test('without the ball the same button is the usual flip, and jumping forward with it is only for Long Shot', () => {
  const { m, c } = driving(); m.drop(9); m.step({ ...go, roll: 0 }); m.step(go); assert.ok(m.flipping(c));
  for (const shot of ['flip', 'pop']) { const { m, c } = driving({ shot }); run(m, 0.2, { ...go, aim: undefined, roll: 0 }); assert.equal(m.ball.holder, c, shot); assert.equal(seen(m, 'flip'), 0); }
});
test('a rival can still take the ball off you as you roll', () => {
  const m = new Match({ size: 1, seed: 3, humans: [0, 1] }), [a, b] = m.cars; m.phase = 'play'; Object.assign(a.p, { x: 0, z: 0 }); Object.assign(b.p, { x: -4, z: 0 }); for (const c of [a, b]) { Object.assign(c.f, { x: 1, y: 0, z: 0 }); c.p.y = CAR.rideHeight; } m.grab(a); a.safe = 0;
  m.step([{ ...go, roll: 0 }, { ...go, left: true, right: true }]); run(m, 0.2, [go, go]); assert.equal(m.ball.holder, b);
});
test('the buttons: keys, the three on the phone, and a tap between two frames', async () => {
  globalThis.addEventListener ??= () => {}; const { pad, read } = await import('../js/input.js'); pad.touch = {}; assert.equal(read(1 / 60).roll, null);
  for (const [k, v] of [['rollL', -1], ['rollF', 0], ['rollR', 1]]) { pad.touch[k] = true; assert.equal(read(1 / 60).roll, v); pad.touch[k] = false; pad.touch.quick = k; assert.equal(read(1 / 60).roll, v); assert.equal(read(1 / 60).roll, null); }
  for (const k of ['KeyR', 'Slash']) { pad.keys.add(k); assert.equal(read(1 / 60).roll, 0); pad.keys.delete(k); }
});
test('online it goes along with the other controls, and both sides see the same', () => {
  for (const roll of [-1, 0, 1, null]) assert.equal(ROOFTOP.controls.open(JSON.parse(JSON.stringify(ROOFTOP.controls.pack({ ...go, roll })))).roll, roll);
  const w = pair(Match, { shot: 'aim' }, ROOFTOP), side = (k) => (m) => { const t = Math.floor(performance.now() / 350); return { ...roofGo(k)(m), left: false, right: false, roll: t % 4 ? null : (t / 4) % 3 - 1 }; };
  for (let i = 0; i < 60 * 25; i++) w.frame(1 / 60, [side(0), side(1)]); const flips = w.events[0].filter((e) => e.type === 'flip').length; assert.ok(flips > 10, `${flips}`);
  for (let i = 0; i < 120; i++) w.frame(1 / 60, [() => ({ ...go, throttle: 0 }), () => ({ ...go, throttle: 0 })]); w.host.m.cars.forEach((c, i) => assert.ok(gap(c.p, w.guest.m.cars[i].p) < 1.5, `car ${i}`)); w.end();
});
test('the big one is flat', () => { assert.ok(!COURTS.find((c) => c.id === 'big').bumps); });
