import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, STEP, HOOPS, RAMPS, wrap } from '../shoebox/js/sim.js';
import { BOX, CAR, SHOT, ZIP, HOT, PACE } from '../shoebox/js/config.js';
import { TIDE } from '../shoebox/js/bots.js';
const idle = { aim: null, btn: false }, right = { aim: { x: 1, z: 0 }, btn: false }, left = { aim: { x: -1, z: 0 }, btn: false };
const run = (m, s, inp = idle, each) => { for (let i = 0; i < s / STEP; i++) { m.step(typeof inp === 'function' ? inp(m) : inp); each && each(m); } };
const seen = (m, type) => m.events.some(e => e.type === type), H = HOOPS[0];
const solo = (x, z, a = 0, hold = false) => { const m = new Match({ practice: true, seed: 3 }), c = m.cars[0]; Object.assign(c.p, { x, y: 0, z }); c.a = a; m.phase = 'play'; Object.assign(m.ball.p, { x: 36, y: 1.65, z: 22 }); if (hold) m.grab(c); m.events.length = 0; return [m, c]; };
const duel = () => { const m = new Match({ size: 1, seed: 4 }), [c, r] = m.cars; m.phase = 'play'; r.bot = null; Object.assign(c.p, { x: -12, z: 0 }); Object.assign(r.p, { x: 0, z: 0 }); m.grab(r); r.safe = 0; r.free = false; m.events.length = 0; return [m, c, r]; }; // both cars follow the same input here

test('shoebox: drives at once, turns back at once, stops at once', () => {
  const [m, c] = solo(-20, 0); run(m, 0.3, right); assert.ok(c.v.x > 30, `after 0.3s: ${c.v.x}`);
  run(m, 0.5, left); assert.ok(c.v.x < -30 && Math.abs(c.p.z) < 5, `turned back: ${c.v.x}, ${c.p.z} wide`); run(m, 0.5); assert.ok(Math.hypot(c.v.x, c.v.z) < 0.5);
});
test('shoebox: the car never slides through a turn, and comes round without snapping', () => {
  for (const [deg, most] of [[45, 0.25], [90, 0.4], [135, 0.45], [180, 0.5]]) { // most = seconds until it is heading the new way
    const [m, c] = solo(-14, 0), a = deg * Math.PI / 180, to = { aim: { x: Math.cos(a), z: Math.sin(a) }, btn: false }; run(m, 0.5, right); let slide = 0, spin = 0, t = 0, was = c.a;
    run(m, 0.55, to, () => { const h = Math.atan2(c.v.z, c.v.x); slide = Math.max(slide, Math.abs(wrap(h - c.a))); spin = Math.max(spin, Math.abs(wrap(c.a - was)) / STEP); was = c.a; if (Math.abs(wrap(h - a)) > 0.12) t += STEP; });
    assert.ok(slide < 0.05, `${deg}: slid ${slide}`); assert.ok(spin <= CAR.turn + 0.01 && (deg > 90 || spin < CAR.turn * 0.75), `${deg}: spun at ${spin}`); assert.ok(t < most, `${deg}: took ${t}`);
  }
});
test('shoebox: holding one way winds up extra speed, a sharp turn spends it', () => {
  const [m, c] = solo(-38, 0); run(m, 0.24, right); const early = c.v.x; run(m, 1, right); assert.ok(early < CAR.speed * 1.08 && c.v.x > CAR.speed * CAR.straight - 0.5, `${early} then ${c.v.x}`); assert.ok(c.v.x < ZIP.speed * 0.8, 'a zip is still the fastest'); run(m, 0.25, { aim: { x: 0, z: 1 }, btn: false }); assert.ok(Math.hypot(c.v.x, c.v.z) < CAR.speed * 1.08, `after the turn ${Math.hypot(c.v.x, c.v.z)}`);
  const [n, d] = solo(-38, 0); run(n, 1.3, { aim: { x: 0.7, z: 0 }, btn: false }); assert.ok(Math.abs(d.v.x - CAR.speed * 0.7) < 0.5, 'a half push stays slow');
});
test('shoebox: pushing into a wall at a slant runs along it instead of sticking', () => {
  const [m, c] = solo(-34, 22); run(m, 0.8, { aim: { x: 0.707, z: 0.707 }, btn: false }); assert.ok(c.v.x > 30, `${c.v.x}`);
});
test('shoebox: while you aim, the spoon swings to the hoop and the car keeps driving where you point it', () => {
  const [m, c] = solo(-5, 0, 0, true); run(m, 0.5, { aim: { x: 0, z: 1 }, btn: true }); const to = Math.atan2(H.z - c.p.z, H.x - c.p.x); assert.ok(Math.abs(wrap(c.arm - to)) < 0.05); assert.ok(c.v.z > 10 && Math.abs(c.v.x) < 1 && Math.abs(c.a - Math.PI / 2) < 0.05);
});
test('shoebox: letting go a hair after the cross leaves the hoop still counts for people, not for bots', () => {
  for (const human of [true, false]) for (const [late, want] of [[0.03, human], [SHOT.grace + 0.03, false]]) { const [m, c] = solo(H.x - 20, 0, 0, true); c.human = human; let t = SHOT.beat; while (m.lob(c, t).grade) t += 0.002; c.loadT = t + late; m.shoot(c); assert.equal(m.ball.shot.grade > 0, want, `${human} ${late}`); }
});
test('shoebox: bots sharpen up when behind and ease off when ahead', () => {
  const push = (lead) => { const m = new Match({ size: 1, skill: 0, seed: 5 }), r = m.cars[1]; m.phase = 'play'; m.score = [Math.max(0, -lead), Math.max(0, lead)]; Object.assign(m.ball.p, { x: -20, y: 1.65, z: 0 }); m.step(idle); return Math.hypot(r.out.aim.x, r.out.aim.z); };
  assert.ok(push(-TIDE.points) > push(0) && push(0) > push(TIDE.points)); assert.ok(push(-99) === push(-TIDE.points) && push(-99) < 0.9, 'it stays a small nudge');
});
test('shoebox: a zip is a burst of speed with a short rest, and an early press still counts', () => {
  const [m, c] = solo(-34, 0); run(m, 0.4, right); let top = 0; m.step({ ...right, btn: true }); run(m, 0.2, right, () => { top = Math.max(top, c.v.x); }); assert.ok(top > CAR.speed * 1.6);
  run(m, ZIP.rest - 0.35, right); assert.ok(c.zip === 0 && c.rest > 0.05 && c.rest < 0.18); m.step({ ...right, btn: true }); assert.equal(c.zip, 0); run(m, 0.18, right); assert.equal(m.events.filter(e => e.type === 'zip').length, 2);
});
test('shoebox: only a zip takes the ball, and never from a protected car', () => {
  { const [m, c, r] = duel(); c.bot = null; const s = m.stepCar.bind(m); m.stepCar = (k, i, dt) => s(k, k === r ? idle : i, dt); run(m, 1, right); assert.equal(m.ball.holder, r); assert.ok(!seen(m, 'steal')); }
  for (const safe of [0, 5]) { const [m, c, r] = duel(); r.safe = safe; const s = m.stepCar.bind(m); m.stepCar = (k, i, dt) => s(k, k === r ? idle : i, dt); run(m, 0.4, { ...right, btn: true }); assert.equal(m.ball.holder, safe ? r : c); assert.equal(seen(m, 'steal'), !safe); assert.ok(!c.loading, 'the zip press must not become a shot'); }
});
test('shoebox: a zip knocks a rival shot out of the air', () => {
  const [m, c, r] = duel(); r.loadT = SHOT.beat; r.a = Math.PI; m.shoot(r); c.zip = 0.2; Object.assign(c.p, { x: -4, z: 0 }); m.stepBall(STEP); assert.ok(m.events.some(e => e.type === 'swat' && e.block)); assert.equal(m.ball.shot, null);
});
test('shoebox: loose balls hop aboard from a car length away', () => {
  for (const [d, want] of [[4, true], [8, true], [16, false]]) { const [m, c] = solo(0, 0); Object.assign(m.ball.p, { x: 0, y: 1.65, z: d }); Object.assign(m.ball.v, { x: 0, y: 0, z: 0 }); run(m, 0.7); assert.equal(m.ball.holder === c, want, `from ${d}`); }
});
test('shoebox: holding the button through a pickup never shoots by accident', () => {
  const [m, c] = solo(0, 0); Object.assign(m.ball.p, { x: 14, y: 1.65, z: 0 }); m.ball.v = { x: 0, y: 0, z: 0 }; run(m, 1.2, { ...right, btn: true }); assert.equal(m.ball.holder, c); assert.ok(!c.loading); run(m, 0.3); assert.equal(m.ball.holder, c); assert.equal(c.stats.shots, 0);
  run(m, 0.08, { ...idle, btn: true }); run(m, 0.2); assert.equal(m.ball.holder, c, 'alone, a tap keeps the ball');
});
// let go t seconds after pressing, while still driving, starting with the nose pointing away
const shot = (d, z, t, aim = null) => { const [m, c] = solo(H.x - Math.sqrt(d * d - z * z), z, Math.PI, true); run(m, t, { aim, btn: true }); let hit = null; run(m, 3, { aim, btn: false }, () => { for (const e of m.events.splice(0)) if (e.type === 'basket') hit = e; if (hit || m.ball.holder) m.phase = 'over'; }); return hit; };
test('shoebox: timing is the shot: a fair window, a clean middle, and clear misses either side', () => {
  for (const d of [10, 18, 27, 38]) for (const z of [0, d * 0.7]) if (Math.abs(z) < 23) {
    let n = 0, clean = 0; const N = 50; for (let i = 0; i < N; i++) { const h = shot(d, z, 0.18 + i / N * 0.9); if (h) { n++; clean += h.swish; } } console.log(`shoebox from ${d}, ${z.toFixed(0)} wide: ${(n / N * 0.9).toFixed(2)}s window, ${(clean / N * 0.9).toFixed(2)}s clean`);
    assert.ok(n / N > 0.18 && n / N < 0.6, `${d}: ${n}`); assert.ok(clean >= 3 && clean < n * 0.6, `clean ${clean}`); assert.ok(shot(d, z, SHOT.beat)?.swish); assert.ok(!shot(d, z, SHOT.beat * 0.45) && !shot(d, z, SHOT.beat * 1.5), `mistimed from ${d}`);
  }
  assert.ok(shot(20, 4, SHOT.beat, { x: 0.5, z: 0.5 })); // on the move
  assert.equal(shot(20, 0, SHOT.beat).pts, 2); assert.equal(shot(30, 0, SHOT.beat).pts, 3);
});
test('shoebox: driving roughly up a kicker with the ball always slams, at your own hoop only', () => {
  for (const r of RAMPS) for (const off of [-3, 0, 3]) { const [m, c] = solo(r.x - r.dx * 8 - r.dz * off, r.z - r.dz * 8 + r.dx * off, 0, true); let dunk = false; run(m, 2.2, { aim: { x: r.dx, z: r.dz }, btn: false }, () => { for (const e of m.events.splice(0)) if (e.type === 'basket') { dunk = e.dunk; assert.equal(e.team, 0); } }); assert.equal(dunk, r.s > 0, `kicker ${r.x | 0},${r.z | 0} offset ${off}`); }
});
test('shoebox: play rolls on after a basket and the ball goes to the side that was scored on', () => {
  const m = new Match({ size: 1, seed: 6 }), [c, r] = m.cars; m.phase = 'play'; r.bot = null; Object.assign(c.p, { x: 25, z: 0 }); Object.assign(r.p, { x: 10, z: 12 }); Object.assign(m.ball.p, { x: H.x, y: 8, z: 0 }); m.ball.last = c; m.basket(0); const t0 = m.time, was = m.clock; run(m, 0.1, right); assert.ok(c.v.x !== 0, 'cars keep moving'); while (!m.ball.holder && m.time - t0 < 4) m.step(idle);
  assert.equal(m.ball.holder, r); assert.ok(m.time - t0 < 2, `${m.time - t0}`); assert.ok(m.clock < was); assert.ok(r.free && r.safe > 1.3 && r.safe < 1.8, `safe for a second and a half: ${r.safe}`);
});
test('shoebox: three in a row catches fire, a rival basket puts it out', () => {
  const m = new Match({ size: 1, seed: 6 }), score = (t) => { m.phase = 'play'; m.basket(t); }; for (let i = 1; i <= HOT.need; i++) { score(0); assert.equal(m.hot, i >= HOT.need ? 0 : -1); } assert.equal(m.events.filter(e => e.lit).length, 1);
  const c = m.cars[0]; Object.assign(c.p, { x: 10, z: 0 }); const g = m.lob(c, 0.5).good; score(1); assert.equal(m.hot, -1); assert.ok(seen(m, 'cool') && m.lob(c, 0.5).good < g);
});
test('shoebox: the last 20 seconds count double, once announced', () => {
  const m = new Match({ size: 1, seed: 6 }); m.phase = 'play'; m.basket(0); assert.equal(m.score[0], 2); m.phase = 'play'; m.clock = PACE.double + 0.05; run(m, 0.2); assert.equal(m.events.filter(e => e.type === 'double').length, 1); m.phase = 'play'; m.basket(0); assert.equal(m.score[0], 6);
});
// The same bots in the old wind-up build averaged 5.1 points and 7.2 shots a minute, with cars moving at 9.
test('shoebox: bot matches finish, stay in the box, and run far quicker than the wind-up build', () => {
  for (const size of [1, 2]) for (const skill of [0, 1, 2]) { let T = 0, pts = 0, shots = 0, slams = 0, steals = 0, v = 0, n = 0; const line = []; for (const seed of [1, 2, 3, 4, 5, 6]) {
    const m = new Match({ size, skill, minutes: 2, allBots: true, seed: seed * 7 + skill }); let t = 0;
    while (m.phase !== 'over' && t < 700) { m.step(idle); t += STEP; for (const e of m.events.splice(0)) { shots += e.type === 'shoot'; slams += !!e.dunk; steals += e.type === 'steal'; } for (const p of [m.ball.p, ...m.cars.map(c => c.p)]) assert.ok(Number.isFinite(p.x + p.y + p.z) && Math.abs(p.x) <= BOX.halfL && Math.abs(p.z) <= BOX.halfW && p.y > -0.01 && p.y < 60); for (const c of m.cars) { v += Math.hypot(c.v.x, c.v.z); n++; } }
    assert.equal(m.phase, 'over'); assert.ok(t < 200); T += t / 60; pts += m.score[0] + m.score[1]; line.push(m.score.join('-')); }
    console.log(`shoebox ${size}v${size} skill ${skill}: ${(pts / T).toFixed(1)} pts/min, ${((shots + slams) / T).toFixed(1)} shots/min, ${(slams / T).toFixed(1)} slams, ${(steals / T).toFixed(1)} steals, speed ${(v / n).toFixed(0)}  ${line.join(' ')}`);
    assert.ok(pts / T > 8 && pts / T < 40, `${pts / T}`); assert.ok((shots + slams) / T > 6.5); assert.ok(v / n > 14); }
});

// ── how the computer drives ──
const bots = (skill, seed, size = 1, o = {}) => { const m = new Match({ size, skill, seed, humans: [], ...o }); m.phase = 'play'; m.events.length = 0; return m; };
const put = (c, x, z, a = 0) => { Object.assign(c.p, { x, y: 0, z }); Object.assign(c.v, { x: 0, y: 0, z: 0 }); c.a = a; };
const until = (m, s, inp, stop) => { for (let i = 0; i < s / STEP; i++) { m.step(typeof inp === 'function' ? inp(m) : inp); if (stop(m)) return true; } return false; };
test('bots: a zip goes where you are heading, and turning when they crouch still beats many of them', () => {
  // somebody drives straight on from a random spot; `turn`: what they do 0.15 s after the driver crouches. 1 = robbed by that zip, 0 = it went by, -1 = no zip
  const one = (seed, turn) => { const m = bots(2, 100 + seed, 1, { humans: [0] }), [c, r] = m.cars, R = (n) => ((Math.sin(seed * 12.9 + n * 78.2) * 43758.5) % 1 + 1) % 1, A = R(1) * 6.283, B = R(2) * 6.283, G = 12 + R(3) * 10; put(c, 0, 0, A); put(r, Math.cos(B) * G, Math.sin(B) * G, B + Math.PI); m.grab(c); c.safe = 0; c.free = false; Object.assign(c.v, { x: Math.cos(A) * 32, z: Math.sin(A) * 32 }); let seen = 0, gone = 0;
    for (let i = 0; i < 1.5 / STEP; i++) { if (r.tell > 0 || gone) seen += STEP; const w = A + (seen > 0.15 && turn !== null ? turn : 0); m.step([{ aim: { x: Math.cos(w), z: Math.sin(w) }, btn: false }, idle]); if (gone || seen && seenZip(m)) gone += STEP; if (m.ball.holder === r) return 1; if (gone > 0.29) return 0; } return -1; }, seenZip = (m) => m.events.splice(0).some((e) => e.type === 'zip');
  let zips = 0, robbed = 0, saved = 0; for (let seed = 0; seed < 160; seed++) { const q = one(seed, null); if (q < 0) continue; zips++; if (!q) continue; robbed++; saved += [1.57, -1.57, Math.PI].some((t) => one(seed, t) === 0); }
  console.log(`${zips} zips at someone who drives on: ${robbed} rob them. Turning at the crouch beats ${saved} of those`); assert.ok(robbed / zips > 0.35 && robbed / zips < 0.85 && saved / robbed > 0.15);
});
test('bots: with a clear road they take the kicker, at every level', () => {
  for (const skill of [0, 1, 2]) for (const z of [-15, 0, 15]) { const m = bots(skill, 7 + z), [c, r] = m.cars; r.bot = null; put(c, 2, z); put(r, -36, 0); m.grab(c); assert.ok(until(m, 4, idle, () => m.score[0] > 0 || seen(m, 'shoot')), `level ${skill} from ${z}`); if (skill) assert.ok(until(m, 4, idle, () => m.score[0] > 0) || seen(m, 'miss')); }
});
test('bots: nobody sits on a shot, however near the hoop', () => {
  for (const skill of [0, 1, 2]) for (let seed = 1; seed < 12; seed++) { const m = bots(skill, seed), [c, r] = m.cars; r.bot = null; put(r, -30, 10); put(c, H.x - 1 - seed / 2, seed % 3); m.grab(c); c.loading = true; c.loadT = 0; assert.ok(until(m, 2.4, idle, () => seen(m, 'shoot')), `level ${skill}, ${seed}`); }
});
test('bots: somebody who holds a shot for ever gets robbed', () => {
  for (const rules of ['classic', 'blocks', 'tow']) for (const skill of [0, 1, 2]) { const m = bots(skill, 5, 1, { humans: [0], rules }), [c, r] = m.cars; put(c, 8, 4); put(r, 25, -4, Math.PI); m.grab(c); assert.ok(until(m, 6, { aim: null, btn: true }, () => m.ball.holder === r), `${rules} ${skill}`); }
});
test('bots: they beat the buzzer, and wait a moment for the double points', () => {
  let shots = 0, doubles = 0; for (let seed = 1; seed < 9; seed++) {
    { const m = bots(2, seed), [c, r] = m.cars; r.bot = null; put(r, -36, 10); put(c, -5, 4); m.grab(c); m.clock = 1.05; m.score = [2, 4]; shots += until(m, 1.2, idle, () => seen(m, 'shoot')); }
    { const m = bots(2, seed), [c, r] = m.cars; r.bot = null; put(r, -36, 10); put(c, 14, 16); m.grab(c); m.clock = PACE.double + 1.6; until(m, 6, idle, () => m.score[0] > 0); doubles += m.score[0] >= 4; } }
  assert.ok(shots >= 7, `${shots} of 8 before the buzzer`); assert.ok(doubles >= 6, `${doubles} of 8 for double`);
});
test('bots: they are off up the court before the net has thrown the ball back', () => {
  const m = bots(2, 3), [c, r] = m.cars; r.bot = null; put(r, 30, 0); put(c, -33, 0, Math.PI); Object.assign(m.ball.p, { x: -H.x, y: 8, z: 0 }); m.ball.last = r; m.basket(1); until(m, 3, idle, () => m.ball.holder); assert.equal(m.ball.holder, c); assert.ok(c.p.x > -18, `caught it at ${c.p.x}`);
});
test('bots: 2v2, they leave the ball to a person who is there first, and pass to one who is open', () => {
  { const m = bots(2, 4, 2, { humans: [0] }), [p, c, r, q] = m.cars; r.bot = q.bot = null; put(p, -4, 0); put(c, -12, 0); put(r, 36, 20); put(q, 36, -20); Object.assign(m.ball.p, { x: 4, y: 1.65, z: 0 }); Object.assign(m.ball.v, { x: 0, y: 0, z: 0 }); until(m, 1.2, () => [{ aim: { x: 0.6, z: 0 }, btn: false }, idle, idle, idle], () => m.ball.holder); assert.equal(m.ball.holder, p); until(m, 1.5, () => [idle, idle, idle, idle], () => false); assert.equal(m.ball.holder, p); assert.ok(c.p.x > 5, `goes to get open: ${c.p.x}`); }
  let n = 0; for (let seed = 1; seed < 9; seed++) { const m = bots(2, seed, 2, { humans: [0] }), [p, c, r, q] = m.cars; r.bot = q.bot = null; put(p, 13, 17); put(c, -8, -8); put(r, 1, -9); put(q, 14, -14); m.grab(c); c.safe = 0; until(m, 1.5, () => [idle, idle, idle, idle], () => seen(m, 'pass')); n += seen(m, 'pass'); } assert.ok(n >= 5, `${n} of 8 passed`);
});
test('bots: any memory will do, at any moment, and it stays plain and small', () => {
  for (const rules of ['classic', 'blocks', 'tow']) { const m = new Match({ size: 2, skill: 2, allBots: true, seed: 9, rules }); let most = 0; for (let i = 0; i < 40 / STEP; i++) { m.step(); m.events.length = 0; if (i % 97 === 0) m.cars[(i / 97) % 4].bot = i % 2 ? {} : { mode: '', t: 0, seed: 0.5 };
    if (i % 50 === 0) for (const c of m.cars) { most = Math.max(most, JSON.stringify(c.bot, (k, v) => typeof v === 'number' ? +v.toFixed(4) : v).length); for (const [k, v] of Object.entries(c.bot)) assert.ok(/^[a-zA-Z]\w{0,15}$/.test(k) && (typeof v === 'string' || Number.isFinite(v) || (k === 'at' && Number.isFinite(v.x + v.z))), `${k}: ${v}`); assert.ok(!c.out.aim || Number.isFinite(c.out.aim.x + c.out.aim.z)); } } assert.ok(most < 300, `${most}`); }
});

test('the echo fits whatever rate the phone plays sound at', async () => {
  const { Desk } = await import('../sound/desk.js'), make = (n, len, rate) => { const c = Array.from({ length: n }, () => new Float32Array(len)); return { numberOfChannels: n, length: len, sampleRate: rate, getChannelData: (i) => c[i] }; };
  const b = make(2, 441, 44100); b.getChannelData(1).fill(0.5); const f = (rate) => Desk.prototype.fit.call({ ctx: { sampleRate: rate, createBuffer: make } }, b);
  assert.equal(f(44100), b); const o = f(48000); assert.equal(o.sampleRate, 48000); assert.equal(o.length, 480); assert.ok(o.getChannelData(1).slice(0, 478).every((v) => Math.abs(v - 0.5) < 1e-6) && !o.getChannelData(0).some(Boolean));
});
