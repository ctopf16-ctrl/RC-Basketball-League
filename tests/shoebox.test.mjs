import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, STEP, HOOPS, RAMPS } from '../shoebox/js/sim.js';
import { BOX, HOOP, RAMP, SPOON } from '../shoebox/js/config.js';
const idle = { aim: null, wind: 0, shoot: false };
const run = (m, s, inp, each) => { for (let i = 0; i < s / STEP; i++) { m.step(typeof inp === 'function' ? inp(m) : inp); each && each(m); } };
const place = (m, x, z, a, hold) => { const c = m.cars[0]; Object.assign(c.p, { x, y: 0, z }); c.a = a; m.phase = 'play'; if (hold) m.grab(c); return c; };
const H = HOOPS[0];
function lob(d, q, turn = 0) { const m = new Match({ practice: true, seed: 3 }), c = place(m, H.x - d, 0, turn, true); let done = false, ok = false, top = 0; run(m, 4, () => { if (c.load >= q) done = true; return { ...idle, shoot: !done }; }, () => { top = Math.max(top, m.ball.p.y); for (const e of m.events.splice(0)) if (e.type === 'basket') ok = e; }); return { ok, top }; }

test('shoebox: every distance can score, no aim assist, always a tall arc', () => {
  for (const d of [12, 20, 30, 40]) { let n = 0; for (let q = 0.03; q < 0.99; q += 0.02) { const r = lob(d, q); if (r.ok) n++; assert.ok(r.top > HOOP.y + 6, `apex ${r.top}`); } console.log(`shoebox from ${d}: ${n}/48 powers score`); assert.ok(n >= 2 && n <= 19); }
  for (let q = 0.3; q < 0.7; q += 0.02) assert.ok(!lob(26, q, 0.3).ok);
});
test('shoebox: a longer wind goes further, and it rolls to a stop', () => {
  const far = (w) => { const m = new Match({ practice: true }), c = place(m, -36, 20, 0, false); m.ball.p.z = -20; run(m, 0.9, { ...idle, wind: w }); run(m, 6, idle); assert.ok(Math.hypot(c.v.x, c.v.z) < 0.1); return c.p.x + 36; };
  const [a, b] = [far(0.2), far(0.8)]; console.log('shoebox roll', a.toFixed(1), b.toFixed(1)); assert.ok(a > 5 && b > a * 1.8);
});
test('shoebox: a fast run off a kicker slams it', () => {
  const r = RAMPS[0], m = new Match({ practice: true }), c = place(m, r.x - r.dx * 9, r.z - r.dz * 9, r.a, true); let dunk = false;
  run(m, 0.85, { ...idle, wind: 1 }); run(m, 2, idle, () => { for (const e of m.events.splice(0)) if (e.type === 'basket') dunk = e.dunk; }); assert.ok(dunk);
});
test('shoebox: bot matches finish, stay in the box and score sensibly', () => {
  for (const size of [1, 2]) for (const skill of [0, 1, 2]) { let pts = 0, line = ''; for (const seed of [1, 2, 3]) {
    const m = new Match({ size, skill, minutes: 2, allBots: true, seed: seed * 7 + skill }), n = {}; let t = 0;
    while (m.phase !== 'over' && t < 700) { m.step(idle); t += STEP; for (const e of m.events.splice(0)) n[e.type + (e.dunk ? '-dunk' : '')] = (n[e.type + (e.dunk ? '-dunk' : '')] || 0) + 1; const b = m.ball.p; for (const p of [b, ...m.cars.map(c => c.p)]) assert.ok(Number.isFinite(p.x + p.y + p.z) && Math.abs(p.x) <= BOX.halfL && Math.abs(p.z) <= BOX.halfW && p.y > -0.01 && p.y < 60); }
    assert.equal(m.phase, 'over'); pts += m.score[0] + m.score[1]; line += ` ${m.score.join('-')} (${n.shoot || 0}sh ${n['basket-dunk'] || 0}dk ${n.steal || 0}st ${n.topple || 0}tp)`; }
    console.log(`shoebox ${size}v${size} skill ${skill}:${line}`); assert.ok(pts > 12 && pts < 260, `${pts}`); }
});
