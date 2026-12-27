// Twin Stick: a stick for the wheels on each side, and letting go is a flick.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, STEP, HOOPS } from '../js/sim.js';
import { COURT, HOOP, CAR, TWIN, FLIP } from '../js/config.js';
import { twin, readTwin, clearTwin } from '../js/twin.js';
import { free } from '../tools/person.mjs';

const H = HOOPS[0], deg = (c) => Math.atan2(c.f.z, c.f.x) * 180 / Math.PI;
// a script of [time, side or 'both', value], where null is letting go
function play(shot, script, { secs = 2, ball = false, x = -40, z = 0, v = 0, y = CAR.rideHeight, m = new Match({ practice: true, shot, twin: true, seed: 3 }), each } = {}) {
  const c = m.cars[0], s = [0, 0], f = [0, 0], n = [0, 0], seen = []; m.phase = 'play'; Object.assign(c.p, { x, y, z }); c.f = { x: 1, y: 0, z: 0 }; c.v = { x: v, y: 0, z: 0 };
  if (ball) { m.grab(c); m.ball.holdT = 1; m.events.length = 0; } else Object.assign(m.ball.p, { x: -60, y: 1.7, z: 34 });
  const todo = script.flatMap(([t, k, w]) => k === 'both' ? [[t, 0, w], [t, 1, w]] : [[t, k, w]]).sort((a, b) => a[0] - b[0]);
  for (let i = 0; i < secs / STEP; i++) {
    while (todo.length && todo[0][0] <= i * STEP + 1e-9) { const [, k, w] = todo.shift(); if (w === null) { f[k] = s[k]; n[k] = (n[k] + 1) % 4; s[k] = 0; } else s[k] = w; }
    m.step({ steer: 0, throttle: 0, twin: [...s, ...f, ...n] }); each?.(m, c, i * STEP); for (const e of m.events.splice(0)) seen.push({ at: i * STEP, ...e });
  }
  return { m, c, seen, n: (t) => seen.filter((e) => e.type === t).length };
}
const go = [0, 'both', 1];

test('each stick drives its own side: both go straight, one turns, opposite ways spin on the spot', () => {
  const a = play('flip', [go], { secs: 1.2 }).c; assert.ok(a.speed > 30 && Math.abs(a.p.z) < 0.01);
  const back = play('flip', [[0, 'both', -1]], { secs: 1 }).c; assert.ok(back.speed < -12);
  const r = play('flip', [[0, 0, 1]], { secs: 0.8 }).c, l = play('flip', [[0, 1, 1]], { secs: 0.8 }).c; assert.ok(deg(r) > 25 && deg(l) < -25 && Math.abs(deg(r) + deg(l)) < 0.1, `${deg(r)} ${deg(l)}`);
  const s = play('flip', [[0, 0, 1], [0, 1, -1]], { secs: 0.6 }).c; assert.ok(deg(s) > 80 && Math.hypot(s.p.x + 40, s.p.z) < 0.5, `${deg(s)}`);
  const b = play('flip', [[0, 0, -1]], { secs: 0.5 }).c; assert.ok(deg(b) < -10, 'left wheels back swings the nose left');
  const near = play('flip', [[0, 0, 1], [0, 1, 0.95]], { secs: 1 }).c; assert.ok(Math.abs(deg(near)) < 0.01, 'thumbs nearly level still go straight');
});
test('letting go flips that side, sliding back to the middle does not', () => {
  const l = play('flip', [go, [0.8, 0, null], [1.05, 0, 1]], { secs: 1.6 }), r = play('flip', [go, [0.8, 1, null], [1.05, 1, 1]], { secs: 1.6 });
  assert.equal(l.n('flip'), 1); assert.equal(l.seen.find((e) => e.type === 'flip').side, -1); assert.ok(deg(l.c) < -35 && deg(l.c) > -75 && Math.abs(deg(l.c) + deg(r.c)) < 0.5, `${deg(l.c)}`);
  assert.equal(play('flip', [go, [0.8, 'both', 0.5], [0.85, 'both', 0]]).n('flip'), 0); assert.equal(play('flip', [go, [0.8, 'both', 0.2], [0.85, 'both', null]]).n('flip'), 1, 'the match trusts the count: the thumbs decide what is a flick');
});
test('letting go of both is one full flip, even when one thumb is a little late', () => {
  const even = play('flip', [go, [0.8, 'both', null]], { secs: 1.3 });
  for (const gap of [0.02, 0.05, 0.1]) for (const first of [0, 1]) {
    const { c, seen } = play('flip', [go, [0.8, first, null], [0.8 + gap, 1 - first, null]], { secs: 1.3 }); assert.equal(seen.filter((e) => e.type === 'flip').at(-1).side, 0); assert.ok(Math.abs(deg(c)) < 3 && Math.abs(c.speed - even.c.speed) < 3, `${gap}: ${deg(c)} ${c.speed} ${even.c.speed}`);
  }
  assert.ok(Math.max(...[even.c.speed]) > CAR.maxSpeed); const late = play('flip', [go, [0.8, 0, null], [1.02, 1, null]], { secs: 1.6 }); assert.equal(late.n('flip'), 2, 'further apart they are two flicks');
});
test('the wheels roll on while a thumb comes back, so a flip does not swerve', () => {
  const a = play('flip', [go, [0.8, 0, null], [1.1, 0, 1]], { secs: 1.8 }), b = play('flip', [go, [0.8, 0, null], [1.0, 0, 1]], { secs: 1.8 }); assert.ok(Math.abs(deg(a.c) - deg(b.c)) < 4, `${deg(a.c)} ${deg(b.c)}`);
});
test('flicking back turns you about, one side flicked back swings you round, one each way spins you', () => {
  const u = play('flip', [go, [1, 'both', -1], [1.1, 'both', null]], { secs: 1.8 }).c; assert.ok(u.f.x < -0.99 && u.speed > 30);
  const p = play('flip', [go, [0.8, 0, -1], [0.88, 0, null]], { secs: 1.3 }), s = play('flip', [[0, 0, 1], [0, 1, -1], [0.05, 'both', null]], { secs: 1 }); assert.ok(deg(p.c) < -60, `${deg(p.c)}`); assert.ok(deg(s.c) > 80 && deg(s.c) < 110 && Math.abs(s.c.speed) < 12, `${deg(s.c)} ${s.c.speed}`);
});
test('a flick takes the ball off a rival', () => {
  const m = new Match({ size: 1, skill: 0, shot: 'flip', twin: true, seed: 4 }), o = m.cars[1]; o.bot = null; Object.assign(o.p, { x: -8, y: CAR.rideHeight, z: 0 }); m.phase = 'play'; m.grab(o); o.safe = 0; m.events.length = 0;
  const r = play('flip', [go, [0.25, 'both', null]], { m, x: -22, secs: 0.8, v: 25 }); assert.ok(r.n('steal') === 1 && m.ball.holder === r.c); assert.equal(r.n('shoot') + r.n('throw'), 0, 'and does not throw it away');
});

// ── Quick Flick ──
test('Quick Flick: letting go of both throws the ball where the ring was, one keeps it', () => {
  for (const gap of [0, 0.06]) {
    let ring = null, l = null; const r = play('flip', [go, [0.7, 0, null], [0.7 + gap, 1, null]], { ball: true, x: -30, secs: 3, each: (m, c, t) => { if (t < 0.7) ring = m.landing(m.ball.p, m.preview(c)); if (!m.ball.holder && !l) l = m.landing(m.ball.p, m.ball.v); } });
    assert.equal(r.n('throw') + r.n('shoot'), 1); assert.ok(Math.abs(l.x - ring.x) < 2.6 + gap * 40 && Math.abs(l.z - ring.z) < 0.2, `${gap}: ${l.x} vs ${ring.x}`);
  }
  const d = play('flip', [go, [0.7, 0, null], [0.95, 0, 1]], { ball: true, x: -30, secs: 1.4 }); assert.equal(d.m.ball.holder, d.c); assert.equal(d.n('flip'), 1);
  const over = play('flip', [[0, 'both', -1], [0.4, 'both', null]], { ball: true, x: 0, secs: 0.6 }); assert.ok(over.m.ball.v.x < -5 && over.seen.some((e) => e.type === 'throw'));
});
// ── Slingshot ──
test('Slingshot: further back throws further, the ring is honest, and it only goes when you let go', () => {
  const far = [0.45, 0.65, 0.85, 1].map((p) => {
    let ring = null, l = null; const r = play('aim', [[0, 'both', -p], [1, 0, null], [1.08, 1, null]], { ball: true, x: -20, secs: 1.6, each: (m, c, t) => { if (t < 1) { ring = m.landing(m.ball.p, m.preview(c)) || ring; assert.equal(m.ball.holder, c); } else if (!m.ball.holder && !l) l = m.landing(m.ball.p, m.ball.v); } });
    assert.ok(Math.abs(l.x - ring.x) < 1 && Math.abs(l.z) < 0.5, `${p}: ${l.x} vs ${ring.x}`); assert.equal(r.n('flip'), 0, 'the late thumb does not flip the car'); return l.x + 20;
  });
  console.log('slingshot range', far.map((v) => v.toFixed(0)).join(' ')); for (let i = 1; i < far.length; i++) assert.ok(far[i] > far[i - 1] + 5); assert.ok(far[0] < 26 && far[3] > 45);
});
test('Slingshot: push back up to keep the ball, flick forward to flip with it, pull unevenly to turn', () => {
  const f = play('aim', [[0, 'both', -0.7], [0.6, 'both', 0.6], [0.7, 'both', 1]], { ball: true, secs: 1.5 }); assert.equal(f.m.ball.holder, f.c); assert.equal(f.n('fake'), 1); assert.ok(f.c.speed > 15);
  const d = play('aim', [go, [0.6, 'both', null]], { ball: true, secs: 1.2 }); assert.equal(d.m.ball.holder, d.c); assert.equal(d.n('flip'), 1); assert.ok(d.c.speed < FLIP.min);
  const t = play('aim', [[0, 0, -0.4], [0, 1, -0.9]], { ball: true, secs: 1 }).c; assert.ok(deg(t) > 10 && t.arms[0].state === 'up', `${deg(t)}`);
  const again = play('aim', [[0, 'both', -0.7], [0.5, 0, null], [0.6, 1, null], [0.9, 'both', 1], [1.4, 'both', null]], { ball: true, secs: 2 }); assert.equal(again.n('flip'), 1, 'the next flick after a shot counts');
});
// ── One-Two ──
test('One-Two: a flick pops it, the next hits it, letting go unevenly is still only the pop, and leaving it keeps it', () => {
  const r = play('pop', [go, [0.6, 0, null], [0.68, 1, null], [1.0, 'both', 1], [1.4, 1, null]], { ball: true, x: -30, secs: 3 }); assert.deepEqual([r.n('pop'), r.n('smack')], [1, 1]); assert.ok(r.seen.find((e) => e.type === 'smack').at >= 1.4);
  const sloppy = play('pop', [go, [0.6, 0, null], [0.76, 1, null]], { ball: true, secs: 1 }); assert.equal(sloppy.n('smack'), 0);
  const k = play('pop', [[0, 0, 1], [0.1, 0, null]], { ball: true, secs: 3 }); assert.equal(k.m.ball.holder, k.c);
});
test('above the rim, letting go takes you down with the ball in every version', () => {
  for (const shot of ['flip', 'aim', 'pop']) { const r = play(shot, [go, [0.1, 'both', null]], { ball: true, x: H.x - 7, y: HOOP.y + 6, v: 8, secs: 2.2 }); assert.ok(r.seen.some((e) => e.type === 'basket' && e.dunk), shot + ' ' + r.seen.map((e) => e.type)); }
});
test('a flick while waiting, or before the start, does nothing later', () => {
  const m = new Match({ size: 1, skill: 0, shot: 'flip', twin: true, seed: 5 }), c = m.cars[0]; let n = 0; const seen = [], step = (v) => { m.step({ steer: 0, throttle: 0, twin: [v, v, 1, 1, n % 4, n % 4] }); seen.push(...m.events.splice(0).filter((e) => e.car === c).map((e) => e.type)); };
  while (m.phase === 'ready') { n = Math.floor(m.time * 5); step(0); } for (let i = 0; i < 40; i++) step(1); assert.ok(!seen.includes('flip'));
  m.basket(1); while (m.phase !== 'inbound') step(0); while (m.phase === 'inbound') { n = Math.floor(m.time * 5); step(0); } seen.length = 0; for (let i = 0; i < 40; i++) step(1); assert.ok(!seen.length && m.ball.holder === c, String(seen));
});

// ── the controls themselves ──
const keysFor = (frames, sling = false) => { clearTwinQuiet(); twin.sling = sling; return frames.map(([keys, n = 1]) => { let r; for (let i = 0; i < n; i++) r = readTwin(1 / 60, new Set(keys), null).twin; return r; }); };
const clearTwinQuiet = () => { globalThis.document ??= { querySelectorAll: () => [] }; clearTwin(); };
test('about-turns come out straight however unevenly the thumbs lift', () => {
  for (const gap of [0.017, 0.05, 0.1]) { const u = play('flip', [go, [1, 'both', -1], [1.1, 0, null], [1.1 + gap, 1, null], [1.32 + gap, 'both', 1]], { secs: 2 }).c; assert.ok(u.f.x < -0.997 && u.speed > 30, `${gap}: ${deg(u)}`); }
});
test('nothing jumps as a thumb crosses the middle, and rolling out of a turn does not swerve back', () => {
  const at = (r) => play('flip', [[0, 0, 1], [0, 1, r]], { secs: 1.2 }).c.speed; assert.ok(Math.abs(at(0.02) - at(-0.02)) < 3, `${at(0.02)} ${at(-0.02)}`); assert.ok(at(-0.4) < at(-0.1));
  let turnedBack = 0, w = 0; play('flip', [[0, 0, 1], [0.6, 0, null]], { secs: 1.1, each: (m, c, t) => { const now = deg(c); if (t > 0.72 && t < 1 && now > w + 0.5) turnedBack++; w = now; } }); assert.equal(turnedBack, 0);
});
test('a second flick a moment too late to pair up still happens', () => {
  for (const gap of [0.13, 0.15, 0.17, 0.2]) assert.equal(play('flip', [go, [0.8, 0, null], [0.8 + gap, 1, null]], { secs: 1.6 }).n('flip'), 2, `${gap}`);
});
test('Quick Flick: turning round at speed keeps the ball, backing up to the hoop throws it over the shoulder', () => {
  const u = play('flip', [go, [0.8, 'both', -1], [0.95, 'both', null]], { ball: true, x: -30, secs: 1.8 }); assert.equal(u.n('throw') + u.n('shoot'), 0); assert.ok(u.m.ball.holder === u.c && u.c.f.x < -0.99);
  const o = play('flip', [[0, 'both', -1], [1, 'both', null]], { ball: true, x: 0, secs: 1.3 }); assert.equal(o.n('throw') + o.n('shoot'), 1);
});
test('Slingshot: a small or uneven pull still shoots, and getting or losing the ball while backing up does nothing by itself', () => {
  for (const [a, b] of [[-0.2, -0.2], [-0.3, -0.7], [-0.7, -0.3]]) for (const first of [0, 1]) { const r = play('aim', [[0, 0, a], [0, 1, b], [0.5, first, null], [0.55, 1 - first, null]], { ball: true, x: 20, secs: 1.2 }); assert.equal(r.n('throw') + r.n('shoot'), 1, `${a} ${b} ${first}`); assert.equal(r.n('flip'), 0); }
  const m = new Match({ practice: true, shot: 'aim', twin: true, seed: 3 }); const r = play('aim', [[0, 'both', -1], [1.2, 'both', null], [1.4, 'both', -0.6]], { m, x: 0, secs: 2, each: (m, c, t) => { if (Math.abs(t - 0.5) < STEP / 2) { m.grab(c); m.ball.holdT = 0; } if (t > 0.55 && t < 1.35) assert.equal(c.arms[0].state, 'down'); } }); assert.ok(m.ball.holder === r.c && r.c.arms[0].state === 'up', 'the next pull aims');
  const l = play('aim', [[0, 'both', -0.8], [1, 'both', null]], { ball: true, x: 0, secs: 1.6, each: (m, c, t) => { if (Math.abs(t - 0.5) < STEP / 2) { m.ball.holder = null; m.ball.p.x = 40; c.noCatch = 2; } } }); assert.equal(l.n('flip'), 0); assert.ok(l.c.speed > -3, `${l.c.speed}`);
});
test('Slingshot: pulling back too soon after a flip still aims, both sides together', () => {
  for (const wait of [0.05, 0.1, 0.15, 0.2, 0.4]) for (const who of ['both', 0, 1]) {
    const r = play('aim', [go, [0.5, who, null], [0.5 + wait, 'both', -0.8], [1.3, 'both', null]], { ball: true, x: -20, secs: 2, each: (m, c) => assert.ok((c.arms[0].state === 'up') === (c.arms[1].state === 'up')) });
    assert.equal(r.n('throw') + r.n('shoot'), 1, `${wait} ${who}`); assert.ok(r.c.arms.every((a) => a.dir === 1)); const v = r.m.ball.v; assert.ok(Math.abs(v.x * r.c.f.z - v.z * r.c.f.x) < 4 && v.x * r.c.f.x + v.z * r.c.f.z > 5, `${wait} ${who}: goes where the nose points`);
  }
});
test('One-Two: taking the ball between your two thumbs is still a full flip', () => {
  const m = new Match({ size: 1, skill: 0, shot: 'pop', twin: true, seed: 4 }), o = m.cars[1]; o.bot = null; Object.assign(o.p, { x: -17, y: CAR.rideHeight, z: 0 }); m.phase = 'play'; m.grab(o); o.safe = 0; m.events.length = 0;
  const r = play('pop', [go, [0.1, 0, null], [0.18, 1, null], [0.4, 'both', 1]], { m, x: -23, secs: 0.8, v: 30 }); assert.equal(r.n('steal'), 1); assert.ok(m.ball.holder === r.c && Math.abs(deg(r.c)) < 3, `${deg(r.c)}`);
});
test('a car knocked over between your two thumbs stays knocked over', () => {
  let at = -1; const r = play('flip', [go, [0.8, 0, null], [0.88, 1, null]], { secs: 0.95, each: (m, c, t) => { if (at < 0 && t > 0.84) { at = t; c.stun = 0.6; c.v.x = -10; } } }); assert.ok(r.c.v.x < 0 && r.c.stun > 0, `${r.c.v.x}`);
});
test('Quick Flick: the bend shown is the bend thrown, whichever key comes up first', () => {
  for (const first of [0, 1]) { let k = 0; const r = play('flip', [[0, 0, 1], [0, 1, -0.1], [0.7, first, null], [0.7, 1 - first, null]], { ball: true, x: -30, secs: 0.8, each: (m, c, t) => { if (t < 0.7) k = m.preview(c).k; } }); if (r.m.ball.holder) continue; assert.ok(Math.abs(r.m.ball.v.k - k) < 1e-6 && k > 0.1); }
  const m = new Match({ practice: true, shot: 'flip', twin: true, seed: 3 }), c = m.cars[0]; m.phase = 'play'; Object.assign(c.p, { x: -30, y: CAR.rideHeight, z: 0 }); m.grab(c); m.ball.holdT = 1; // the keys: a turn key eases one side off, but both count as fully let go
  for (let i = 0; i < 60; i++) m.step({ steer: 0, throttle: 0, twin: [1, -0.1, 0, 0, 0, 0] }); const k = m.preview(c).k; m.step({ steer: 0, throttle: 0, twin: [0, 0, 1, 1, 1, 1] }); assert.ok(k > 0.1 && Math.abs(m.ball.v.k - k) < 1e-6, `${k} ${m.ball.v.k}`);
});
test('keys: letting go flicks, holding Space lets go gently, A and D turn, and a held pull sweeps', () => {
  const [a, b] = keysFor([[['KeyW', 'ArrowUp'], 12], [[], 1]]); assert.deepEqual(a.slice(0, 2), [1, 1]); assert.equal((b[4] - a[4] + 4) % 4, 1); assert.equal(b[2], 1);
  const [c, d] = keysFor([[['KeyW', 'ArrowUp'], 12], [['Space'], 1]]); assert.equal(c[4], d[4]); assert.equal(d[0], 0);
  const [e] = keysFor([[['KeyW', 'ArrowUp', 'KeyD'], 12]]); assert.ok(e[0] === 1 && e[1] < 0.1);
  const [w, ws, only] = keysFor([[['KeyW', 'ArrowUp'], 12], [['KeyW', 'KeyS', 'ArrowUp', 'ArrowDown'], 2], [['KeyS', 'ArrowDown'], 12]]); assert.equal(w[4], ws[4]); assert.equal(w[4], only[4]); assert.equal(only[0], -1, 'rolling from W to S is braking, not a flick');
  const [f, g, h] = keysFor([[['KeyS', 'ArrowDown'], 6], [['KeyS', 'ArrowDown'], 30], [[], 1]], true); assert.ok(g[0] < f[0] && f[0] <= -TWIN.pullFrom); assert.ok(h[2] <= -TWIN.pullFrom && h[3] === h[2] && h[4] !== g[4] && h[5] !== g[5]);
  const [, i0, i1, i2] = keysFor([[['KeyS'], 6], [['KeyS', 'ArrowDown'], 80], [['KeyS', 'ArrowDown'], 85], [['KeyS', 'ArrowDown'], 85]], true); assert.ok(i0[0] < -0.9 && i1[0] > -0.4 && i2[0] < -0.9 && i0[0] === i0[1], `the sweep keeps going, both sides together: ${i0[0]} ${i1[0]} ${i2[0]}`);
});
test('gamepad: a stick that springs back is a flick, one eased back is not', () => {
  const run = (ys) => { clearTwinQuiet(); let r; const from = twin.side[0].n; for (const y of ys) r = readTwin(1 / 60, new Set(), { axes: [0, -y, 0, 0], buttons: [] }).twin; return { n: (twin.side[0].n - from + 4) % 4, f: twin.side[0].f, v: r[0] }; };
  const up = [0.3, 0.8, 1, 1, 1, 1], snap = run([...up, 0.6, 0.1, 0, 0]); assert.ok(snap.n === 1 && snap.f === 1 && snap.v === 0, JSON.stringify(snap)); assert.equal(run([...up, 0.4, -0.1, 0]).n, 1, 'a little overshoot is fine');
  for (const T of [0.35, 0.5, 0.75, 1]) assert.equal(run([...up, ...Array.from({ length: Math.round(T * 60) }, (_, i) => (1 + Math.cos(Math.PI * i / T / 60)) / 2), 0, 0, 0]).n, 0, `eased back over ${T}`);
  const slow = run([...up, ...Array.from({ length: 24 }, (_, i) => 1 - i / 24), 0]); assert.equal(slow.n, 0); assert.equal(run([...up, 0.2, -0.6, -1, -1]).n, 0, 'straight into reverse is not a flick');
});
test('a pretend person with slow eyes and uneven thumbs can play all three', () => {
  for (const shot of ['flip', 'aim', 'pop']) { let a = 0, b = 0; for (const s of [1, 2, 3, 4]) { const f = free(shot, true, s, 45); a += f.basket; b += f.shoot; } console.log(`${shot}: ${a}/${b} in three minutes`); assert.ok(a >= 14 && a / b > 0.6, `${shot} ${a}/${b}`); }
});
