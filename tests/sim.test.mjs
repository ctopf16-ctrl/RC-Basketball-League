import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, STEP, HOOPS, shell, inHoop, moveBall } from '../js/sim.js';
import { Match as Twin } from '../twinstick/js/sim.js';
import { COURT, HOOP, CAR, FLIP, SCOOP, RESTART } from '../js/config.js';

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

test('every distance has an aim that scores, and most aims miss', () => {
  for (const d of [14, 18, 24, 30, 38, 46]) {
    let n = 0; for (let q = 0.05; q < 1; q += 0.02) if (made(shot(H.x - d, 0, q))) n++;
    console.log(`from ${d}: ${n}/48 aims score`); assert.ok(n >= 4 && n <= 24, `${d}: ${n}`);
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
test('holding a direction keeps turning: a steady U-turn, not a snap, and no angle where it stalls', () => {
  const m = away(new Match({ practice: true })), c = place(m, -20, 0, 1, 0, false); run(m, 1, { ...idle, throttle: 1 }); let t = 0, wide = 0;
  while (c.f.x > -0.98 && t < 3) { m.step({ ...idle, throttle: 1, steer: 1 }); t += STEP; wide = Math.max(wide, c.p.z); } console.log(`U-turn ${t.toFixed(2)}s, ${wide.toFixed(1)} wide`); assert.ok(t > 0.95 && t < 1.4 && wide < 21);
  let turned = 0, last = Math.atan2(c.f.z, c.f.x); run(m, 4, { ...idle, throttle: 1, steer: 1 }, () => { const a = Math.atan2(c.f.z, c.f.x), d = Math.atan2(Math.sin(a - last), Math.cos(a - last)); assert.ok(d > 0.01); turned += d; last = a; }); assert.ok(turned > 9);
});

test('the car goes where it points: no slide in a turn, a real slide with drift held, and speed kept coming out', () => {
  const m = away(new Match({ practice: true })), c = place(m, -45, 0, 1, 0, false), slip = () => Math.atan2(Math.abs(c.v.z * c.f.x - c.v.x * c.f.z), Math.abs(c.speed)) * 180 / Math.PI; let a = 0, b = 0;
  run(m, 1.2, { ...idle, throttle: 1 }); assert.ok(c.speed > 35); run(m, 1, { ...idle, throttle: 1, steer: 1 }, () => { a = Math.max(a, slip()); }); run(m, 0.5, { ...idle, throttle: 1, steer: 1, drift: true }, () => { b = Math.max(b, slip()); });
  console.log(`slip: turning ${a.toFixed(1)}, drifting ${b.toFixed(1)} degrees`); assert.ok(a < 2 && b > 25); let last = slip(), jerk = 0; run(m, 0.45, { ...idle, throttle: 1 }, () => { const s = slip(); jerk = Math.max(jerk, (last - s) / STEP); last = s; }); console.log(`straightens at most ${jerk.toFixed(0)} degrees a second`); assert.ok(jerk < 900, String(jerk)); assert.ok(slip() < 3 && c.speed > 20, String(c.speed));
});

// ── aiming ──
test('every shot leaves at the same high angle, aiming up only sends it further, and nothing charges', () => {
  const go = (aim, hold, speed = 0) => { const m = new Match({ practice: true }), c = place(m, -40, 0, 1, 0); c.v.x = speed; run(m, hold, { ...idle, left: true, right: true, aim }); const from = m.ball.p.x; m.step({ ...idle, aim }); while (m.ball.holder) m.step({ ...idle, aim }); const v = m.ball.v, l = m.landing(m.ball.p, v); return { deg: Math.atan2(v.y, v.x) * 180 / Math.PI, far: l ? l.x - from : 0 }; };
  const a = [0.1, 0.4, 0.7, 1].map(q => go(q, 0.4)); console.log('aim', a.map(x => `${x.deg.toFixed(1)}° ${x.far.toFixed(0)}`).join(', '));
  for (let i = 1; i < 4; i++) assert.ok(Math.abs(a[i].deg - a[0].deg) < 1.5 && a[i].deg > 58 && a[i].far > a[i - 1].far + 6);
  for (const v of [-10, 15, 30, 45]) { const b = go(0.4, 0.4, v); assert.ok(Math.abs(b.deg - a[0].deg) < 3 && Math.abs(b.far - a[1].far) < 0.5, `driving at ${v}: ${b.deg} ${b.far}`); }
  const long = go(0.4, 3); assert.ok(Math.abs(long.far - a[1].far) < 0.5, 'holding longer must not change the shot');
});
test('a shot comes down where it pointed when you let go, however fast the car is going, bent or straight', () => {
  for (const bend of [null, 0, 0.7, -1]) for (const aim of [0.1, 0.5, 0.9]) for (const speed of [0, 15, 30, 45]) {
    const m = new Match({ practice: true }), c = place(m, -45, 0, 1, 0), B = { ...idle, throttle: 1, aim, bend }; c.v.x = speed; run(m, 0.4, { ...B, left: true, right: true }); const at = m.landing(m.ball.p, m.preview(c));
    while (m.ball.holder) m.step(B); const l = m.landing(m.ball.p, m.ball.v), off = Math.hypot(l.x - at.x, l.z - at.z); assert.ok(off < 0.6, `bend ${bend}, aim ${aim}, at ${speed}: ${off.toFixed(2)} off`);
  }
});
test('the aim can be changed while holding, both ways', () => {
  const m = new Match({ practice: true }), c = place(m, 0, 0, 1, 0), B = { ...idle, left: true, right: true }; run(m, 0.4, { ...B, aim: 1 }); assert.ok(c.arms[0].q > 0.98); run(m, 0.4, { ...B, aim: 0.2 }); assert.ok(Math.abs(c.arms[0].q - 0.2) < 0.02 && m.ball.holder === c);
});

// ── Flip Shot ──
const B2 = { ...idle, left: true, right: true };
const trick = (shot, x, v = 0) => { const m = new Match({ practice: true, shot }), c = place(m, x, 0, H.x, 0); c.v.x = v; run(m, 0.3, { ...idle, throttle: v / 32.4 }); c.v.x = v || c.v.x; m.events.length = 0; return { m, c }; };
test('Flip Shot: one tap flips the car and throws the ball, and speed sets the distance', () => {
  const far = [0, 15, 32].map((v) => { const { m, c } = trick('flip', -45, v), l = m.landing(m.ball.p, m.preview(c)), x = m.ball.p.x; m.step({ ...B2, throttle: v / 32 }); assert.ok(m.flipping(c) && !m.ball.holder); const k = m.landing(m.ball.p, m.ball.v); assert.ok(Math.abs(k.x - l.x) < 1.5, 'the ring tells the truth'); return l.x - x; });
  console.log('flip shot range', far.map(v => v.toFixed(0)).join(' ')); assert.ok(far[1] > far[0] + 10 && far[2] > far[1] + 10);
});
test('Flip Shot: left, right, both, or one tyre a moment after the other: the ball flies straight where the ring says', () => {
  const L1 = { ...idle, left: true }, R1 = { ...idle, right: true };
  for (const [x, v] of [[0, 0], [-20, 15], [-45, 30]]) for (const [name, first, then] of [['left', L1, idle], ['right', R1, idle], ['both', B2, idle], ['left then both', L1, B2]]) {
    const { m, c } = trick('flip', x, v), ring = m.landing(m.ball.p, m.preview(c)), g = { throttle: v / 32.4 }; m.step({ ...first, ...g }); assert.ok(!m.ball.holder, name); assert.equal(!!c.flip.side, first !== B2, 'the car still rolls to that side');
    while (m.ball.v.y > 0 || m.ball.p.y > HOOP.y) { m.step({ ...then, ...g }); assert.ok(Math.abs(m.ball.p.z) < 0.1, `${name} strays to ${m.ball.p.z}`); }
    assert.ok(Math.hypot(m.ball.p.x - ring.x, m.ball.p.z - ring.z) < 1.5, name);
  }
});
test('Flip Shot: backing up throws it over your shoulder, and mashing flip as you get the ball does not throw it away', () => {
  const { m, c } = trick('flip', 0); run(m, 0.3, { ...idle, throttle: -1 }); m.step({ ...B2, throttle: -1 }); assert.ok(m.ball.v.x < -8 && c.f.x < -0.9);
  const n = new Match({ practice: true, shot: 'flip' }), d = place(n, 0, 0, 1, 0); n.step(B2); run(n, 0.5, idle); assert.equal(n.ball.holder, d);
});

// ── Pop Shot ──
test('Pop Shot: the ball pops up over the car, comes back if you leave it, and stays yours', () => {
  const { m, c } = trick('pop', 0); let hi = 0; m.step(B2); assert.ok(m.owner === c && !m.ball.holder); run(m, 0.6, { ...idle, throttle: 1, steer: 1 }, () => { hi = Math.max(hi, m.ball.p.y); assert.ok(Math.hypot(m.ball.p.x - c.p.x, m.ball.p.z - c.p.z) < 1.5); }); run(m, 2, idle, () => { hi = Math.max(hi, m.ball.p.y); });
  assert.ok(hi > 9 && m.ball.holder === c, `${hi}`);
});
test('Pop Shot: hit it higher and it goes further', () => {
  const far = [2.6, 5, 9, 12].map((h) => { const { m, c } = trick('pop', -45); m.step(B2); while (m.ball.p.y - c.p.y < h && m.ball.v.y > 0) m.step(idle); const x = m.ball.p.x; m.step(B2); assert.ok(m.flipping(c) && !m.owner); return m.landing(m.ball.p, m.ball.v).x - x; });
  console.log('pop shot range', far.map(v => v.toFixed(0)).join(' ')); for (let i = 1; i < far.length; i++) assert.ok(far[i] > far[i - 1] + 2);
});
test('Pop Shot: the flip that hits the ball is the shot, not a boost', () => {
  for (const throttle of [0, 1]) for (const tyres of [B2, { ...B2, steer: 1 }]) for (const lead of [0.15, 0.5]) { // held ball, popped, hit
    const { m, c } = trick('pop', -50), go = { ...idle, throttle }; run(m, 0.8, go); m.step({ ...B2, throttle }); run(m, lead, go); const v = Math.hypot(c.v.x, c.v.z); let top = 0;
    m.step({ ...tyres, throttle }); assert.ok(m.flipping(c) && !m.owner); run(m, 0.42, go, () => { top = Math.max(top, Math.hypot(c.v.x, c.v.z)); }); assert.ok(top < v + 0.5, `${v.toFixed(1)} to ${top.toFixed(1)} during the shot`);
    run(m, 0.5, go, () => { top = Math.max(top, Math.hypot(c.v.x, c.v.z)); }); assert.ok(top < Math.max(v + 7, 22), `${v.toFixed(1)} to ${top.toFixed(1)} after it`);
    c.noCatch = 9; run(m, 0.4, idle); const w = c.speed; m.step(B2); assert.ok(c.speed > w + 10 && !c.flip.chain); } // the next flip, without the ball, is quick as ever
});
test('Pop Shot: turning as you hit it makes the ball fade to that side, where the ring says, and going straight it goes straight', () => {
  const go = (steer, throttle) => { const { m, c } = trick('pop', -45), t = { ...idle, throttle }; m.step({ ...B2, throttle }); run(m, 0.35, t); run(m, 0.25, { ...t, steer }); const ring = m.landing(m.ball.p, m.preview(c)), p = { ...m.ball.p }, f = { ...c.f }; m.step({ ...B2, throttle, steer }); assert.ok(m.flipping(c) && !c.flip.side && !m.owner);
    const v = m.ball.v, l = m.landing(m.ball.p, v), side = (l.x - p.x) * -f.z + (l.z - p.z) * f.x; assert.ok(Math.hypot(l.x - ring.x, l.z - ring.z) < 1.5, 'where the ring was'); return side; };
  for (const throttle of [0, 1]) { const [l, s, half, r] = [-1, 0, 0.5, 1].map((q) => go(q, throttle)); console.log('pop shot fade', [l, s, half, r].map((q) => q.toFixed(1)).join(' ')); assert.ok(Math.abs(s) < 0.1 && r > 3 && r < 12 && Math.abs(l + r) < 0.5 && half > 1 && half < r); }
});
test('Pop Shot: one tyre only rolls the car, and the ball stays yours, on the car and up in the air', () => {
  for (const up of [false, true]) for (const [inp, side] of [[{ left: true }, -1], [{ right: true }, 1], [{ roll: -1 }, -1], [{ roll: 1 }, 1]]) {
    const { m, c } = trick('pop', -30, 25), go = { ...idle, throttle: 1 }; if (up) { m.step({ ...B2, throttle: 1 }); run(m, 0.3, go); } m.events.length = 0; m.step({ ...go, ...inp }); assert.ok(m.flipping(c) && c.flip.side === side && m.owner === c);
    run(m, 0.3, { ...go, ...inp }); assert.ok(m.owner === c); run(m, 1.6, go); assert.ok(m.ball.holder === c && c.p.z * side > 3, `${c.p.z}`); assert.deepEqual(m.events.filter((e) => ['pop', 'shoot', 'throw', 'pass', 'smack'].includes(e.type)), []); assert.equal(m.events.filter((e) => e.type === 'flip').length, 1);
  }
  const { m, c } = trick('pop', -30); m.step({ ...idle, left: true }); run(m, 0.35, { ...idle, left: true }); m.step(B2); run(m, 0.2, idle); assert.ok(m.ball.pop === c, 'a pop pressed near the end of a roll comes right after it');
});
test('Pop Shot: a rival can flip into a low popped ball, but popping it under the hoop never scores from below', () => {
  const m = new Match({ size: 1, seed: 3, shot: 'pop' }), [c, o] = m.cars; m.phase = 'play'; Object.assign(c.p, { x: 0, y: CAR.rideHeight, z: 0 }); Object.assign(o.p, { x: 4, y: CAR.rideHeight, z: 0 }); Object.assign(m.ball.p, { x: 0, y: 3.2, z: 0 }); m.grab(c); m.popUp(c); c.safe = 0; m.startFlip(o, 0, 0); m.stepBall(STEP); assert.ok(!m.owner && o.stats.blocks === 1);
  const { m: n } = trick('pop', H.x - 3); n.step(B2); run(n, 2.5, idle); assert.equal(n.score[0], 0);
});

test('your own shot is never spoiled by driving in after it', () => {
  for (const shot of ['flip', 'pop']) { let made = 0, shots = 0; for (let w = 0; w < 24; w++) { const m = new Match({ practice: true, shot }), c = place(m, 5, 0, H.x, 0); let done = false, over = false, scooped = false; run(m, 0.4, { ...idle, throttle: 0.8 }); if (shot === 'pop') { m.step(B2); run(m, 0.1 + w * 0.05, { ...idle, throttle: 0.8 }); } else run(m, w * 0.05, { ...idle, throttle: 0.8 });
    if (!m.owner) continue; m.events.length = 0; m.step({ ...B2, throttle: 1 }); if (!m.ball.shot) continue; shots++; run(m, 3, { ...idle, throttle: 1 }, () => { for (const e of m.events.splice(0)) { if (e.type === 'basket' && !over) made++; if (['basket', 'miss'].includes(e.type)) over = true; if (['basket', 'miss', 'bounce'].includes(e.type)) done = true; if (e.type === 'grab' && !done) scooped = true; } }); assert.ok(!scooped, shot); }
    console.log(`${shot}: ${made}/${shots} drop with the car driving in behind`); assert.ok(made >= 3); }
});
test('Pop Shot: floating into the hoop without hitting it never scores', () => {
  for (let d = 14; d <= 44; d += 2) for (const z of [0, 2]) { const m = new Match({ practice: true, shot: 'pop' }); place(m, H.x - d, z, H.x, 0); run(m, 0.4, { ...idle, throttle: 1 }); if (m.phase !== 'play') continue; m.step({ ...B2, throttle: 1 }); run(m, 3, { ...idle, throttle: 1 }); assert.equal(m.score[0], 0, `from ${d}`); }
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
// ── after a basket ──
const until = (m, phase, inp = idle, max = 5) => { for (let i = 0; m.phase !== phase && i < max / STEP; i++) m.step(typeof inp === 'function' ? inp(m) : inp); assert.equal(m.phase, phase); };
const scored = (o, team, set = () => {}) => { const m = new Match({ seed: 5, ...o }); m.phase = 'play'; set(m); m.basket(team); return m; };
test('after a basket everybody lines up again: the side that was scored on with the ball, the scorers in front of their own hoop', () => {
  for (const [Kind, shots] of [[Match, ['aim', 'flip', 'pop', 'jump', 'ramp', 'oop']], [Twin, ['flip', 'aim']]]) for (const shot of shots) for (const size of [1, 2, 3]) for (const team of [0, 1]) {
    const m = new Kind({ seed: 5, shot, size, skill: 1 }), other = 1 - team, end = -HOOPS[other].x, held = { ...B2, throttle: 1 }, at = `${shot} ${size}v${size} ${team}`; m.phase = 'play'; for (const c of m.cars) Object.assign(c.p, { x: HOOPS[team].x * 0.6 + c.slot * 4, z: c.team * 12 }); m.basket(team);
    until(m, 'inbound'); const who = m.ball.holder, t0 = m.clock; assert.ok(who && who.team === other, at);
    assert.ok(who.p.x * end > 0 && Math.abs(who.p.x) > 30 && who.f.x * end < 0, 'own end, facing the other hoop');
    for (const c of m.cars) { assert.ok(c.p.x * end * (c.team === other ? 1 : -1) > 0, `${at}: each side in its own half`); assert.ok(c.f.x * HOOPS[c.team].x > 0, 'facing the hoop it shoots at'); for (const o of m.cars) assert.ok(o === c || Math.hypot(c.p.x - o.p.x, c.p.z - o.p.z) > 8, `${at}: room for everybody`); }
    assert.ok(m.cars.some((c) => c.team === team && Math.abs(c.p.z - who.p.z) < 1), 'somebody stands in front of the ball');
    const still = m.cars.map((c) => ({ ...c.p })); let n = 0; while (m.phase === 'inbound') { m.step(held); n++; } assert.ok(Math.abs(n * STEP - RESTART.wait) < 0.03);
    m.cars.forEach((c, i) => { const d = Math.hypot(c.p.x - still[i].x, c.p.y - still[i].y, c.p.z - still[i].z); assert.ok(d < 0.8, `${at}: waits ${d}`); });
    assert.equal(m.phase, 'play'); assert.equal(m.ball.holder, who); assert.ok(who.safe > 0.7 && who.safe < 1.3, `safe for a moment, not for long: ${who.safe}`); assert.ok(m.clock > t0 - 0.02, 'the clock waits');
    if (m.cars[0].human) { m.events.length = 0; m.step(held); run(m, 0.5, held); if (who.human) assert.equal(m.ball.holder, who, 'a button held through the wait never throws the ball away'); else assert.ok(!m.events.some((e) => e.type === 'flip' && e.car === m.cars[0]), 'and never flips a defender'); }
  }
});
test('only the start of the game and overtime are a race for the middle', () => {
  const m = new Match({ size: 1, seed: 2 }); assert.ok(!m.owner && Math.abs(m.ball.p.x) < 0.1 && Math.abs(m.cars[0].p.x + m.cars[1].p.x) < 0.1);
  m.phase = 'play'; m.clock = 0.01; run(m, 0.05, idle); assert.ok(m.overtime && !m.owner && Math.abs(m.ball.p.x) < 0.1 && m.phase === 'ready');
  const n = scored({ size: 1 }, 0, (m) => { m.clock = 0; }); until(n, 'over'); assert.equal(n.winner, 0);
  const p = scored({ practice: true }, 0); until(p, 'ready'); assert.ok(!p.owner);
});
test('a rival parked on the spot is moved away, and nobody can flip or shove during the wait', () => {
  const m = scored({ size: 1, skill: 0 }, 1, (m) => { m.cars[1].bot = null; Object.assign(m.cars[1].p, { x: RESTART.back - COURT.halfL, y: CAR.rideHeight, z: 0 }); m.cars[1].f = { x: -1, y: 0, z: 0 }; }), [c, o] = m.cars; until(m, 'inbound'); assert.ok(Math.hypot(c.p.x - o.p.x, c.p.z - o.p.z) > 40);
  const at = { ...c.p }, from = { ...o.p }; while (m.phase === 'inbound') m.step({ ...idle, throttle: 1, left: m.time % 0.6 < 0.1, right: m.time % 0.6 < 0.1 });
  for (const [k, p] of [[c, at], [o, from]]) assert.ok(Math.hypot(k.p.x - p.x, k.p.z - p.z) < 0.7); assert.equal(m.ball.holder, c); assert.equal(c.stun, 0);
});
test('team-mates take turns to start with the ball, and a person starts before a computer driver', () => {
  const who = (o, team) => { const m = new Match({ seed: 3, size: 3, ...o }), l = []; for (let i = 0; i < 3; i++) { m.phase = 'play'; m.basket(team); until(m, 'inbound'); l.push(m.ball.holder.slot); } return l.join(''); };
  assert.equal(who({}, 0), '012'); assert.equal(who({}, 1), '000');
});

for (const shot of ['aim', 'flip', 'pop']) test(`${shot}: bot games finish with believable scores`, () => {
  for (const size of [1, 2, 3]) for (const skill of [0, 1, 2]) {
    const m = new Match({ shot, size, skill, minutes: 3, allBots: true, seed: 11 + size * 10 + skill }); const n = {};
    let t = 0; while (m.phase !== 'over' && t < 900) { m.step(idle); t += STEP; for (const e of m.events.splice(0)) n[e.type] = (n[e.type] || 0) + 1; }
    const sh = m.cars.reduce((a, c) => a + c.stats.shots, 0), mk = m.cars.reduce((a, c) => a + c.stats.makes, 0);
    console.log(`${shot} ${size}v${size} skill ${skill}: ${m.score.join('-')} ot=${m.overtime} shots ${mk}/${sh} steals ${n.steal || 0} blocks ${n.block || 0} flips ${n.flip || 0} passes ${n.pass || 0} wrecks ${n.wreck || 0} grabs ${n.grab} t=${t | 0}`);
    assert.equal(m.phase, 'over'); assert.ok(m.score[0] + m.score[1] > 1 && sh > 3);
  }
});
