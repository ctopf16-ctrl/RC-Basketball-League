import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, STEP, shell, strike, moveBall, aim, flight, send, preview } from '../bigair/js/sim.js';
import { HOOP, CAR, BALL, HIT } from '../bigair/js/config.js';
import { think } from '../bigair/js/bots.js';
const idle = { x: 0, y: 0, jump: false, jets: false };
const run = (m, s, inp = idle, each) => { for (let i = 0; i < s / STEP; i++) { m.step(typeof inp === 'function' ? inp(m) : inp); each && each(m); } };
const free = () => { const m = new Match({ practice: true, seed: 4 }); m.phase = 'play'; return m; };

test('a jump into the underside of the ball sends up a tall arc', () => {
  const m = free(), c = m.cars[0]; Object.assign(m.ball.p, { x: c.p.x, y: 6.5 }); let top = 0;
  run(m, 2, (m) => ({ ...idle, jump: m.time < 0.2 }), () => { top = Math.max(top, m.ball.p.y); }); console.log('arc', top.toFixed(1)); assert.ok(top > 15);
});
test('driving into a resting ball throws a rainbow, and some speeds score', () => {
  let made = [], peak = 0; for (let d = 6; d < 30; d += 1) { const m = free(), c = m.cars[0]; c.p.x = -d; Object.assign(m.ball.p, { x: 0, y: BALL.radius }); run(m, 4, { ...idle, x: 1 }, () => { peak = Math.max(peak, m.ball.p.y); for (const e of m.events.splice(0)) if (e.type === 'basket') made.push(d); }); }
  console.log('run-ups that score from halfway', made.join(' '), 'peak', peak.toFixed(1)); assert.ok(peak > 20 && made.length > 5 && made.length < 24, 'many run-ups score, but not all of them');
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
test('a hit that is nearly right is bent into the hoop, and only by so much', () => {
  const p = { x: 0, y: 5 }, off = (v, w) => Math.hypot(v.x - w.x, v.y - w.y), near = { x: 24, y: 38 }, bent = aim(p, near, 0, HIT.bend);
  assert.equal(flight(p, near).side, 0); assert.equal(flight(p, bent).side, 1); assert.ok(off(near, bent) <= HIT.bend + 1e-6);
  const wild = { x: 45, y: 20 }; assert.ok(off(wild, aim(p, wild, 0, HIT.bend)) <= HIT.bend + 1e-6);
  const away = { x: -25, y: 34 }; assert.deepEqual(aim(p, away, 0, HIT.bendFlip, true), away);
});
test('a flip shoots better than a drive, for both teams', () => {
  for (const team of [0, 1]) { const dir = team ? -1 : 1, n = [0, 0]; for (let x = -40; x <= 40; x += 4) for (const ny of [-0.6, 0, 0.5, 0.95]) for (const s of [26, 34, 42]) for (const flip of [false, true]) {
    const p = { x: x * dir, y: 5 }, nx = Math.sqrt(1 - ny * ny) * dir, v = send(p, { x: 0, y: 0 }, { x: nx, y: ny }, { x: s * dir, y: 2 }, team, flip); if (flight(p, v).side === dir) n[+flip]++; }
    console.log('team', team, 'drives in', n[0], 'flips in', n[1]); assert.ok(n[1] > n[0] * 1.3 && n[1] < 252 * 0.8); }
});
test('driving through the ball the wrong way pops it up and gets you behind it', () => {
  const m = free(), c = m.cars[0]; c.p.x = 10; Object.assign(m.ball.p, { x: 0, y: BALL.radius }); run(m, 1, { ...idle, x: -1 }); console.log('car', c.p.x.toFixed(1), 'ball', m.ball.p.x.toFixed(1)); assert.ok(c.p.x < m.ball.p.x - 2);
});
test('the dots tell the truth: a white line goes in if you carry on', () => {
  let white = 0, inn = 0, dark = 0, darkIn = 0; for (let d = 5; d < 30; d += 0.5) for (const y of [BALL.radius, 5]) { const m = free(), c = m.cars[0]; c.p.x = -d; Object.assign(m.ball.p, { x: 0, y }); let q = null, hit = false; const inp = { ...idle, x: 1 };
    run(m, 3, inp, () => { for (const e of m.events.splice(0)) if (e.type === 'hit' && !hit) { hit = true; const on = m.ball.going === 1; if (q?.good) { white++; inn += on; } else if (q) { dark++; darkIn += on; } } if (!hit) q = preview(m, c, inp) || q; }); }
  console.log(`white ${inn}/${white}, dark ${darkIn}/${dark}`); assert.ok(white > 10 && inn >= white * 0.95); assert.ok(darkIn <= dark * 0.1);
});
test('a flip near the ball leans towards it, far away it goes where you point', () => {
  const go = (bx) => { const m = free(), c = m.cars[0]; Object.assign(c.p, { x: 0, y: 12 }); Object.assign(m.ball.p, { x: bx, y: 18 }); c.grounded = false; m.step({ ...idle, x: 1, jump: true }); return c.v.y; };
  assert.ok(go(5) > go(30) + 4);
});
test('a car is never left lying down', () => {
  // stacked on another car: it can slide or jump off
  const m = new Match({ seed: 2 }); m.phase = 'play'; const [a, b] = m.cars; b.bot = null; b.human = true; Object.assign(b.p, { x: 0, y: CAR.ride }); Object.assign(a.p, { x: 0.2, y: 4 }); a.grounded = false; a.a = Math.PI; m.ball.p.x = 30; run(m, 1.5); assert.ok(a.grounded && b.grounded);
  // holding up while it drops tail first
  const f = free(), c = f.cars[0]; Object.assign(c.p, { x: 0, y: 8 }); c.grounded = false; c.a = Math.PI / 2; f.ball.p.x = -30; run(f, 1.4, { ...idle, y: 1 }); assert.ok(c.grounded);
});
test('a ball squeezed between two cars pops out', () => {
  const m = new Match({ seed: 2 }); m.phase = 'play'; const [a, b] = m.cars; a.p.x = -3; b.p.x = 3; b.bot = null; b.human = true; Object.assign(m.ball.p, { x: 0, y: 4.3 }); let pop = false;
  for (let i = 0; i < 3 / STEP && !pop; i++) { m.ball.v.x = m.ball.v.y = 0; Object.assign(m.ball.p, { x: 0, y: 4.3 }); m.step(idle); pop = m.events.splice(0).some(e => e.type === 'pop'); } assert.ok(pop && m.ball.v.y > 20);
});
test('a shot a rival only gets a tyre to still counts for the shooter', () => {
  const m = new Match({ seed: 2 }); m.phase = 'play'; const [a, b] = m.cars; Object.assign(m.ball, { last: b, rival: { car: a, value: 3, alley: false, t: m.time } }); m.basket(0); assert.equal(m.score[0], 3); assert.equal(a.stats.makes, 1);
});
test('turning round is quick', () => { const m = free(), c = m.cars[0]; m.ball.p.x = 40; run(m, 0.6, { ...idle, x: 1 }); assert.ok(c.v.x > 15); run(m, 0.3, { ...idle, x: -1 }); assert.ok(c.v.x < 0 && c.m === -1); });
test('wild driving never leaves the court', () => {
  const m = new Match({ seed: 9, skill: 2, size: 2 }), o = {};
  run(m, 90, (m) => ({ x: Math.sin(m.time * 1.7), y: Math.cos(m.time * 2.3), jump: m.time % 0.7 < 0.2, jets: m.time % 3 < 1.6 }), () => { for (const c of m.cars) { assert.ok(Number.isFinite(c.p.x + c.a + c.v.y)); assert.ok(shell(c.p.x, c.p.y, o).d > 0.3); } assert.ok(shell(m.ball.p.x, m.ball.p.y, o).d > 1.4, `ball ${o.d}`); m.events.length = 0; });
});
test('bot games finish with believable scores', () => {
  for (const size of [1, 2]) for (const skill of [0, 1, 2]) { const T = []; for (const seed of [3, 14, 25]) {
    const m = new Match({ size, skill, minutes: 3, allBots: true, seed: seed + skill }), n = {}; let t = 0, quiet = 0, since = 0; while (m.phase !== 'over' && t < 1200) { m.step(idle); t += STEP; if (m.phase === 'play') since += STEP; for (const e of m.events.splice(0)) { n[e.type] = (n[e.type] || 0) + 1; if (e.type === 'hit') since = 0; } quiet = Math.max(quiet, since); }
    T.push(`${m.score.join('-')}${m.overtime ? ' ot' : ''} (hits ${n.hit}, alley ${m.cars.reduce((a, c) => a + c.stats.alleys, 0)}, 3s ${m.cars.reduce((a, c) => a + c.stats.threes, 0)}, blocks ${n.block || 0}, own ${m.score[0] + m.score[1] - m.cars.reduce((a, c) => a + c.stats.pts, 0)})`); assert.equal(m.phase, 'over'); assert.ok(quiet < 12, `nobody touched the ball for ${quiet}s`); assert.ok(m.score[0] + m.score[1] > 1 && m.score[0] + m.score[1] < 70);
  } console.log(`${size}v${size} skill ${skill}: ${T.join('  ')}`); }
});
test('better bots score more against a parked car', () => {
  const pts = [0, 1, 2].map((skill) => { let n = 0; for (let seed = 1; seed <= 30; seed++) { const m = new Match({ skill, minutes: 2, seed }); m.score[0] = 1; for (let i = 0; i < 200 / STEP && m.phase !== 'over'; i++) { m.step(idle); m.events.length = 0; } n += m.score[1]; } return n / 30; }); console.log('points a game by level', pts.map(p => p.toFixed(1)).join(' ')); assert.ok(pts[0] < pts[1] && pts[1] < pts[2] && pts[0] < pts[2] * 0.75);
});
test('nobody knocks a clean hit into their own hoop', () => {
  for (const team of [0, 1]) { const dir = team ? -1 : 1; for (let x = -26; x < 10; x += 1) for (const s of [15, 22, 30, 38, 46]) for (const ny of [0, 0.4, 0.7]) { const p = { x: x * dir, y: 6 }, v = send(p, { x: 0, y: 0 }, { x: -Math.sqrt(1 - ny * ny) * dir, y: ny }, { x: -s * dir, y: 0 }, team, false); if (v) assert.notEqual(flight(p, v).side, -dir); } }
});

// ── the computer drivers ──
// A match with only computer drivers, already going. The ones not named are parked behind the play.
const scene = (skill, seed, { size = 1, ball, v = [0, 0], cars }) => { const m = new Match({ size, skill, seed, allBots: true }); m.phase = 'play'; m.cars.forEach((c, i) => { const p = cars[i]; if (p) { c.p.x = p[0]; c.p.y = p[1] ?? CAR.ride; } }); Object.assign(m.ball.p, { x: ball[0], y: ball[1] }); Object.assign(m.ball.v, { x: v[0], y: v[1] }); return m; };
const park = (m, ...ids) => { for (const i of ids) { m.cars[i].bot = null; m.cars[i].human = true; } };
test('computer drivers knock away a ball that is dropping into their own ring', () => {
  const saved = [0, 1, 2].map((skill) => { let n = 0; for (let seed = 1; seed <= 30; seed++) { const m = scene(skill, seed, { ball: [-14, 20], v: [-13.5, 16], cars: [[-22], [30]] }); park(m, 1); run(m, 2.6); n += m.score[1] === 0; } return n; });
  const m = scene(0, 1, { ball: [-14, 20], v: [-13.5, 16], cars: [[20], [30]] }); park(m, 0, 1); run(m, 2.6); assert.equal(m.score[1], 2, 'left alone it goes in');
  console.log('saves out of 30 by level', saved.join(' ')); assert.ok(saved[2] >= 20 && saved[2] > saved[0]);
});
test('they leave a shot alone that is going in', () => {
  for (const skill of [0, 1, 2]) for (let seed = 1; seed <= 6; seed++) { const m = scene(skill, seed, { size: 2, ball: [14, 20], v: [13.5, 16], cars: [[20], [4], [-30], [-20]] }); park(m, 2, 3); let hits = 0; run(m, 2.4, idle, () => { hits += m.events.splice(0).filter((e) => e.type === 'hit' && m.score[0] === 0).length; }); assert.equal(m.score[0], 2); assert.equal(hits, 0); }
});
test('on the wrong side of the ball they go round it, never at their own ring', () => {
  for (const skill of [0, 1, 2]) for (let seed = 1; seed <= 8; seed++) { const m = scene(skill, seed, { ball: [-8, BALL.radius], cars: [[6], [40]] }); park(m, 1); run(m, 6); assert.equal(m.score[1], 0); assert.ok(m.cars[0].stats.hits > 0); }
});
test('in twos one goes for the ball and the other covers', () => {
  let both = 0, open = 0, n = 0; for (const seed of [1, 2, 3]) { const m = new Match({ size: 2, skill: 1, seed, minutes: 1, allBots: true }); run(m, 60, idle, () => { m.events.length = 0; if (m.phase !== 'play') return; for (const t of [0, 1]) { const mine = m.cars.filter((c) => c.team === t), b = m.ball.p, d = t ? -1 : 1; n++; both += mine.every((c) => Math.hypot(c.p.x - b.x, c.p.y - b.y) < 8); open += mine.every((c) => (c.p.x - b.x) * d > 2); } }); }
  console.log(`both on the ball ${(both / n * 100).toFixed(1)}%, nobody behind it ${(open / n * 100).toFixed(1)}%`); assert.ok(both < n * 0.06 && open < n * 0.25);
});
test('a person who is on the ball gets it to themselves', () => {
  for (let seed = 1; seed <= 6; seed++) { const m = scene(1, seed, { size: 2, ball: [0, BALL.radius], cars: [[-7], [-10], [40], [44]] }); park(m, 0, 2, 3); let hits = 0; run(m, 1, idle, () => { hits += m.events.splice(0).filter((e) => e.type === 'hit' && e.car === m.cars[1]).length; }); assert.equal(hits, 0); }
});
test('they flip to shoot, and the better ones more often', () => {
  const n = [0, 1, 2].map((skill) => { let f = 0; for (const seed of [1, 2]) { const m = new Match({ skill, seed, minutes: 2, allBots: true }); run(m, 120, idle, () => { for (const e of m.events.splice(0)) f += e.type === 'flip'; }); } return f; }); console.log('flips by level', n.join(' ')); assert.ok(n[0] > 8 && n[2] > n[0]);
});
test('a driver can start with an empty head, and what it remembers is plain data', () => {
  const m = new Match({ size: 2, skill: 2, seed: 5, allBots: true }); run(m, 12, idle, () => { m.events.length = 0; }); for (const c of m.cars) c.bot = {}; run(m, 8, idle, () => { m.events.length = 0; });
  for (const c of m.cars) { assert.deepEqual(JSON.parse(JSON.stringify(c.bot)), c.bot); assert.ok(JSON.stringify(c.bot).length < 700); const o = think(m, c, STEP); assert.ok(Number.isFinite(o.x + o.y)); }
});
