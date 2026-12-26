import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, STEP, HOOPS, shell, inHoop, moveBall } from '../js/sim.js';
import { COURT, HOOP, CAR, FLIP, SCOOP } from '../js/config.js';

const idle = { steer: 0, throttle: 0, drift: false, left: false, right: false };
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
test('with the ball each arm works alone, holds while held, and rears the car up', () => {
  const m = new Match({ practice: true }), c = place(m, 0, 0, 1, 0);
  run(m, 2, { ...idle, left: true }); assert.equal(c.arms[0].q, 1); assert.equal(c.arms[1].th, 0);
  run(m, 2, { ...idle, left: true, right: true }); assert.equal(c.arms[1].q, 1); assert.ok(m.lift(c, 0) > 1.2);
  run(m, 1, idle); assert.equal(c.arms[0].state, 'down'); assert.equal(m.ball.holder, null);
});

test('thumb steering bends the shot smoothly, further the further you slide, and the forecast agrees', () => {
  const end = (bend) => { const m = new Match({ practice: true }), c = place(m, -40, 0, 1, 0); let l = null, z = null; run(m, 4, () => ({ ...idle, left: c.arms[0].q < 0.5 && !l, right: c.arms[0].q < 0.5 && !l, bend }), () => { if (m.ball.holder) return; l ??= m.landing(m.ball.p, m.ball.v); if (z === null && m.ball.v.y < 0 && m.ball.p.y < HOOP.y) z = m.ball.p.z; }); assert.ok(Math.abs(l.z - z) < 1, `${l.z} ${z}`); return z; };
  const z = [-1, -0.5, -0.2, 0, 0.2, 0.5, 1].map(end); console.log('steered landings', z.map(v => v.toFixed(1)).join(' '));
  for (let i = 1; i < z.length; i++) assert.ok(z[i] > z[i - 1] + 0.5); assert.ok(Math.abs(z[3]) < 0.1 && z[6] > 6 && Math.abs(z[0] + z[6]) < 0.2);
});
test('a steered shot can score with the nose off the hoop, and counts as a shot', () => {
  let n = 0; for (let q = 0.1; q < 1; q += 0.02) for (const bend of [0.4, 0.6, 0.8]) { const m = new Match({ practice: true }), a = -0.25, c = place(m, H.x - 26, 0, H.x - 26 + Math.cos(a), Math.sin(a)); let done = false; run(m, 4, () => { if (c.arms[0].q >= q) done = true; return { ...idle, left: !done, right: !done, bend }; }); if (c.stats.makes) n++; }
  assert.ok(n > 2, String(n));
});
test('a pump fake lowers the tyres, keeps the ball, and can be loaded again', () => {
  const m = new Match({ practice: true }), c = place(m, 0, 0, 1, 0), B = { ...idle, left: true, right: true, bend: 0 }, seen = [], log = () => seen.push(...m.events.splice(0).map(e => e.type));
  run(m, 0.8, B, log); assert.ok(c.arms[0].q > 0.5); run(m, 0.3, { ...idle, fake: true }, log); assert.ok(c.arms.every(a => a.state === 'down' && a.th === 0));
  run(m, 0.5, idle, log); assert.equal(m.ball.holder, c); assert.equal(seen.filter(t => t === 'fake').length, 1); assert.ok(!seen.includes('shoot') && !seen.includes('throw'));
  run(m, 0.5, B, log); run(m, 0.02, { ...idle, fake: true }, log); run(m, 0.5, B, log); assert.ok(c.arms[0].state === 'up' && c.arms[0].q > 0.2); run(m, 0.3, idle, log); assert.equal(m.ball.holder, null);
});

// ── turning ──
const away = (m) => { Object.assign(m.ball.p, { x: -60, y: 1.7, z: -36 }); m.ball.v = { x: 0, y: 0, z: 0 }; return m; };
test('holding a direction keeps turning: a quick, tight U-turn and no angle where it stalls', () => {
  const m = away(new Match({ practice: true })), c = place(m, -20, 0, 1, 0, false); run(m, 1, { ...idle, throttle: 1 }); let t = 0, wide = 0;
  while (c.f.x > -0.98 && t < 3) { m.step({ ...idle, throttle: 1, steer: 1 }); t += STEP; wide = Math.max(wide, c.p.z); } console.log(`U-turn ${t.toFixed(2)}s, ${wide.toFixed(1)} wide`); assert.ok(t < 0.95 && wide < 14);
  let turned = 0, last = Math.atan2(c.f.z, c.f.x); run(m, 4, { ...idle, throttle: 1, steer: 1 }, () => { const a = Math.atan2(c.f.z, c.f.x), d = Math.atan2(Math.sin(a - last), Math.cos(a - last)); assert.ok(d > 0.01); turned += d; last = a; }); assert.ok(turned > 11);
});

// ── picking up ──
test('driving near a loose ball is enough to pick it up', () => {
  for (const off of [-6, -4, 0, 4, 6]) { const m = new Match({ practice: true }), c = place(m, -15, off, 1, off, false); Object.assign(m.ball.p, { x: 5, y: 1.62, z: 0 }); m.ball.v = { x: 0, y: 0, z: 0 }; let got = false; run(m, 1.2, { ...idle, throttle: 1 }, () => { got ||= m.ball.holder === c; }); assert.ok(got, `missed at ${off}`); }
});

// ── flipping ──
const top = (flips, secs = 2.2) => { const m = away(new Match({ practice: true })), c = place(m, -55, 20, 1, 20, false); let hi = 0, x = c.p.x; run(m, secs, () => ({ ...idle, throttle: 1, left: flips && m.time % 0.5 < 0.1, right: flips && m.time % 0.5 < 0.1 }), () => { hi = Math.max(hi, c.speed); }); return { hi, far: c.p.x - x, c, m }; };
test('flipping is faster than driving, chains get faster, and the speed drains after', () => {
  const a = top(false), b = top(true); console.log(`driving tops ${a.hi.toFixed(0)}, flipping ${b.hi.toFixed(0)}; ${a.far.toFixed(0)} vs ${b.far.toFixed(0)} covered`);
  assert.ok(a.hi <= CAR.maxSpeed + 0.5 && b.hi > FLIP.top + 5 && b.far > a.far * 1.3);
  const m = away(new Match({ practice: true })), c = place(m, -50, 20, 1, 20, false); run(m, 0.05, { ...idle, left: true, right: true, throttle: 1 }); assert.ok(m.flipping(c) && c.speed >= FLIP.min - 1); run(m, 2, { ...idle, throttle: 1 }); assert.ok(c.speed < CAR.maxSpeed + 0.5);
});
test('one press is one flip, a slightly early press still counts, and with the ball there is no flip', () => {
  const n = (inp) => { const m = away(new Match({ practice: true })); place(m, -50, 20, 1, 20, false); let k = 0; run(m, 2, () => inp(m.time), () => { for (const e of m.events.splice(0)) if (e.type === 'flip') k++; }); return k; };
  const B = { ...idle, left: true, right: true };
  assert.equal(n(() => B), 1); assert.equal(n((t) => t < 0.1 || (t > 0.3 && t < 0.38) ? B : idle), 2);
  const m = new Match({ practice: true }), c = place(m, -30, 0, 1, 0); run(m, 0.6, { ...B, throttle: 1 }); assert.ok(!m.flipping(c) && c.arms[0].state === 'up');
});
test('one tyre rolls you round to that side, pulling back turns you about', () => {
  const go = (inp) => { const m = away(new Match({ practice: true })), c = place(m, 0, 0, 1, 0, false); run(m, 0.05, inp); run(m, 0.4, { ...idle, throttle: inp.throttle }); return c; };
  const l = go({ ...idle, throttle: 1, left: true }), r = go({ ...idle, throttle: 1, right: true }), b = go({ ...idle, throttle: -1, left: true, right: true });
  assert.ok(l.f.z < -0.6 && r.f.z > 0.6 && l.speed > 30 && r.speed > 30); assert.ok(b.f.x < -0.9 && b.v.x < -30);
});
// player at x = 0 chasing a rival who has the ball
const chase = (inp, { gap = 9, safe = 0 } = {}) => { const m = new Match({ size: 1, skill: 0, seed: 4 }), c = m.cars[0], o = m.cars[1]; m.phase = 'play'; o.bot = null; for (const [q, x] of [[c, 0], [o, gap]]) { Object.assign(q.p, { x, y: CAR.rideHeight, z: 0 }); Object.assign(q.f, { x: 1, y: 0, z: 0 }); Object.assign(q.v, { x: 20, y: 0, z: 0 }); } m.ball.p = { ...o.p, y: 3 }; m.grab(o); o.safe = safe; const step = m.stepCar.bind(m); m.stepCar = (q, i, dt) => step(q, q === o ? idle : i, dt); const seen = []; run(m, 0.8, () => inp(m.time), () => seen.push(...m.events.splice(0).map(e => e.type))); return { m, c, o, seen }; };
test('only a flip takes the ball, and it goes straight to whoever flipped', () => {
  const ram = chase(() => ({ ...idle, throttle: 1 }), { gap: 6 }); assert.ok(ram.seen.includes('bump') && !ram.seen.includes('steal') && ram.m.ball.holder === ram.o);
  const flip = chase((t) => ({ ...idle, throttle: 1, left: t < 0.1, right: t < 0.1 })); assert.ok(flip.seen.includes('steal') && flip.m.ball.holder === flip.c && flip.c.stats.steals === 1);
  const early = chase((t) => ({ ...idle, throttle: 1, left: t < 0.1, right: t < 0.1 }), { safe: 1.5 }); assert.ok(!early.seen.includes('steal'));
});
test('grabbing the ball mid-flip with the button still down does not fire a shot', () => {
  const m = new Match({ practice: true }), c = place(m, -15, 0, 1, 0, false); Object.assign(m.ball.p, { x: -2, y: 1.62, z: 0 }); m.ball.v = { x: 0, y: 0, z: 0 };
  run(m, 1, { ...idle, throttle: 1, left: true, right: true }); assert.equal(m.ball.holder, c); assert.equal(c.arms[0].state, 'down'); run(m, 0.5, { ...idle, throttle: 1 }); assert.equal(m.ball.holder, c);
});
test('a flip bats a high ball forward and blocks a shot', () => {
  const m = new Match({ practice: true }), c = place(m, 0, 0, 1, 0, false); Object.assign(m.ball.p, { x: 2, y: 5.6, z: 0.6 }); m.ball.v = { x: 0, y: 0, z: 0 };
  let bat = 0; run(m, 0.2, { ...idle, left: true, right: true }, () => { for (const e of m.events.splice(0)) if (e.type === 'bat') bat = m.ball.v.x; }); assert.ok(bat > 20);
  const n = new Match({ size: 1, seed: 2 }), d = n.cars[0]; n.phase = 'play'; n.cars[1].p.x = 50; Object.assign(d.p, { x: 0, y: CAR.rideHeight, z: 0 }); Object.assign(n.ball.p, { x: 3, y: 5, z: 0 }); n.ball.v = { x: -5, y: 10, z: 0 }; n.ball.shot = { by: n.cars[1], value: 2 }; n.step({ ...idle, left: true, right: true }); assert.equal(d.stats.blocks, 1);
});
test('a car can climb the wall, drop through the hoop and dunk', () => {
  const m = new Match({ practice: true }), c = place(m, COURT.halfL - 22, 9, COURT.halfL + 4, 9); let top = 0, phase = 0, dunk = false;
  run(m, 5, () => { // up the wall beside the hoop, turn across above it, let go
    if (phase === 0 && c.p.y > 12) phase = 1; if (phase === 1 && c.f.z < -0.7) phase = 2;
    return { ...idle, throttle: phase < 2 ? 1 : 0, steer: phase === 1 ? -1 : 0 };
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
  run(m, 60, () => ({ steer: Math.sin(m.time * 1.3) * 0.8, throttle: 1, drift: false, left: m.time % 2 < 1, right: m.time % 3 < 1 }), () => {
    for (const c of m.cars) { hi = Math.max(hi, c.p.y); shell(c.p, s); assert.ok(s.d > 0.3, 'car left the arena'); }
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
    console.log(`${size}v${size} skill ${skill}: ${m.score.join('-')} ot=${m.overtime} shots ${mk}/${sh} steals ${n.steal || 0} blocks ${n.block || 0} flips ${n.flip || 0} passes ${n.pass || 0} wrecks ${n.wreck || 0} grabs ${n.grab} t=${t | 0}`);
    assert.equal(m.phase, 'over'); assert.ok(m.score[0] + m.score[1] > 4);
  }
});
