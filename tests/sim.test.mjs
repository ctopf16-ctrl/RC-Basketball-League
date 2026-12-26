import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, STEP, HOOPS, shell, flat } from '../js/sim.js';
import { COURT } from '../js/config.js';

const idle = { steer: 0, throttle: 0, boost: false, drift: false, action: false };
const run = (m, s, inp = idle, each) => { for (let i = 0; i < s / STEP; i++) { m.step(typeof inp === 'function' ? inp(m) : inp); each && each(m); } };
const place = (m, x, z, tx, tz) => { const c = m.cars[0]; const l = Math.hypot(tx - x, tz - z); Object.assign(c.p, { x, y: 0.85, z }); Object.assign(c.f, { x: (tx - x) / l, y: 0, z: (tz - z) / l }); Object.assign(c.v, { x: 0, y: 0, z: 0 }); m.phase = 'play'; m.grab(c); return c; };

function shot(x, z, delta) {
  const m = new Match({ practice: true, seed: 5 }), c = place(m, x, z, 30.5, 0);
  const seen = [];
  run(m, 4, () => ({ ...idle, action: m.ball.holder === c && c.charge < Math.min(1.05, m.aim(c).need + delta) && !c.done }), () => { if (c.stats.shots) c.done = true; seen.push(...m.events.splice(0)); });
  return seen;
}

test('a perfect release drops from every normal spot', () => {
  let made = 0, n = 0; const missed = [];
  for (let x = -18; x <= 28; x += 4) for (let z = -18; z <= 18; z += 4) { n++; const e = shot(x, z, 0).find(e => e.type === 'basket'); if (e) { made++; assert.equal(e.pts, Math.hypot(30.5 - x, z) > 20 ? 3 : 2); } else missed.push([x, z]); }
  assert.ok(made / n > 0.96, `${made}/${n} missed ${JSON.stringify(missed)}`);
});
test('the meter matters: worse timing, fewer makes', () => {
  const rate = (d) => { let m = 0, n = 0; for (const x of [-6, 0, 8, 14, 20]) for (const z of [-12, -5, 0, 5, 12]) { n++; if (shot(x, z, d).some(e => e.type === 'basket')) m++; } return m / n; };
  const r = [-0.3, -0.2, -0.13, -0.08, 0, 0.08, 0.13, 0.2, 0.3].map(rate); console.log('make rate by timing error', r.join(' '));
  assert.ok(r[4] > 0.95 && r[0] < 0.1 && r[1] < 0.3 && r[8] < 0.25);
});
test('cars never fly: height stays bounded and everything stays inside', () => {
  const m = new Match({ size: 1, allBots: false, seed: 3 }); let hi = 0; const s = {}; let r = 1;
  run(m, 60, () => ({ steer: Math.sin(m.time * 1.3) * 0.8, throttle: 1, boost: true, drift: false, action: false }), () => {
    m.cars[0].boost = 100; for (const c of m.cars) { hi = Math.max(hi, c.p.y); shell(c.p, s); assert.ok(s.d > 0.3, 'car left the arena'); }
    shell(m.ball.p, s); assert.ok(s.d > 0, 'ball left the arena'); assert.ok(Number.isFinite(m.ball.p.x));
  });
  assert.ok(hi < 10.5, `max height ${hi}`);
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
    console.log(`${size}v${size} skill ${skill}: ${m.score.join('-')} ot=${m.overtime} shots ${mk}/${sh} steals ${n.steal || 0} blocks ${n.block || 0} passes ${n.pass || 0} wrecks ${n.wreck || 0} grabs ${n.grab} t=${t | 0}`);
    assert.equal(m.phase, 'over'); assert.ok(m.score[0] + m.score[1] > 4);
  }
});
