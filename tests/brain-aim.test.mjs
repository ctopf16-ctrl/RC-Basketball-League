// Computer drivers in Rooftop, put in situations with a clear right answer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, STEP, HOOPS, flat } from '../js/sim.js';
import { CAR } from '../js/config.js';
const idle = { steer: 0, throttle: 0 }, H = HOOPS[0];
// cars: [x, z, facing (1 is toward the hoop team 0 shoots at), speed]. Everybody is a bot unless `people` says so
const setup = ({ size = 1, skill = 2, seed = 5, cars, people = [], ball = null, holder = null }) => {
  const m = new Match({ size, skill, seed, humans: people }); m.phase = 'play'; m.cars.forEach((c, i) => { const [x, z, f = 1, v = 0] = cars[i]; Object.assign(c.p, { x, y: CAR.rideHeight, z }); c.f = { x: f, y: 0, z: 0 }; c.v = { x: f * v, y: 0, z: 0 }; c.speed = v; });
  if (ball) Object.assign(m.ball.p, ball); if (holder !== null) { m.grab(m.cars[holder]); m.cars[holder].safe = 0; } m.events.length = 0; m.pathT = 0; return m;
};
const run = (m, secs, input = idle, each = () => false) => { const seen = []; for (let t = 0; t < secs; t += STEP) { m.step(typeof input === 'function' ? input(m) : input); seen.push(...m.events.splice(0)); if (each(m, t, seen)) break; } return seen; };

test('the ball is behind them: they flip round at once instead of driving a circle', () => {
  const m = setup({ cars: [[0, 0, -1, 50], [-50, 30, 1]], people: [1], ball: { x: 35, y: 1.6, z: 0 } }), c = m.cars[0]; m.ball.v = { x: 0, y: 0, z: 0 };
  run(m, 0.6); assert.ok(c.f.x > 0.9 && c.v.x > 30, `facing ${c.f.x.toFixed(2)}, speed ${c.v.x.toFixed(0)}`);
});
test('somebody drives past: they cut them off instead of following', () => {
  const m = setup({ cars: [[10, 24, 1, 20], [30, -10, -1, 30]], people: [1], holder: 1 }), [c, r] = m.cars, own = HOOPS[1]; let ahead = false;
  run(m, 2.5, { steer: 0, throttle: 0.9 }, () => { ahead ||= flat(c.p, own) < flat(r.p, own) - 3; return ahead || m.owner === c; }); assert.ok(ahead || m.owner === c, 'gets goal side or takes it');
});
test('nobody takes the ball off somebody who has only just got it, and a beginner waits longer for the moment', () => {
  const secs = [0, 1, 2].map((skill) => { let sum = 0; for (let seed = 1; seed <= 6; seed++) { const m = setup({ skill, seed, cars: [[-8, 0, 1, 20], [0, 0, 1, 20]], people: [1], holder: 1 }); let at = 8; run(m, 8, (m) => ({ steer: 0.35, throttle: 0.7 }), (m, t, seen) => { if (seen.some((e) => e.type === 'steal')) { at = t; return true; } }); sum += at; } return sum / 6; });
  console.log('seconds until the ball is gone, by level:', secs.map((s) => s.toFixed(1)).join(' ')); assert.ok(secs[0] > secs[2] + 0.4 && secs[2] > 0.5, secs.join());
});
test('alone with the ball every level gets a shot away soon, and better drivers hit more', () => {
  const made = [0, 1, 2].map((skill) => { let hit = 0; for (let seed = 1; seed <= 24; seed++) { const m = setup({ skill, seed, cars: [[-10, (seed % 5) * 8 - 16, 1, 20], [-60, 35, -1]], people: [1], holder: 0 }), seen = run(m, 9, idle, (m, t, s) => s.some((e) => e.type === 'basket' || e.type === 'miss')); assert.ok(seen.some((e) => e.type === 'shoot' || e.type === 'basket'), `level ${skill}, seed ${seed}: no try in 9 s`); hit += seen.some((e) => e.type === 'basket'); } return hit; });
  console.log('of 24, by level:', made.join(' ')); assert.ok(made[0] >= 8 && made[2] >= 19 && made[2] > made[0]);
});
test('a team-mate leaves you the ball you are about to get', () => {
  const m = setup({ size: 2, cars: [[10, 0, 1, 25], [2, 14, 1, 20], [-40, 20, -1], [-45, -20, -1]], people: [0, 2, 3], ball: { x: 22, y: 1.6, z: 0 } }); m.ball.v = { x: 0, y: 0, z: 0 };
  const seen = run(m, 1, (m) => m.cars.map((c) => c.id === 0 ? { steer: 0, throttle: 1 } : idle)), got = seen.find((e) => e.type === 'grab'); assert.equal(got?.car, m.cars[0]);
});
test('a team-mate gets open in front of the hoop, and not in your way', () => {
  for (const seed of [1, 2, 3, 4]) { const m = setup({ size: 2, seed, cars: [[-20, 0, 1, 10], [-30, 10, 1, 10], [-60, 30, -1], [-60, -30, -1]], people: [0, 2, 3], holder: 0 }), [a, b] = m.cars; run(m, 4, (m) => m.cars.map(() => idle)); assert.ok(b.p.x > 15 && flat(b.p, H) < 45, `${b.p.x.toFixed(0)}`); assert.ok(Math.abs(b.p.z - a.p.z) > 5, `${b.p.z.toFixed(0)} is in the lane`); }
});
test('one goes for whoever has the ball, the other stays home', () => {
  const m = setup({ size: 2, cars: [[-10, 0, 1], [0, 10, 1], [30, 0, -1, 10], [40, 20, -1]], people: [2, 3], holder: 2 }), own = HOOPS[1]; run(m, 1.2, (m) => m.cars.map(() => ({ steer: 0, throttle: 0.3 }))); const d = m.cars.slice(0, 2).map((c) => flat(c.p, m.cars[2].p)); assert.ok(Math.abs(d[0] - d[1]) > 10, d.map((x) => x.toFixed(0)).join()); assert.ok(m.cars.slice(0, 2).some((c) => flat(c.p, own) < 60));
});
test('a driver who takes over in mid-play, knowing nothing, just plays on', () => {
  for (const bot of [{}, { mode: '', t: 0, seed: 0.5 }]) for (const holder of [0, 1, null]) { const m = setup({ size: 2, cars: [[0, 0, 1], [5, 10, 1], [20, 0, -1], [30, 9, -1]], holder, ball: { x: 10, y: 8, z: 3 } }); m.cars[0].bot = { ...bot }; run(m, 3); assert.ok(m.cars.every((c) => Number.isFinite(c.p.x + c.v.x + c.f.x))); }
});
test('a whole shot never hangs: full matches keep seeing tries', () => {
  for (const size of [1, 3]) { const m = new Match({ size, skill: 2, minutes: 2, allBots: true, seed: 3003 }); let last = 0, long = 0; while (m.phase !== 'over' && m.time < 400) { m.step(idle); for (const e of m.events.splice(0)) if (e.type === 'shoot' || e.type === 'basket' || e.type === 'overtime') { long = Math.max(long, m.time - last); last = m.time; } } console.log(`${size}v${size}: ${m.score.join('-')}, longest wait for a try ${long.toFixed(0)} s`); assert.equal(m.phase, 'over'); assert.ok(long < 70); }
});
test('...but goes for it if you sit still, in Long Shot and in Night Court', async () => {
  { const m = setup({ size: 2, cars: [[2, 0, 1], [-14, 10, 1], [-60, 30, -1], [-60, -30, -1]], people: [0, 2, 3], ball: { x: 22, y: 1.6, z: 0 } }); m.ball.v = { x: 0, y: 0, z: 0 }; run(m, 4, (m) => m.cars.map(() => idle), (m) => m.owner); assert.equal(m.owner, m.cars[1]); }
  const box = await import('../shoebox/js/sim.js'), m = new box.Match({ size: 2, skill: 0, seed: 3, humans: [0, 2, 3] }); m.phase = 'play'; [[0, 0], [-16, 8], [-36, 20], [-36, -20]].forEach(([x, z], i) => { Object.assign(m.cars[i].p, { x, y: 0, z }); m.cars[i].v = { x: 0, y: 0, z: 0 }; }); Object.assign(m.ball.p, { x: 14, y: 1.65, z: 0 }); Object.assign(m.ball.v, { x: 0, y: 0, z: 0 });
  const still = m.cars.map(() => ({ aim: null, btn: false })); for (let i = 0; i < 4 / box.STEP && !m.ball.holder; i++) m.step(still); assert.equal(m.ball.holder, m.cars[1]);
});
