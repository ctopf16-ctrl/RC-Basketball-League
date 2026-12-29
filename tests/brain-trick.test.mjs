// Computer drivers in Flip Shot and Pop Shot, put in situations with a clear right answer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, STEP, HOOPS, flat } from '../js/sim.js';
import { CAR } from '../js/config.js';
import { reach, speedFor, reachPop } from '../js/brain-trick.js';
const idle = { steer: 0, throttle: 0 }, H = HOOPS[0];
// cars: [x, z, facing (1 is toward the hoop team 0 shoots at), speed]. Everybody is a bot unless `people` says so
const setup = (shot, { size = 1, skill = 2, seed = 5, cars, people = [], holder = 0 }) => {
  const m = new Match({ shot, size, skill, seed, humans: people }); m.phase = 'play'; m.cars.forEach((c, i) => { const [x, z, f = 1, v = 0] = cars[i]; Object.assign(c.p, { x, y: CAR.rideHeight, z }); c.f = { x: f, y: 0, z: 0 }; c.v = { x: f * v, y: 0, z: 0 }; c.speed = v; });
  if (holder !== null) { Object.assign(m.ball.p, m.cars[holder].p, { y: 3.2 }); m.grab(m.cars[holder]); m.cars[holder].safe = 0; } m.events.length = 0; m.pathT = 0; return m;
};
const run = (m, secs, input = idle, each = () => false) => { const seen = []; for (let t = 0; t < secs; t += STEP) { m.step(typeof input === 'function' ? input(m) : input); seen.push(...m.events.splice(0)); if (each(m, t, seen)) break; } return seen; };
const has = (seen, type) => seen.some((e) => e.type === type), over = (m, t, seen) => has(seen, 'basket') || has(seen, 'miss');

test('they know how far the ball goes, just as the game works it out', () => {
  for (const v of [0, 10, 20, 32]) { const m = setup('flip', { cars: [[-40, 0, 1, v], [60, 35]] }), c = m.cars[0], l = m.landing(m.ball.p, m.flipThrow(c, false)); assert.ok(Math.abs(l.x - c.p.x - reach(v)) < 0.5, `flip at ${v}`); if (v) assert.ok(Math.abs(speedFor(reach(v)) - v) < 0.3); }
  for (const [h, v] of [[3, 0], [7, 20], [11, 10]]) { const m = setup('pop', { cars: [[-40, 0, 1, v], [60, 35]] }), c = m.cars[0]; m.ball.p.y = c.p.y + h; assert.ok(Math.abs(m.landing(m.ball.p, m.popThrow(c)).x - c.p.x - reachPop(h, v)) < 0.5, `pop at ${h}`); }
});
for (const shot of ['flip', 'pop']) test(`${shot}: alone with the ball every level gets a shot away soon, on the move, and better drivers are more exact`, () => {
  const wide = [0, 0, 0];
  const made = [0, 1, 2].map((skill) => { let hit = 0, fast = 0; for (let seed = 1; seed <= 24; seed++) {
    const m = setup(shot, { skill, seed, cars: [[-10, (seed % 5) * 8 - 16, 1, 20], [-60, 35, -1]], people: [1] }); let v = 0; const seen = run(m, 8, idle, (m, t, s) => { if (!v && has(s, 'shoot')) { v = Math.abs(m.cars[0].speed); const l = m.landing(m.ball.p, m.ball.v); wide[skill] += l ? flat(l, H) / 24 : 1; } return over(m, t, s); });
    assert.ok(has(seen, 'shoot'), `level ${skill} seed ${seed}`); hit += has(seen, 'basket'); fast += v > 8; } assert.ok(fast > 12, `${fast} of 24 while driving`); return hit; });
  console.log(`${shot}: of 24, by level:`, made.join(' '), 'and this far off the middle:', wide.map((w) => w.toFixed(1)).join(' ')); assert.ok(made[0] >= 7 && made[2] >= 15 && wide[2] < wide[0]);
});
test('Flip Shot: driving away from the hoop with it close behind, they throw it over their shoulder', () => {
  let back = 0, hit = 0; for (let seed = 1; seed <= 12; seed++) { const m = setup('flip', { seed, cars: [[H.x - 13, 0, -1, 14], [-60, 35, -1]], people: [1] }), seen = run(m, 4, idle, (m, t, s) => { back += s.some((e) => e.type === 'shoot') && m.ball.shot?.back && !m.said ? (m.said = 1) : 0; return over(m, t, s); }); hit += has(seen, 'basket'); }
  assert.ok(back >= 9 && hit >= 7, `${back} over the shoulder, ${hit} in`);
});
test('right under the hoop they back out and put it in, instead of driving a lap', () => {
  for (const shot of ['flip', 'pop']) { let hit = 0, slow = 0; for (let seed = 1; seed <= 12; seed++) { const m = setup(shot, { seed, cars: [[H.x - 7, 2, 1, 0], [-60, 35, -1]], people: [1] }); let at = 9; const seen = run(m, 5, idle, (m, t, s) => { if (at === 9 && has(s, 'shoot')) at = t; return over(m, t, s); }); hit += has(seen, 'basket'); slow += at > 2; } assert.ok(hit >= 8 && slow <= 2, `${shot}: ${hit} in, ${slow} slow`); }
});
test('Pop Shot: they pop it up on the way and hit it before it is back on the car', () => {
  let moving = 0; for (let seed = 1; seed <= 6; seed++) { const m = setup('pop', { skill: 1, seed, cars: [[-5, 6, 1, 25], [-60, 35, -1]], people: [1] }); let up = -1, at = 0, h = 0; run(m, 6, idle, (m, t, s) => { if (up < 0 && has(s, 'pop')) { up = t; moving += m.cars[0].speed > 15; } if (has(s, 'shoot')) { at = t; h = m.ball.p.y; return true; } }); assert.ok(up >= 0 && at > up && at - up < 1.9 && h > 3.5, `up ${up} hit ${at} at ${h}`); }
  assert.ok(moving >= 4, `${moving} of 6 while driving`);
});
test('Pop Shot: with a rival right in the way, some shots go round them', () => {
  let bent = 0, shots = 0; for (let seed = 1; seed <= 20; seed++) { const m = setup('pop', { seed, cars: [[22, 0, 1, 15], [32, 1, 1, 15]], people: [1] }); run(m, 4, (m) => ({ steer: 0, throttle: 0.4 }), (m, t, s) => { const e = s.find((e) => e.type === 'shoot'); shots += !!e; bent += !!e?.hook; return !!e; }); } assert.ok(shots >= 10 && bent >= 3, `${bent} of ${shots}`);
});
test('somebody comes straight at them and a team-mate is free by the hoop: pass', () => {
  for (const shot of ['flip', 'pop']) { let passed = 0; for (let seed = 1; seed <= 12; seed++) { const m = setup(shot, { size: 2, seed, cars: [[-2, 12, 1, 22], [22, -16, 1, 10], [17, 14, -1, 25], [-45, 20, 1, 10]] }), e = run(m, 2.5, idle, (m, t, s) => s.some((e) => ['pass', 'steal', 'shoot'].includes(e.type))).find((e) => ['pass', 'steal', 'shoot'].includes(e.type)); passed += e?.type === 'pass' && e.to === m.cars[1]; } assert.ok(passed >= 6, `${shot} ${passed} of 12`); }
});
test('ahead with a few seconds left they keep the ball, behind they get a shot away', () => {
  for (const shot of ['flip', 'pop']) { let kept = 0, tried = 0; for (let seed = 1; seed <= 8; seed++) for (const ahead of [true, false]) { const m = setup(shot, { seed, cars: [[5, 0, 1, 25], [-30, 20, 1, 0]], people: [1] }); m.clock = 4; m.score = ahead ? [8, 6] : [6, 8]; const seen = run(m, 3.9); if (ahead) kept += !has(seen, 'shoot') && m.owner === m.cars[0]; else tried += has(seen, 'shoot'); } assert.ok(kept >= 7 && tried >= 7, `${shot}: kept ${kept}, tried ${tried} of 8`); }
});
test('Pop Shot: a rival who pops it up next to them gets knocked over now and then, and a beginner does that less', () => {
  const n = [0, 2].map((skill) => { let k = 0; for (let seed = 1; seed <= 30; seed++) { const m = setup('pop', { skill, seed, cars: [[6, 1, -1, 8], [0, 0, -1, 8]], people: [1], holder: 1 }); m.popUp(m.cars[1]); const quick = run(m, 0.2, { steer: 0, throttle: 0.3 }); assert.ok(!has(quick, 'flip'), 'nobody is that quick'); const seen = run(m, 1.3, { steer: 0, throttle: 0.3 }); k += seen.some((e) => (e.type === 'wreck' && e.car === m.cars[1]) || e.type === 'block'); } return k; });
  assert.ok(n[1] > n[0] && n[1] >= 5 && n[0] <= 15, n.join(' '));
});
test('a driver who takes over in mid-play, with the ball in the air above the car or anywhere, just plays on', () => {
  for (const shot of ['flip', 'pop']) for (const bot of [{}, { mode: '', t: 0, seed: 0.5 }, { mode: 'ball' }]) for (const holder of [0, 1, null]) { const m = setup(shot, { size: 2, cars: [[0, 0, 1, 20], [5, 10, 1], [20, 0, -1], [30, 9, -1]], holder }); if (shot === 'pop' && holder === 0) m.popUp(m.cars[0]); m.cars[0].bot = { ...bot }; run(m, 3); assert.ok(m.cars.every((c) => Number.isFinite(c.p.x + c.v.x + c.f.x))); for (const v of Object.values(m.cars[0].bot)) assert.ok(v === null || v === undefined || ['number', 'string', 'boolean'].includes(typeof v)); }
});
test('Free shoot and full matches keep seeing tries', () => {
  for (const shot of ['flip', 'pop']) for (const size of [1, 3]) { const m = new Match({ shot, size, skill: 2, minutes: 2, allBots: true, seed: 3003 }); let last = 0, long = 0; while (m.phase !== 'over' && m.time < 400) { m.step(idle); for (const e of m.events.splice(0)) if (['shoot', 'basket', 'overtime'].includes(e.type)) { long = Math.max(long, m.time - last); last = m.time; } } console.log(`${shot} ${size}v${size}: ${m.score.join('-')}, longest wait ${long.toFixed(0)} s`); assert.ok(m.phase === 'over' && long < 45); }
  for (const shot of ['flip', 'pop']) { const m = new Match({ shot, practice: true, allBots: true, seed: 3 }); const seen = run(m, 25); assert.ok(seen.filter((e) => e.type === 'basket').length >= 2, shot); }
});
