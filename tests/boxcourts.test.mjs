// The courts of Night Court, Block Party and High Rise (courts/box.js): fair, playable by computers and people, and home stays exactly home.
import test from 'node:test';
import assert from 'node:assert/strict';
import { COURTS, plan, sketch, RAMP as USUAL } from '../courts/box.js';
import { Match, STEP, HOOPS, RAMPS, HILLS, BUMPERS, WALLS, FLOOR, lay, laid, known, ground, onRamp, inside, moveBall, flat } from '../shoebox/js/sim.js';
import { BOX, HOOP, RAMP, BALL, CAR, SHOT } from '../shoebox/js/config.js';
import { SHOEBOX } from '../net/state.js';
import { pair, boxGo } from './online.mjs';

const idle = { aim: null, btn: false }, NEW = COURTS.slice(1).map((c) => c.id), RULES = ['classic', 'blocks', 'tow'], all = () => JSON.stringify([BOX, HOOP, RAMP, HOOPS, RAMPS, HILLS, BUMPERS, WALLS, FLOOR]);
const near = (a, b, why) => assert.ok(Math.abs(a - b) < 1e-9, `${why}: ${a} ${b}`);
const held = (p, r = 0) => Number.isFinite(p.x + p.y + p.z) && Math.abs(p.x) <= BOX.halfL - r + 1e-6 && Math.abs(p.z) <= BOX.halfW - r + 1e-6 && WALLS.every((w) => p.x * w.nx + p.z * w.nz <= w.d - r + 1e-6) && p.y > ground(p.x, p.z) - 0.8 && p.y < 60;
const alone = (court, rules = 'classic') => { const m = new Match({ court, rules, seed: 5 }); for (const c of m.cars) c.bot = null; m.phase = 'play'; m.events.length = 0; return m; }; // two cars, both driven from here
const stand = (m, c, x, z) => { Object.assign(c.p, { x, y: ground(x, z), z }); Object.assign(c.v, { x: 0, y: 0, z: 0 }); };
const clear = (x, z, r) => { const p = inside(x, z, r); return Math.hypot(p.x - x, p.z - z) < 1e-9 && BUMPERS.every((b) => Math.hypot(b.x - x, b.z - z) > b.r + r) && RAMPS.every((q) => { const { u, w } = onRamp(q, x, z); return u < -r || u > q.len + r || Math.abs(w) > q.hw + r; }); };

test('box courts: the list is plain and complete, and each has a little map', () => {
  assert.deepEqual([COURTS.length, COURTS[0].id, COURTS[0].name], [6, 'home', 'Home court']); assert.equal(new Set(COURTS.map((c) => c.id)).size, 6);
  for (const c of COURTS) { assert.match(c.id, /^[a-z]{2,10}$/); assert.ok(c.name.length <= 14 && c.line.length <= 34 && c.line, c.line); const s = sketch(c); assert.ok(s.startsWith('<svg') && s.endsWith('</svg>') && !/NaN|undefined/.test(s), c.id); }
  assert.equal(known('nowhere'), 'home'); assert.equal(new Match({ court: 'nowhere' }).court, 'home'); assert.equal(new Match({}).court, 'home');
});
test('box courts: laying any of them and then home again gives back exactly the same numbers', () => {
  lay('home'); const was = all(), keep = [BOX, HOOP, HOOPS[0], RAMPS]; for (const id of NEW) { new Match({ court: id }); assert.notEqual(all(), was, id); assert.equal(laid(), id); new Match({}); assert.equal(all(), was, id); } assert.ok(keep[0] === BOX && keep[2] === HOOPS[0] && keep[3] === RAMPS);
  // the little map of the home court says the same as the real thing
  const p = plan(COURTS[0]); assert.deepEqual([COURTS[0].halfL, COURTS[0].halfW, COURTS[0].hoop.x, COURTS[0].hoop.y, COURTS[0].hoop.three], [BOX.halfL, BOX.halfW, HOOP.x, HOOP.y, HOOP.three]); for (const k in USUAL) assert.equal(USUAL[k], RAMP[k], k);
  for (const q of p.ramps) assert.ok(RAMPS.some((r) => Math.abs(r.x - q.x) + Math.abs(r.z - q.z) + Math.abs(r.dx - q.dx) + Math.abs(r.dz - q.dz) < 1e-9 && r.s === q.s));
});
test('box courts: turned half way round, each is the same court with the sides swapped', () => {
  for (const id of NEW) {
    lay(id); const [a, b] = HOOPS; for (const k of ['x', 'z', 'nx', 'nz', 'ux', 'uz']) near(a[k], -b[k], `${id} hoop ${k}`); near(a.back, b.back, id); assert.ok(a.x > 0);
    for (const r of RAMPS) assert.ok(RAMPS.some((q) => q.s === -r.s && ['x', 'z', 'dx', 'dz'].every((k) => Math.abs(q[k] + r[k]) < 1e-9) && q.len === r.len && q.h === r.h && q.wid === r.wid), id);
    for (const r of BUMPERS) assert.ok(BUMPERS.some((q) => q.x === -r.x && q.z === -r.z && q.r === r.r)); for (const p of FLOOR) assert.ok(FLOOR.some((q) => Math.hypot(q[0] + p[0], q[1] + p[1]) < 1e-9)); for (let x = -40; x < 41; x += 3) near(ground(x, x / 3), ground(-x, -x / 3), id);
    // the ball rolls and bounces the same way both ways round
    for (const [x, y, z, vx, vy, vz] of [[3, 7, 2, 30, 6, -9], [20, 3, -5, -25, 0, 14], [10, 12, 9, 40, 9, -12], [-20, 9, 4, 6, 2, -40], [14, 2, -20, 31, 0, 3]]) { const p = { x, y, z }, v = { x: vx, y: vy, z: vz }, q = { x: -x, y, z: -z }, u = { x: -vx, y: vy, z: -vz }; for (let i = 0; i < 90; i++) { moveBall(p, v, STEP); moveBall(q, u, STEP); } assert.ok(Math.hypot(p.x + q.x, p.y - q.y, p.z + q.z) < 1e-4, `${id} ${x},${z}`); }
  }
});
test('box courts: nobody starts on something, and there is room to get by', () => {
  for (const id of NEW) for (const size of [1, 2, 3]) {
    const m = new Match({ court: id, size }); for (const c of m.cars) { assert.ok(clear(c.p.x, c.p.z, CAR.radius + 0.5) && ground(c.p.x, c.p.z) === 0, `${id} car ${c.id}`); const o = m.cars.find((q) => q.team !== c.team && q.slot === c.slot); near(c.p.x, -o.p.x, id); near(c.p.z, -o.p.z, id); }
    for (const x of [0, -6]) assert.ok(clear(x, 0, BALL.radius)); for (let i = 0; i < m.cars.length; i++) for (let j = i + 1; j < m.cars.length; j++) assert.ok(flat(m.cars[i].p, m.cars[j].p) > 8);
    for (const r of RAMPS) { const far = Math.hypot(r.x - r.dx * 6, r.z - r.dz * 6); assert.ok(clear(r.x - r.dx * 6, r.z - r.dz * 6, CAR.radius), `${id}: the way onto a ramp is free, ${far}`); for (const [u, w] of [[0, 1], [0, -1], [1, 1], [1, -1]]) { const x = r.x + r.dx * u * r.len - r.dz * w * r.hw, z = r.z + r.dz * u * r.len + r.dx * w * r.hw, p = inside(x, z, CAR.radius * 2 + 0.2); assert.ok(Math.hypot(p.x - x, p.z - z) < 1e-9, `${id}: no dead end behind a ramp`); } }
    for (const b of BUMPERS) { const p = inside(b.x, b.z, b.r + BALL.radius * 2 + 0.2); assert.ok(Math.hypot(p.x - b.x, p.z - b.z) < 1e-9, 'a ball fits between a bumper and the wall'); }
  }
});

// every way to score, at both hoops
const shot = (court, team, out, side, t = SHOT.beat, rules) => { const m = alone(court, rules), c = m.cars[team], h = HOOPS[team], x = h.x - h.nx * out + h.tx * side, z = h.z - h.nz * out + h.tz * side; if (!clear(x, z, CAR.radius)) return null; stand(m, m.cars[1 - team], h.x + h.nx * 0.5, h.z + h.nz * 0.5); stand(m, c, x, z); m.grab(c); const go = (b) => { const all = [idle, idle]; all[team] = { aim: null, btn: b }; m.step(all); }; for (let i = 0; i < t / STEP; i++) go(true); m.cars[1 - team].noCatch = 9; for (let i = 0; i < 330 && m.phase === 'play'; i++) go(false); const e = m.events.find((q) => q.type === 'basket'); return e ? { ...e, D: Math.hypot(out, side) } : false; };
test('box courts: a well-timed shot drops from all over the floor, a bad one does not, and threes start at the painted line', () => {
  for (const id of NEW) for (const team of [0, 1]) { let n = 0; for (const out of [6, 12, 20, 30, 42, 55]) for (const side of [-24, -13, 0, 13, 24]) { const e = shot(id, team, out, side); if (e === null) continue; n++; assert.ok(e && e.team === team && e.swish, `${id}, team ${team}, from ${out} ${side}`); assert.equal(e.three, e.D > HOOP.three, `${id} ${out} ${side}`); if (e.D > 10) assert.ok(!shot(id, team, out, side, SHOT.beat * 0.4), `too soon from ${out} ${side} on ${id}`); } assert.ok(n > 10, `${id}: ${n} places`); }
});
test('box courts: every ramp slams at the hoop it points at, and at no other', () => {
  for (const rules of RULES) for (const id of NEW) { lay(id); const n = RAMPS.length; for (let i = 0; i < n; i++) for (const team of [0, 1]) for (const off of [-2.5, 0, 2.5]) {
    const m = alone(id, rules), r = RAMPS[i], c = m.cars[team], o = m.cars[1 - team], x = r.x - r.dx * 7 - r.dz * off, z = r.z - r.dz * 7 + r.dx * off; stand(m, o, HOOPS[1 - team].x * 0.95, HOOPS[1 - team].z); stand(m, c, x, z); c.a = c.arm = r.a; m.grab(c); let e = null; const all = [idle, idle]; all[team] = { aim: { x: r.dx, z: r.dz }, btn: false }; for (let k = 0; k < 300 && !e; k++) { m.step(all); e = m.events.find((q) => q.type === 'basket'); m.events.length = 0; assert.ok(held(c.p)); }
    assert.equal(!!e?.dunk, r.s === (team ? -1 : 1), `${id} ramp ${i} team ${team} ${off}`); if (e) assert.equal(e.team, team); } }
});
test('box courts: blocks off a ramp and stretched arms work at every hoop', () => {
  for (const id of NEW) for (const team of [0, 1]) {
    let up = 0, arm = 0; const h = HOOPS[1 - team]; lay(id); const mine = RAMPS.map((r, i) => i).filter((i) => RAMPS[i].s === (team ? 1 : -1)); // team defends the hoop the others shoot at
    const lob = (m, foe) => { const at = inside(h.x - h.nx * 20, h.z - h.nz * 20); stand(m, foe, at.x, at.z); m.grab(foe); foe.loadT = SHOT.beat; foe.arm = Math.atan2(h.z - foe.p.z, h.x - foe.p.x); m.shoot(foe); m.events.length = 0; }, hit = (m) => m.events.some((e) => e.type === 'swat' && e.block);
    for (const i of mine) for (let t = 0; t < 1.1; t += 0.1) { const m = alone(id, 'blocks'), r = RAMPS[i], c = m.cars[team], foe = m.cars[1 - team]; lob(m, foe); stand(m, c, r.x - r.dx * 5, r.z - r.dz * 5); c.a = r.a; for (let k = 0; k < 220 && m.phase === 'play' && !hit(m); k++) { const all = [idle, idle]; if (k * STEP > t) all[team] = { aim: { x: r.dx, z: r.dz }, btn: m.inReach(c) && k % 2 === 0 }; m.step(all); } if (hit(m)) { up++; for (let k = 0; k < 30; k++) m.step([idle, idle]); assert.ok((m.ball.p.x - h.x) * h.nx + (m.ball.p.z - h.z) * h.nz < 3, 'it flies away from the wall'); } }
    for (const share of [0.3, 0.6]) { const m = alone(id, 'tow'), c = m.cars[team], foe = m.cars[1 - team]; lob(m, foe); stand(m, c, foe.p.x + (h.x - foe.p.x) * share, foe.p.z + (h.z - foe.p.z) * share); for (let k = 0; k < 220 && m.phase === 'play' && !hit(m); k++) { const all = [idle, idle]; all[team] = { aim: null, btn: m.inReach(c) }; m.step(all); } arm += hit(m); }
    assert.ok(up >= 2, `${id} team ${team}: ${up} blocks off a ramp`); assert.equal(arm, 2, `${id} team ${team}: arms`);
  }
});
test('box courts: a pass across the court lands near a team-mate, wherever they stand', () => {
  for (const id of NEW) { lay(id); for (const s of [1, -1]) for (const [x, z] of [[BOX.halfL - 5, BOX.halfW - 5], [4 - BOX.halfL, 6], [BOX.halfL - 6, 5 - BOX.halfW]]) { const m = new Match({ court: id, size: 2, seed: 3 }), [c, mate] = m.cars, at = inside(x * s, z * s, 4); for (const q of m.cars) { q.bot = null; q.noCatch = 9; } mate.noCatch = 0; m.phase = 'play'; stand(m, m.cars[2], HOOPS[0].x, HOOPS[0].z); stand(m, m.cars[3], HOOPS[1].x, HOOPS[1].z); if (!clear(at.x, at.z, 2)) continue; stand(m, c, at.x * 0.1, at.z * 0.1 + 5 * s); stand(m, mate, at.x, at.z); m.grab(c); c.loadT = 0.05; m.shoot(c); for (let i = 0; i < 260 && !m.ball.holder; i++) m.step(m.cars.map(() => idle)); assert.equal(m.ball.holder, mate, `${id} to ${at.x},${at.z}`); } }
});

test('box courts: a ball let go anywhere, at any speed, stays inside and never comes to rest on a bumper, on the hill or behind a board', () => {
  let r = 9; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (const id of COURTS.map((c) => c.id)) for (let i = 0; i < 100; i++) {
    const m = new Match({ court: id, practice: true, seed: 4 }), b = m.ball, at = inside((rnd() - 0.5) * 2 * BOX.halfL, (rnd() - 0.5) * 2 * BOX.halfW, 2); m.phase = 'over'; Object.assign(b.p, { x: at.x, y: ground(at.x, at.z) + 2 + rnd() * 24, z: at.z }); if (i % 5 === 0 && BUMPERS.length) Object.assign(b.p, { x: BUMPERS[i / 5 % BUMPERS.length].x, z: BUMPERS[i / 5 % BUMPERS.length].z }); if (i % 13 === 0) Object.assign(b.p, { x: 0, z: 0 }); Object.assign(b.v, i % 3 ? { x: (rnd() - 0.5) * 120, y: rnd() * 30, z: (rnd() - 0.5) * 120 } : { x: 0, y: 0, z: 0 });
    for (let k = 0; k < 120 * 7; k++) { m.stepBall(STEP); assert.ok(held(b.p, BALL.radius), `${id} ${JSON.stringify(b.p)}`); } if (id === 'home') continue; // the home court keeps its own ways
    const q = b.p, slow = Math.hypot(b.v.x, b.v.y, b.v.z) < 1; if (slow) { assert.ok(ground(q.x, q.z) < 0.4 && q.y < 2.4, `${id}: lies at ${JSON.stringify(q)}`); assert.ok(BUMPERS.every((w) => Math.hypot(w.x - q.x, w.z - q.z) >= w.r + BALL.radius - 1e-6)); }
  }
});
test('pinball: a bumper throws back cars and balls faster than a gentle push, and says so', () => {
  const m = alone('pinball'), c = m.cars[0], q = BUMPERS[0]; m.cars[1].p.x = -30; stand(m, c, q.x - 9, q.z); Object.assign(m.ball.p, { x: -30, y: 2, z: 20 }); let far = 0, hit = false; for (let i = 0; i < 120; i++) { m.step([{ aim: hit ? null : { x: 0.5, z: 0 }, btn: false }, idle]); hit ||= m.events.some((v) => v.type === 'bumper'); far = Math.max(far, hit ? q.x - c.p.x : 0); } const e = m.events.find((v) => v.type === 'bumper'); assert.ok(e && e.i === 0 && e.car === c && far > q.r + 9, String(far));
  const p = { x: q.x - 6, y: BALL.radius, z: q.z }, v = { x: 8, y: 0, z: 0 }; let back = null; for (let i = 0; i < 90 && !back; i++) { back = moveBall(p, v, STEP); if (back?.hit !== 'bumper') back = null; } assert.ok(back && back.i === 0 && v.x < -20 && v.y > 5); 
});
test('the hill: slow you drive over it, fast you fly over it, and a ball on it rolls off', () => {
  for (const [push, fly] of [[0.35, false], [1, true]]) { const m = alone('hill'), c = m.cars[0]; stand(m, m.cars[1], 30, 20); stand(m, c, -30, 0); Object.assign(m.ball.p, { x: 30, y: 2, z: -20 }); let top = 0, air = 0, tilt = 0; for (let i = 0; i < 700 && c.p.x < 24; i++) { m.step([{ aim: { x: push, z: 0 }, btn: false }, idle]); top = Math.max(top, c.p.y); air = Math.max(air, c.p.y - ground(c.p.x, c.p.z)); tilt = Math.max(tilt, c.pitch); } assert.ok(c.p.x >= 24 && top > HILLS[0].h - 0.1 && tilt > 0.2, `${top} ${tilt}`); assert.equal(air > 1.5, fly, `${push}: ${air}`); }
  const p = { x: 2, y: 8, z: 1 }, v = { x: 0, y: 0, z: 0 }; for (let i = 0; i < 480; i++) moveBall(p, v, STEP); assert.ok(Math.hypot(p.x, p.z) > HILLS[0].r);
});

const play = (o, each) => { const m = new Match({ allBots: true, minutes: 2, ...o }), got = { shots: 0, slams: 0, bumps: 0, blocks: 0, t: 0 }; while (m.phase !== 'over' && got.t < 500) { m.step(); got.t += STEP; for (const e of m.events.splice(0)) { got.shots += e.type === 'shoot'; got.slams += !!e.dunk; got.bumps += e.type === 'bumper'; got.blocks += e.type === 'swat' && e.block; } each?.(m); } got.m = m; return got; };
for (const rules of RULES) test(`box courts, ${rules}: computer matches finish on every court, both sides score, and about as much as at home`, () => {
  const rate = {}; for (const id of COURTS.map((c) => c.id)) {
    const pts = [0, 0]; let T = 0, shots = 0, slams = 0, bumps = 0, blocks = 0; for (const size of [1, 2]) for (const skill of [0, 1, 2]) for (const seed of [1, 2]) { const s = play({ rules, court: id, size, skill, seed: seed * 7 }, (m) => { for (const p of [m.ball.p, ...m.cars.map((c) => c.p)]) if (!held(p)) assert.fail(`${id} ${JSON.stringify(p)}`); }); assert.equal(s.m.phase, 'over'); T += s.t / 60; pts[0] += s.m.score[0]; pts[1] += s.m.score[1]; shots += s.shots; slams += s.slams; bumps += s.bumps; blocks += s.blocks; }
    rate[id] = (pts[0] + pts[1]) / T; console.log(`${rules} ${id}: ${rate[id].toFixed(1)} pts/min (${pts.join('-')}), ${(shots / T).toFixed(1)} shots, ${(slams / T).toFixed(1)} slams, ${(blocks / T).toFixed(1)} blocks, ${(bumps / T).toFixed(1)} bumps`);
    assert.ok(rate[id] > rate.home * 0.6 && rate[id] < rate.home * 1.6, `${id}: ${rate[id]}, home ${rate.home}`); assert.ok(Math.min(...pts) > Math.max(...pts) * 0.5, `${id}: ${pts}`); assert.ok(shots > 10 && slams > 5); assert.equal(bumps > 0, id === 'pinball');
  }
});
test('box courts: the same seed on the same court is the same match, whatever was played before', () => {
  const run = (id) => { const l = []; const s = play({ court: id, size: 2, skill: 2, seed: 11 }, (m) => { if (m.time % 1 < STEP) l.push(m.ball.p.x, m.ball.p.y, ...m.cars.map((c) => c.p.z)); }); return JSON.stringify([l, s.m.score]); };
  const first = Object.fromEntries(COURTS.map((c) => [c.id, run(c.id)])); for (const c of [...COURTS].reverse()) assert.equal(run(c.id), first[c.id], c.id);
});
for (const court of ['hill', 'pinball', 'corner']) test(`${court}: both sides of an online match agree`, () => {
  const w = pair(Match, { court }, SHOEBOX, { lag: 0.07, jitter: 0.03, loss: 0.08 }), quiet = () => idle;
  try {
    for (let i = 0; i < 60 * 30; i++) w.frame(1 / 60, [boxGo(0), boxGo(1)]); for (let i = 0; i < 60 * 5; i++) w.frame(1 / 60, [quiet, quiet]);
    const [h, g] = [w.host.m, w.guest.m]; assert.equal(g.court, court); assert.deepEqual(g.score, h.score); h.cars.forEach((c, i) => assert.ok(flat(c.p, g.cars[i].p) < 0.6)); const told = (k, type) => w.events[k].filter((e) => e.type === type).length; for (const type of ['basket', 'steal', 'bumper']) assert.equal(told(1, type), told(0, type), type); if (court === 'pinball') assert.ok(told(0, 'bumper') > 0);
  } finally { w.end(); }
});
