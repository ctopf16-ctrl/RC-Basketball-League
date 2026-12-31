// The two easier-defence versions: Shoebox Blocks (ramps) and Junkyard (hooks).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, STEP, HOOPS, RAMPS } from '../shoebox/js/sim.js';
import { BOX, RULES, SHOT } from '../shoebox/js/config.js';
const idle = { aim: null, btn: false }, press = { aim: null, btn: true }, blocked = (m) => m.events.some((e) => e.type === 'swat' && e.block);
const pair = (rules) => { const m = new Match({ rules, seed: 5 }), [c, r] = m.cars; m.phase = 'play'; r.bot = null; m.events.length = 0; return [m, c, r]; };
const shoot = (m, r, D, z = 3) => { Object.assign(r.p, { x: HOOPS[1].x + D, y: 0, z }); m.grab(r); r.loadT = SHOT.beat; r.arm = Math.atan2(-z, -D); m.shoot(r); m.events.length = 0; }; // a sure basket at the left hoop
const climb = (m, r, k) => { const q = RAMPS.find((a) => a.s < 0 && Math.sign(a.z) === k); Object.assign(r.p, { x: q.x - q.dx * 5, y: 0, z: q.z - q.dz * 5 }); r.a = q.a; return { aim: { x: q.dx, z: q.dz }, btn: false }; };

test('blocks: one zip takes the ball more often than in classic', () => {
  const rate = (rules) => { let n = 0; for (const d of [8, 12, 16, 20]) for (const err of [-0.4, 0, 0.4]) for (let w = 0; w < 6; w++) { const [m, c, r] = pair(rules), way = w * Math.PI / 3, mv = { aim: { x: Math.cos(way), z: Math.sin(way) }, btn: false }; Object.assign(c.p, { x: -8, z: 0 }); Object.assign(r.p, { x: d - 8, z: 0 }); m.grab(r); r.safe = 0; r.a = way; r.v = { x: mv.aim.x * 32, y: 0, z: mv.aim.z * 32 }; for (let i = 0; i < 50; i++) m.step([{ aim: { x: Math.cos(err), z: Math.sin(err) }, btn: i < 5 }, mv]); n += m.events.some((e) => e.type === 'steal'); } return n / 72; };
  const [a, b, t] = ['classic', 'blocks', 'tow'].map(rate); console.log(`steals by one zip: classic ${a.toFixed(2)}, blocks ${b.toFixed(2)}, junkyard ${t.toFixed(2)}`); assert.ok(b > a * 1.25 && t >= a && t < b);
});
test('blocks: up a ramp in time and a sure shot is blocked, too early or too late and it drops', () => {
  for (const D of [12, 20, 28]) { const go = (t, swat) => { const [m, c, r] = pair('blocks'), up = climb(m, c, 1); let lit = 0; shoot(m, r, D); for (let i = 0; i < 260 && m.phase === 'play'; i++) { if (m.inReach(c)) lit += STEP; m.step([i * STEP >= t ? { ...up, btn: swat && lit > 0.15 } : idle, idle]); } return blocked(m); };
    let on = 0, off = 0; for (let t = 0; t < 1.3; t += 0.05) { on += go(t, true); off += go(t, false); } console.log(`from ${D}: ${(on * 0.05).toFixed(2)}s window to start up the ramp with a swat, ${(off * 0.05).toFixed(2)}s without`); assert.ok(on * 0.05 > 0.25 && on * 0.05 < 0.8, String(on)); assert.ok(off < on, 'the button helps'); assert.ok(!go(1.2, true)); }
});
test('blocks: meeting a slam at the rim knocks the ball out of their grip', () => {
  const [m, c, r] = pair('blocks'), up = climb(m, c, 1), run = climb(m, r, -1); m.grab(r); let lit = 0; for (let i = 0; i < 240 && m.phase === 'play' && !blocked(m); i++) { if (m.inReach(c)) lit += STEP; m.step([{ ...up, btn: lit > 0.1 }, run]); }
  const e = m.events.find((q) => q.type === 'swat'); assert.ok(e && e.block && e.car === c && e.victim === r); assert.ok(!r.slam && r.flop > 0 && !m.ball.holder); assert.equal(c.stats.blocks, 1); assert.equal(m.score[1], 0);
});
test('blocks: one swat a jump, and the ball flies away from your own hoop', () => {
  const [m, c, r] = pair('blocks'); shoot(m, r, 30); Object.assign(c.p, { x: 20, y: 9, z: 15 }); Object.assign(c, { grounded: false, vault: true }); c.v.y = 10; for (let i = 0; i < 60; i++) m.step([i % 20 < 5 ? press : idle, idle]); assert.equal(m.events.filter((e) => e.type === 'swing').length, 1); assert.ok(!m.events.some((e) => e.type === 'zip'));
  Object.assign(c.p, { x: m.ball.p.x, y: m.ball.p.y - 2, z: m.ball.p.z }); c.vault = true; m.blocksInAir(); assert.ok(blocked(m)); assert.ok(m.ball.v.x > 15); m.step([idle, idle]); assert.ok(!m.ball.holder);
});
// a truck parked on the way, `off` to one side; press at time t. null: how long is the ball overhead?
const hook = (D, share, off, t) => { const [m, c, r] = pair('tow'); shoot(m, r, D, 0); Object.assign(c.p, { x: HOOPS[1].x + D * share, z: off }); let up = 0; for (let i = 0; i < 260 && m.phase === 'play'; i++) { if (t === null && m.inReach(c)) up += STEP; m.step([t !== null && i * STEP >= t && i * STEP < t + 0.05 ? press : idle, idle]); if (blocked(m)) return true; } return t === null ? up : false; };
test('junkyard: the hook reaches a ball that goes over you, and only then', () => {
  for (const D of [12, 20, 30]) for (const share of [0.2, 0.5, 0.8]) { const up = hook(D, share, 0, null); let w = 0; for (let t = 0; t < 1.6; t += 0.05) w += hook(D, share, 0, t) ? 0.05 : 0; assert.ok(up > 0.3 && up < 1.15, `${D} ${share}: ${up}`); assert.ok(w > 0.3 && w < 1.2, `${D} ${share}: ${w}`); assert.ok(!hook(D, share, 8, 0.6), 'well to the side'); assert.ok(hook(D, share, 8, null) === 0); }
});
test('junkyard: one try, then the winch has to wind back in', () => {
  const [m, c, r] = pair('tow'); shoot(m, r, 30, 0); Object.assign(c.p, { x: 30, z: 20 }); for (let i = 0; i < 100; i++) m.step([i % 20 < 8 ? press : idle, idle]); assert.equal(m.events.filter((e) => e.type === 'hook').length, 1); assert.ok(!m.events.some((e) => e.type === 'zip') && !m.inReach(c)); assert.ok(RULES.tow.hook.rest > SHOT.time + 30 * SHOT.timeFar, 'longer than a shot is in the air');
  for (let i = 0; i < RULES.tow.hook.rest / STEP; i++) m.step([idle, idle]); assert.equal(c.reel, 0); assert.equal(c.hook, null);
});
test('junkyard: a blocked ball drops loose instead of staying on the hook', () => {
  const [m, c, r] = pair('tow'); shoot(m, r, 20, 0); Object.assign(c.p, { x: HOOPS[1].x + 10, z: 0 }); let i = 0; for (; i < 200 && !blocked(m); i++) m.step([m.inReach(c) ? press : idle, idle]); assert.ok(blocked(m)); assert.ok(!m.ball.holder && !m.ball.shot); for (i = 0; i < 24; i++) m.step([idle, idle]); assert.ok(!m.ball.holder); assert.equal(m.score[1], 0);
});
test('junkyard: the hook pulls a slam down too, and leaves your own side alone', () => {
  { const [m, c, r] = pair('tow'), run = climb(m, r, -1); m.grab(r); while (!r.slam) m.step([idle, run]); Object.assign(c.p, { x: r.p.x - 1, y: 0, z: r.p.z + 1 }); for (let i = 0; i < 60 && !blocked(m); i++) m.step([press, run]); assert.ok(blocked(m) && !r.slam); }
  { const [m, c] = pair('tow'); shoot(m, c, 60, 0); m.step([press, idle]); assert.ok(!m.threat(c) && !c.hook); }
});
test('classic shoebox has neither', () => { const [m, c, r] = pair('classic'); shoot(m, r, 20, 0); Object.assign(c.p, { x: HOOPS[1].x + 10, z: 0 }); m.step([press, idle]); assert.ok(!c.hook && !c.vault && c.zip > 0); });
test('bots: in Block Party they go up the ramp and meet a shot, in High Rise they drive under it', () => {
  for (const [rules, at, floor] of [['blocks', [-13, -14], 0.45], ['tow', [-22, 4], 0.4]]) for (const skill of [0, 2]) { let n = 0; for (let seed = 1; seed < 25; seed++) { const m = new Match({ rules, seed, skill }), [r, c] = m.cars; r.bot = null; // the person shoots at the hoop on the right
    m.phase = 'play'; Object.assign(c.p, { x: -at[0], y: 0, z: -at[1] }); c.a = 0; Object.assign(r.p, { x: HOOPS[0].x - 32, y: 0, z: 3 }); m.grab(r); r.loadT = SHOT.beat; r.arm = Math.atan2(-3, 32); m.tries++; m.shoot(r); m.events.length = 0; for (let i = 0; i < 220 && m.phase === 'play' && !blocked(m); i++) m.step(idle); n += blocked(m); }
    console.log(`${rules} level ${skill}: blocks ${n} of 24 sure shots`); assert.ok(skill ? n / 24 > floor : n / 24 < 0.45, `${rules} ${skill}: ${n}`); }
});
test('bots: High Rise drivers shoot over a car that has just missed, not over one whose arms are ready', () => {
  const go = (reel) => { let n = 0; for (let seed = 1; seed < 21; seed++) { const m = new Match({ rules: 'tow', seed, skill: 2, humans: [] }), [c, r] = m.cars; m.phase = 'play'; r.bot = null; Object.assign(c.p, { x: 8, y: 0, z: 0 }); Object.assign(r.p, { x: 23, y: 0, z: 0 }); m.grab(c); r.reel = reel; r.rest = 0.7; m.events.length = 0; for (let i = 0; i < 50 && !m.events.some((e) => e.type === 'shoot'); i++) { m.step(idle); if (c.loading) { n++; break; } } } return n; };
  const ready = go(0), after = go(2.3); console.log(`High Rise: ${after} of 20 shoot over arms that are folding, ${ready} of 20 over arms that are ready`); assert.ok(after > ready + 4);
});
for (const rules of ['blocks', 'tow']) for (const size of [1, 2]) test(`${rules} ${size}v${size}: computer matches finish, stay in the box, block now and then and still score`, () => {
  for (const skill of [0, 1, 2]) { let T = 0, pts = 0, blocks = 0, tries = 0; for (let seed = 1; seed < 7; seed++) { const m = new Match({ rules, size, skill, allBots: true, seed: seed * 7 }); let t = 0; while (m.phase !== 'over' && t < 700) { m.step(); t += STEP; for (const e of m.events.splice(0)) { blocks += e.type === 'swat' && e.block; tries += e.type === 'shoot' || e.type === 'leap'; } for (const p of [m.ball.p, ...m.cars.map((c) => c.p)]) assert.ok(Number.isFinite(p.x + p.y + p.z) && Math.abs(p.x) <= BOX.halfL && Math.abs(p.z) <= BOX.halfW && p.y > -0.01 && p.y < 60); } assert.equal(m.phase, 'over'); T += t / 60; pts += m.score[0] + m.score[1]; }
    console.log(`${rules} ${size}v${size} skill ${skill}: ${(pts / T).toFixed(1)} pts/min, ${(tries / T).toFixed(1)} tries, ${(blocks / T).toFixed(1)} blocks`); assert.ok(pts / T > 6 && blocks / T > 0.5 && blocks < tries * 0.7); }
});

// a person who holds the ball and only turns: how the driver near them copes. `each` gets the match, the person and the driver, `after` seconds into the new direction
const weave = (rules, skill, each) => { for (let seed = 1; seed < 25; seed++) for (const turn of [1.6, -1.6, 2.4]) { const m = new Match({ rules, skill, seed, humans: [0] }), [c, r] = m.cars; m.phase = 'play'; Object.assign(c.p, { x: 12, y: 0, z: (seed % 5 - 2) * 3 }); c.a = Math.PI; Object.assign(r.p, { x: 20, y: 0, z: c.p.z }); r.a = Math.PI; m.grab(c); for (let i = 0; i < 144; i++) { const a = Math.PI + (i > 72 ? turn : 0); c.safe = 9; m.step([{ aim: { x: Math.cos(a), z: Math.sin(a) }, btn: false }, idle]); each(m, c, r, (i - 72) * STEP); } } };
test('bots: in Block Party and High Rise they keep off you, and a sharp turn loses them for a moment', () => {
  for (const rules of ['blocks', 'tow']) for (const skill of [0, 1, 2]) { let touch = 0, n = 0, same = 0, k = 0, away = 0, e = 0; weave(rules, skill, (m, c, r, t) => { const d = Math.hypot(c.p.x - r.p.x, c.p.z - r.p.z); n++; touch += d < 4.6; if (Math.abs(t - 0.2) < STEP / 2) { k++; same += (c.v.x * r.v.x + c.v.z * r.v.z) > 0.8 * Math.hypot(c.v.x, c.v.z) * Math.hypot(r.v.x, r.v.z); } if (Math.abs(t - 0.45) < STEP / 2) { e++; away += d; } });
    console.log(`${rules} level ${skill}: touching ${(touch / n * 100).toFixed(0)}% of the time, ${same} of ${k} go your way 0.2 s after a turn, ${(away / e).toFixed(1)} away after 0.45 s`); assert.ok(touch / n < 0.25 && same / k < 0.35 && away / e > 6.5, `${rules} ${skill}`); }
});
test('bots: robbed in midfield, they are back at their own hoop when the slam gets there', () => {
  for (const rules of ['blocks', 'tow']) for (const skill of [0, 1, 2]) { let home = 0; const N = 20; for (let seed = 1; seed <= N; seed++) { const m = new Match({ rules, skill, seed, humans: [0] }), [c, r] = m.cars, q = RAMPS.find((a) => a.s > 0 && a.k === (seed % 2 ? 1 : -1)); m.phase = 'play'; Object.assign(c.p, { x: -16, y: 0, z: seed % 7 - 3 }); Object.assign(r.p, { x: -12, y: 0, z: 0 }); r.a = Math.PI; m.grab(r); c.zipA = c.a = 0; m.take(r, c); let ok = false;
      for (let i = 0; i < 4 / STEP && !ok; i++) { const x = q.x - q.dx * 5 - c.p.x, z = q.z - q.dz * 5 - c.p.z, l = Math.hypot(x, z), up = l < 3 || (c.p.x - q.x) * q.dx + (c.p.z - q.z) * q.dz > -5; m.step([{ aim: up ? { x: q.dx, z: q.dz } : { x: x / l, z: z / l }, btn: false }, idle]); if (m.ball.holder !== c && m.phase === 'play') ok = true; else if (m.phase === 'goal') break; else if (c.slam) ok = r.vault || Math.hypot(r.p.x - HOOPS[0].x, r.p.z - HOOPS[0].z) < 11; } home += ok; }
    console.log(`${rules} level ${skill}: back in time ${home} of ${N}`); assert.ok(home / N > (skill ? 0.7 : 0.55), `${rules} ${skill}: ${home}`); }
});
