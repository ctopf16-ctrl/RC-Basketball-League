import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, STEP, HOOPS, shell, inHoop, moveBall } from '../js/sim.js';
import { COURT, HOOP, CAR } from '../js/config.js';

const idle = { steer: 0, throttle: 0, boost: false, drift: false, left: false, right: false };
const run = (m, s, inp = idle, each) => { for (let i = 0; i < s / STEP; i++) { m.step(typeof inp === 'function' ? inp(m) : inp); each && each(m); } };
const place = (m, x, z, tx, tz, hold = true) => { const c = m.cars[0]; const l = Math.hypot(tx - x, tz - z); Object.assign(c.p, { x, y: CAR.rideHeight, z }); Object.assign(c.f, { x: (tx - x) / l, y: 0, z: (tz - z) / l }); Object.assign(c.v, { x: 0, y: 0, z: 0 }); m.phase = 'play'; if (hold) m.grab(c); return c; };
const H = HOOPS[0];
// hold the chosen tyres until they reach power q, let go, and watch
function shot(x, z, q, { left = true, right = true, turn = 0 } = {}) {
  const m = new Match({ practice: true, seed: 5 }), a = Math.atan2(-z, H.x - x) + turn, c = place(m, x, z, x + Math.cos(a), z + Math.sin(a)), seen = []; let done = false;
  run(m, 5, () => { if (Math.max(c.arms[0].q, c.arms[1].q) >= q) done = true; return { ...idle, left: left && !done, right: right && !done }; }, () => seen.push(...m.events.splice(0)));
  return seen;
}
const made = (e) => e.some(e => e.type === 'basket');

test('every distance has a power that scores, and at most a third of the range does', () => {
  for (const d of [14, 18, 24, 30, 38, 46]) {
    let n = 0; for (let q = 0.05; q < 1; q += 0.02) if (made(shot(H.x - d, 0, q))) n++;
    console.log(`from ${d}: ${n}/48 power levels score`); assert.ok(n >= 2 && n <= 16, `${d}: ${n}`);
  }
});
test('no aim assist: point the nose wrong and it misses', () => {
  const best = []; for (let q = 0.05; q < 1; q += 0.02) if (made(shot(H.x - 26, 0, q))) best.push(q);
  assert.ok(best.every(q => !made(shot(H.x - 26, 0, q, { turn: 0.35 }))));
});
test('left and right tyres bend the ball opposite ways', () => {
  const end = (o) => { const m = new Match({ practice: true }), c = place(m, 0, 0, 1, 0); let done = false, z = 0; run(m, 1.6, () => { if (Math.max(c.arms[0].q, c.arms[1].q) >= 0.5) done = true; return { ...idle, left: o.left && !done, right: o.right && !done }; }, () => { if (Math.abs(m.ball.p.z) > Math.abs(z)) z = m.ball.p.z; }); return z; };
  const l = end({ left: 1 }), r = end({ right: 1 }), b = end({ left: 1, right: 1 }); console.log('widest: left', l.toFixed(1), 'right', r.toFixed(1), 'both', b.toFixed(1));
  assert.ok(l > 2 && r < -2 && Math.abs(b) < 0.5);
});
test('each arm works alone, holds while held, and rears the car up', () => {
  const m = new Match({ practice: true }), c = place(m, 0, 0, 1, 0, false); m.ball.p.x = -40;
  run(m, 2, { ...idle, left: true }); assert.equal(c.arms[0].q, 1); assert.equal(c.arms[1].th, 0);
  run(m, 2, { ...idle, left: true, right: true }); assert.equal(c.arms[1].q, 1); assert.ok(m.lift(c, 0) > 1.2);
  let top = 0; run(m, 1, idle, () => { top = Math.max(top, c.p.y); }); assert.equal(c.arms[0].state, 'down'); assert.ok(top > 2.5, `hop ${top}`);
});
test('a swung tyre bats a loose ball forward', () => {
  const m = new Match({ practice: true }), c = place(m, 0, 0, 1, 0, false); let bat = 0;
  run(m, 1, { ...idle, left: true, right: true }); Object.assign(m.ball.p, { x: 2, y: 5.2, z: 0.6 }); Object.assign(m.ball.v, { x: 0, y: 0, z: 0 });
  run(m, 0.3, idle, () => { for (const e of m.events.splice(0)) if (e.type === 'bat') bat = m.ball.v.x; }); console.log('bat speed', bat); assert.ok(bat > 10);
});
test('a car can climb the wall, drop through the hoop and dunk', () => {
  const m = new Match({ practice: true }), c = place(m, COURT.halfL - 22, 9, COURT.halfL + 4, 9); let top = 0, phase = 0, dunk = false;
  run(m, 5, () => { // up the wall beside the hoop, turn across above it, let go
    if (phase === 0 && c.p.y > 14) phase = 1; if (phase === 1 && c.p.z < 4) phase = 2;
    return { ...idle, throttle: [1, 0.6, 0][phase], boost: phase === 0, steer: phase === 1 && c.f.z > -0.9 && c.grounded ? -1 : 0 };
  }, () => { top = Math.max(top, c.p.y); for (const e of m.events.splice(0)) if (e.type === 'basket' && e.dunk) dunk = true; });
  console.log('climbed to', top.toFixed(1), 'dunk by driving', dunk); assert.ok(top > HOOP.y + 3 && dunk);
  const n = new Match({ practice: true }), d = place(n, H.x, 0, 90, 0); d.p.y = 16; let ok = false, low = 99;
  run(n, 1.1, idle, () => { low = Math.min(low, d.p.y); for (const e of n.events.splice(0)) if (e.type === 'basket') ok = e.dunk; }); assert.ok(ok && low < 6, `${ok} ${low}`);
});
test('the net blocks cars and balls coming up from below', () => {
  const p = { x: H.x, y: 4, z: 0 }, v = { x: 0, y: 30, z: 0 }; let hi = 0; for (let i = 0; i < 200; i++) { moveBall(p, v, STEP); hi = Math.max(hi, p.y); } assert.ok(hi < HOOP.y);
  assert.ok(inHoop(COURT.halfL - 1, 4) && !inHoop(COURT.halfL - 9, 0));
});
test('cars stay bounded and everything stays inside', () => {
  const m = new Match({ size: 1, seed: 3 }); let hi = 0; const s = {};
  run(m, 60, () => ({ steer: Math.sin(m.time * 1.3) * 0.8, throttle: 1, boost: true, drift: false, left: m.time % 2 < 1, right: m.time % 3 < 1 }), () => {
    m.cars[0].boost = 100; for (const c of m.cars) { hi = Math.max(hi, c.p.y); shell(c.p, s); assert.ok(s.d > 0.3, 'car left the arena'); }
    shell(m.ball.p, s); assert.ok(s.d > 0, 'ball left the arena'); assert.ok(Number.isFinite(m.ball.p.x));
  });
  assert.ok(hi < CAR.maxHeight + 1.5, `max height ${hi}`);
});
test('steering right turns right', () => {
  const m = new Match({ practice: true }); m.phase = 'play'; run(m, 0.5, { ...idle, steer: 1, throttle: 1 });
  assert.ok(m.cars[0].f.z > 0.3); // facing +x, right is +z
});
test('bot games finish with believable scores', () => {
  for (const size of [1, 2, 3]) for (const skill of [0, 1, 2]) {
    const m = new Match({ size, skill, minutes: 3, allBots: true, seed: 11 + size * 10 + skill }); const n = {};
    let t = 0; while (m.phase !== 'over' && t < 900) { m.step(idle); t += STEP; for (const e of m.events.splice(0)) n[e.type] = (n[e.type] || 0) + 1; }
    const sh = m.cars.reduce((a, c) => a + c.stats.shots, 0), mk = m.cars.reduce((a, c) => a + c.stats.makes, 0);
    console.log(`${size}v${size} skill ${skill}: ${m.score.join('-')} ot=${m.overtime} shots ${mk}/${sh} steals ${n.steal || 0} blocks ${n.block || 0} bats ${n.bat || 0} passes ${n.pass || 0} wrecks ${n.wreck || 0} grabs ${n.grab} t=${t | 0}`);
    assert.equal(m.phase, 'over'); assert.ok(m.score[0] + m.score[1] > 4);
  }
});
