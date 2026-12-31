// Alley-Oop: do the computer drivers play it as a two-man game? Situations with a clear right answer, tried a few times each.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, STEP, HOOPS, flat } from '../js/sim.js';
import { think } from '../js/bots.js';
import { lobWorth } from '../js/brain-oop.js';
import { pack } from '../net/state.js';

const H = HOOPS[0], idle = { steer: 0, throttle: 0, drift: false, left: false, right: false };
// Cars 0 and 1 play at the hoop on the right. at: [distance from that hoop, z, speed toward it] for each car. people: these ones are not computer drivers
function set(at, { skill = 1, size = 2, seed = 1, people = [], ball = 0, ...o } = {}) {
  const m = new Match({ shot: 'oop', size, skill, seed, allBots: true, ...o }); m.phase = 'play';
  m.cars.forEach((c, i) => { const [D, z, v = 0] = at[i] || [110, 25 - i * 8]; if (people.includes(i)) c.bot = null; Object.assign(c.p, { x: H.x - D, y: 0.98, z }); const l = Math.hypot(D, z) || 1; c.f = { x: D / l, y: 0, z: -z / l }; c.v = { x: c.f.x * v, y: 0, z: c.f.z * v }; c.speed = v; }); m.grab(m.cars[ball]); m.events = []; return m;
}
function run(m, secs, { act = () => idle, stop = () => false, each } = {}) { const got = []; for (let t = 0; t < secs; t += STEP) { m.step(m.cars.map((c) => ({ ...idle, ...act(c, t) }))); each?.(t); for (const e of m.events.splice(0)) got.push({ ...e, t }); if (stop(got)) break; } return got; }
const has = (type) => (l) => l.some((e) => e.type === type), many = (n, f) => { let k = 0; for (let seed = 1; seed <= n; seed++) k += !!f(seed); return k; };

test('nobody in the way and a team-mate on the run: they score, mostly the three-point way', () => {
  for (const skill of [1, 2]) { let made = 0; const n = many(8, (seed) => { const e = run(set([[58, 8, 15], [40, -14, 28]], { skill, seed, people: [2, 3] }), 5, { stop: has('basket') }).find((e) => e.type === 'basket'); made += !!e; return e?.pts >= 3; }); assert.ok(made >= 7 && n >= 5, `level ${skill}: ${made} baskets, ${n} worth three, of 8`); }
});
test('a lob is worth less with a rival waiting under it, and nothing to a person who is standing still', () => {
  const free = set([[50, 0], [32, -10, 28]]), held = set([[50, 0], [32, -10, 28], [10, -4], [9, 4]]), still = set([[50, 0], [32, -10, 0]], { people: [1] }), going = set([[50, 0], [32, -10, 28]], { people: [1] }), w = (m) => lobWorth(m, m.cars[0], m.cars[1]);
  assert.ok(w(free) > 2.3, w(free)); assert.ok(w(held) < w(free) * 0.6, `${w(held)} ${w(free)}`); assert.equal(w(still), 0); assert.ok(w(going) > 2.3, w(going));
});
test('it feeds a person who runs at the hoop, at every level', () => {
  for (const skill of [0, 1, 2]) { const n = many(8, (seed) => { let m, to = null; m = set([[55, 8, 10], [50, -12, 30]], { skill, seed, people: [1, 2, 3] }); run(m, 1.5, { act: (c) => c.id === 1 ? { throttle: 1 } : idle, each: () => { to ||= m.events.find((e) => e.type === 'lob')?.to; } }); return to === m.cars[1]; }); assert.ok(n >= 6, `level ${skill}: ${n} of 8`); }
});
test('with a person on the ball it makes real runs at the hoop, again and again, and stays out of their way', () => {
  for (const skill of [0, 2]) {
    const m = set([[60, 6], [80, 0]], { skill, people: [0, 2, 3] }), [a, b] = m.cars; let runs = 0, from = 0, near = 99; run(m, 14, { each: (t) => { const D = flat(b.p, H); if (D > 30) from = D; if (D < 17 && from) { if (b.speed > 20) runs++; from = 0; } if (t > 2) near = Math.min(near, flat(a.p, b.p)); } });
    assert.ok(runs >= 2, `level ${skill}: ${runs} runs`); assert.ok(near > 8, `came as close as ${near}`);
  }
});
test('with three, one runs and one stays out', () => {
  const m = set([[60, 0], [45, 12], [45, -12]], { size: 3, people: [0, 3, 4, 5] }); let both = 0, n = 0; run(m, 8, { each: (t) => { if (t < 2) return; n++; both += flat(m.cars[1].p, H) < 28 && flat(m.cars[2].p, H) < 28; } }); assert.ok(both < n * 0.1, `both under the hoop ${both} of ${n}`);
});
test('in mid-air with a rival coming up at it, a good driver gives the ball to whoever is free', () => {
  const go = (skill) => many(12, (seed) => { // on the way up, 25 out, a rival leaves the floor to block it, a team-mate is on the run
    const m = set([[25, 0, 28], [36, -18, 28], [10, 3], [70, 30]], { skill, seed, people: [2, 3] }), [a, , d] = m.cars; Object.assign(a, { grounded: false }); a.p.y = 4; a.v = { x: 14, y: 23, z: 0 }; let up = 0; const l = run(m, 1, { act: (c, t) => { if (c !== d || t < 0.14) return idle; up++; return up < 4 || (up > 8 && up < 12) ? { left: true, right: true } : idle; /* a small jump and a big one */ } }), at = l.findIndex((e) => (e.type === 'lob' || e.type === 'pass') && e.car === a);
    return at >= 0 && l[at].t < 0.55 && l.slice(0, at).some((e) => e.type === 'leap');
  }), [rookie, star] = [go(0), go(2)]; assert.ok(star >= 7 && star > rookie, `${star} of 12, rookie ${rookie}`);
});
test('it goes up for a lob at the right moment: most leaps get there', () => {
  let n = 0, leaps = 0; for (const D of [28, 38, 46]) for (let seed = 1; seed <= 6; seed++) { // nobody jumps for this lob, so it is only about the timing
    const m = set([[50, 0], [D, -8], [12, 5], [90, 20]], { skill: 2, seed, people: [0, 1, 3] }), l = run(m, 3, { act: (c, t) => c.id === 0 && t > 0.3 && t < 0.34 ? { right: true } : idle, stop: has('block') }); n += has('block')(l); leaps += has('leap')(l); } assert.ok(leaps >= 8 && n >= leaps * 0.8, `${n} blocks from ${leaps} leaps`);
});
test('ahead with seconds to go it keeps the ball, behind it goes', () => {
  const go = (score) => many(6, (seed) => { const m = set([[60, 0, 20], [100, 20]], { skill: 2, seed, people: [1, 2, 3] }); m.clock = 4; m.score = [...score]; return run(m, 3.9).some((e) => ['jump', 'lob'].includes(e.type)); }); assert.equal(go([9, 5]), 0); assert.ok(go([5, 7]) >= 5);
});
test('taking over in the middle of anything works, with an empty memory', () => {
  const m = new Match({ shot: 'oop', size: 3, skill: 1, seed: 5, allBots: true }), seen = new Set(); for (let i = 0; i < 120 * 60; i++) { m.step(idle); for (const e of m.events.splice(0)) seen.add(e.type); if (i % 45 === 44) pack(m).cars.forEach((q, j) => { for (const k in m.cars[j].bot) if (m.cars[j].bot[k] !== undefined) assert.ok(k in q.bot, `${k} is not sent to the others online`); }); if (i % 45 === 0) for (const c of m.cars) { c.bot = i % 90 ? {} : { mode: '', t: 0, seed: 0.3 }; const o = think(m, c, STEP); assert.ok(Number.isFinite(o.steer + o.throttle + o.side)); } }
  for (const c of m.cars) for (const [k, v] of Object.entries(c.bot)) { assert.match(k, /^[a-zA-Z]\w{0,15}$/); assert.ok(['number', 'string', 'boolean', 'undefined'].includes(typeof v) && (typeof v !== 'number' || Number.isFinite(v)), `${k}: ${v}`); } assert.ok(seen.has('jump'));
});
test('Free play: it stands ready, slams what you lob it, and gives the ball back at once', () => {
  let made = 0, held = 0, back = 0; for (let seed = 1; seed <= 4; seed++) { const m = new Match({ shot: 'oop', practice: true, seed, skill: 0 }), [a, b] = m.cars; m.phase = 'play'; Object.assign(a.p, { x: H.x - 45, y: 0.98, z: 5 }); m.grab(a); made += !!run(m, 6, { act: (c, t) => c === a && t > 2.5 && t < 2.55 ? { right: true } : idle, stop: has('basket') }).some((e) => e.oop);
    const q = new Match({ shot: 'oop', practice: true, seed, skill: 0 }), [y, z] = q.cars; q.phase = 'play'; Object.assign(y.p, { x: 10, z: 0 }); q.grab(z); for (held = 0; q.ball.holder === z && held < 9; held += STEP) q.step(idle); back = Math.max(back, held); } assert.equal(made, 4); assert.ok(back < 3, `${back} s`);
});
