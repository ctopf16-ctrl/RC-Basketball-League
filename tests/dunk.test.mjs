// The three dunk games: every way up to the rim, what it is worth, and how the other side stops it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, STEP, HOOPS } from '../js/sim.js';
import { DUNK, HOOP, THROW } from '../js/config.js';
import { button, flight, ramps, cutter, open, sides } from '../js/dunk.js';
import { pack, unpack } from '../net/state.js';

const H = HOOPS[0], idle = { steer: 0, throttle: 0, drift: false, left: false, right: false };
// a car driving straight at its hoop with the ball, `far` from it
function start(shot, far, speed, o = {}) {
  const m = new Match({ practice: true, seed: 4, ...o, shot }), c = m.cars[0]; m.phase = 'play'; for (const q of m.cars) if (q !== c) Object.assign(q.p, { x: -50, z: 25 });
  Object.assign(c.p, { x: H.x - far, y: 0.98, z: 0 }); c.f = { x: 1, y: 0, z: 0 }; c.v = { x: speed, y: 0, z: 0 }; c.u = { x: 0, y: 1, z: 0 }; m.grab(c); return m;
}
// plays for some seconds. press(t, m, car): is the button down?
function run(m, press, { secs = 5, drive = 1, each } = {}) {
  const got = [], c = m.cars[0]; for (let t = 0; t < secs; t += STEP) { const b = !!press(t, m, c); m.step({ ...idle, throttle: drive, left: b, right: b }); each?.(t, m, c); for (const e of m.events.splice(0)) got.push({ ...e, t }); if (got.some((e) => e.type === 'basket')) break; } return got;
}
const kinds = (l) => l.map((e) => e.type), basket = (l) => l.find((e) => e.type === 'basket');
const tap = (ok) => { let was = false; return (t, m, c) => (was = !was && ok(t, m, c)); }; // press for one step, whenever ok says so
const slams = (t, m, c) => m.ball.holder === c && !c.grounded && button(m, c)[1] && c.dunk.slam < 0;

test('Jump Slam: hold, let go, tap at the rim', () => {
  const m = start('jump', 42, 25), at = tap(slams), l = run(m, (t, m, c) => (t > 0.3 && t < 0.72) || at(t, m, c)), b = basket(l);
  assert.ok(b, kinds(l).join()); assert.ok(b.slam && b.pts === 2); assert.deepEqual(m.score, [2, 0]); assert.equal(m.cars[0].stats.makes, 1);
  assert.ok(kinds(l).indexOf('jump') < kinds(l).indexOf('slam'));
});
test('Jump Slam: a longer hold jumps higher, and a tap barely jumps', () => {
  const top = (hold) => { let y = 0; run(start('jump', 60, 20), (t) => t > 0.3 && t < 0.3 + hold, { secs: 2.5, each: (t, m, c) => { y = Math.max(y, c.p.y); } }); return y; };
  const [a, b, c] = [0.05, 0.25, 0.6].map(top); assert.ok(a < b && b < c, [a, b, c].join()); assert.ok(a < DUNK.low && c > HOOP.y);
});
test('Jump Slam: down and up quickly, far forward and no higher than in Alley-Oop, which keeps its own jump', () => {
  const go = (shot) => { let full = 0, up = 0, air = 0, top = 0, x = 0, far = 0; run(start(shot, 100, 28), (t) => t > 0.2 && t < 0.9, { secs: 3.3, each: (t, m, c) => { if (!full && c.dunk.squat === 1) full = t - 0.2; if (!c.grounded) { if (!up) { up = t; x = c.p.x; } top = Math.max(top, c.p.y); } else if (up && !air) { air = t - up; far = c.p.x - x; } } }); return { full, air, top, far }; };
  const a = go('jump'), b = go('oop'); console.log([a, b].map((q) => `squat ${q.full.toFixed(2)} s, in the air ${q.air.toFixed(2)} s, ${q.far.toFixed(0)} on, ${q.top.toFixed(1)} high`).join(' | '));
  assert.ok(a.full < 0.32 && b.full > 0.45); assert.ok(a.air < b.air * 0.9 && a.far > b.far * 1.1); assert.ok(Math.abs(a.top - b.top) < 0.6);
});
test('Jump Slam: the dots say where it goes: gold means the slam is there', () => {
  let n = 0; for (const far of [30, 36, 42, 50, 60]) for (const hold of [0.25, 0.45]) { let good = null; const m = start('jump', far, 22), at = tap(slams), l = run(m, (t, m, c) => { if (t < 0.3 + hold) good = flight(m, c)?.good ?? good; return (t > 0.3 && t < 0.3 + hold) || at(t, m, c); }, { secs: 3.5 }); if (good) { n++; assert.ok(basket(l), `${far} ${hold}: gold, but no slam`); } }
  assert.ok(n >= 2);
});
test('taking off outside the arc is worth three', () => {
  const from = []; for (const far of [36, 40, 44, 48, 52]) { const at = tap(slams), m = start('jump', far, 30), l = run(m, (t, m, c) => (t > 0.26 && t < 0.78) || at(t, m, c)), b = basket(l); if (b) { from.push(b.pts); assert.equal(b.pts, m.cars[0].dunk.from > THROW.threeLine ? 3 : 2); } }
  assert.ok(from.length > 1);
});
test('a flip in the air on the way is a point more', () => {
  let done = false; const at = tap(slams), m = start('jump', 46, 25), l = run(m, (t, m, c) => (t > 0.26 && t < 0.78) || at(t, m, c) || (!done && !c.grounded && c.p.y > 3 && (done = true))), b = basket(l);
  assert.ok(kinds(l).includes('trick')); assert.ok(b?.slam, kinds(l).join()); assert.equal(b.tricks, 1); assert.equal(b.pts, 3);
});
test('a press a little too soon still slams', () => {
  let when = null; run(start('jump', 42, 25), (t) => t > 0.3 && t < 0.72, { each: (t, m, c) => { if (when === null && slams(t, m, c)) when = t; } }); assert.ok(when);
  const l = run(start('jump', 42, 25), (t) => (t > 0.3 && t < 0.72) || (t > when - 0.15 && t < when - 0.11)); assert.ok(basket(l)?.slam, kinds(l).join()); assert.ok(!kinds(l).includes('trick'));
});

test('Ramp Slam: up the big ramp for three, and there are three ramps at each hoop', () => {
  assert.equal(ramps.length, 6); for (const e of [0, 1]) assert.equal(ramps.filter((r) => r.end === e).length, 3);
  const at = tap(slams), m = start('ramp', 68, 28), l = run(m, (t, m, c) => (t > 0.6 && t < 0.64) || at(t, m, c)), b = basket(l); assert.ok(b?.slam, kinds(l).join()); assert.equal(b.pts, 3);
});
test('Ramp Slam: a car can sit on a ramp and drive off it, and the ball rolls down it', () => {
  for (const r of ramps) {
    const m = new Match({ practice: true, seed: 2, shot: 'ramp' }), c = m.cars[0]; m.phase = 'play'; Object.assign(c.p, { x: r.x - r.dx * 3, y: r.high + 2, z: r.z - r.dz * 3 }); Object.assign(m.ball.p, { x: r.x - r.dx * 2, y: r.high + 4, z: r.z - r.dz * 2 }); c.noCatch = 9;
    let on = false; for (let i = 0; i < 120 * 4; i++) { m.step(i < 120 ? idle : { ...idle, throttle: 1 }); on ||= c.grounded && c.p.y > 1.8; assert.ok(Number.isFinite(c.p.x + c.p.y + m.ball.p.y)); assert.ok(c.p.y > 0.3 && m.ball.p.y > 0.5, 'nothing sinks into it'); } assert.ok(on, 'it stood on the ramp');
  }
});

// Alley-Oop: you with the ball, and a team-mate `far` from the hoop. Both are people unless `bots` says otherwise
function two(far, o = {}) {
  const m = start('oop', o.from ?? 50, 0, { practice: false, size: 2, skill: 1, ...o }), [a, b] = m.cars; for (const q of m.cars) if (q !== b || !o.bots) q.bot = null; Object.assign(b.p, { x: H.x - far, y: 0.98, z: o.z ?? 4 }); b.f = { x: 1, y: 0, z: 0 }; b.v = { x: 0, y: 0, z: 0 }; return [m, a, b];
}
function play(m, act, secs = 5) { const got = []; for (let t = 0; t < secs && !got.some((e) => e.type === 'basket'); t += STEP) { m.step(m.cars.map((c) => ({ ...idle, ...act(t, c) }))); got.push(...m.events.splice(0)); } return got; }
const press = (t, from, key) => t > from && t < from + 0.04 ? key : {}, LEFT = { left: true }, RIGHT = { right: true }, BOTH = { left: true, right: true };

test('Alley-Oop: it jumps and slams like Jump Slam', () => {
  const m = start('oop', 42, 25), at = tap(slams); Object.assign(m.cars[1].p, { x: -50, z: 25 }); const l = run(m, (t, m, c) => (t > 0.3 && t < 0.72) || at(t, m, c)), b = basket(l); assert.ok(b?.slam, kinds(l).join()); assert.equal(b.pts, 2); assert.ok(!kinds(l).includes('lob'));
});
test('Alley-Oop: the right button lobs it to a team-mate, who jumps and slams it for three', () => {
  let up = false; const [m, a, b] = two(34), got = play(m, (t, c) => { if (c === a) return press(t, 0.3, RIGHT); if (c !== b || !m.ball.oop) return {}; const now = b.grounded && !up && button(m, b)[1]; if (now) up = true; return { throttle: 0.8, ...(now && BOTH) }; });
  const lob = got.find((e) => e.type === 'lob'), e = basket(got); assert.equal(lob?.to, b); assert.ok(e?.oop && e.slam, kinds(got).join()); assert.equal(e.pts, 3); assert.equal(e.by, b); assert.equal(e.assist, a); assert.equal(a.stats.assists, 1);
});
test('Alley-Oop: computer team-mates finish most lobs with nobody in the way', () => {
  let in_ = 0, n = 0; for (const far of [16, 24, 32, 44]) for (const z of [-14, 0, 14]) { const [m, a] = two(far, { bots: true, z, seed: far + z }); n++; in_ += !!basket(play(m, (t, c) => c === a ? press(t, 0.3, RIGHT) : {}))?.oop; } assert.ok(in_ >= n * 0.7, `${in_} of ${n}`);
});
test('Alley-Oop: the left button passes, and the team-mate has the ball', () => {
  const [m, a, b] = two(30), got = play(m, (t, c) => c === a ? press(t, 0.3, LEFT) : {}, 2.2); assert.equal(got.find((e) => e.type === 'pass')?.to, b); assert.equal(m.ball.holder, b); assert.ok(!kinds(got).includes('jump') && !kinds(got).includes('flip'));
});
test('Alley-Oop: both work in mid-air', () => {
  for (const [key, type] of [[LEFT, 'pass'], [RIGHT, 'lob']]) { const [m, a] = two(30); let air = false; const got = play(m, (t, c) => c !== a ? {} : t > 0.3 && t < 0.7 ? BOTH : press(t, 1, key), 1.3); air = got.findIndex((e) => e.type === 'jump') < got.findIndex((e) => e.type === type); assert.ok(air && kinds(got).includes(type), kinds(got).join()); assert.ok(!kinds(got).includes('trick')); }
});
test('Alley-Oop: too far away for a lob, it is a pass', () => {
  const [m, a] = two(100), k = kinds(play(m, (t, c) => c === a ? press(t, 0.3, RIGHT) : {}, 0.6)); assert.ok(k.includes('pass') && !k.includes('lob'), k.join());
});
test('Alley-Oop: a rival can go up and knock a lob away with one jump, the stick at rest', () => {
  let went = false; const [m, a] = two(40), d = m.cars[2]; Object.assign(d.p, { x: H.x - 12, y: 0.98, z: 3 }); const got = play(m, (t, c) => { if (c === a) return press(t, 0.3, RIGHT); const o = m.ball.oop; if (c !== d || !o || went || o.t < o.T * 0.8) return {}; assert.equal(button(m, d)[0], 'Block'); went = true; return BOTH; }, 3);
  assert.ok(kinds(got).includes('block'), kinds(got).join()); assert.equal(d.stats.blocks, 1); assert.ok(!basket(got)); assert.ok(!got.some((e) => e.type === 'flip' && e.car === d && !e.shot));
});
// somebody on defence: the other side has the ball at (far, 0), and this car stands at the middle and presses act(t)
function defence(far, act, secs = 2.5, o = {}) {
  const [m, a] = two(H.x + 50), d = m.cars[2]; Object.assign(a.p, { x: far, y: 0.98, z: 0, ...o.at }); Object.assign(d.p, { x: 0, y: 0.98, z: 0 }); d.f = { x: 1, y: 0, z: 0 }; d.v = { x: o.v || 0, y: 0, z: 0 }; let top = 0, side = 0; const got = play(m, (t, c) => { top = Math.max(top, d.p.y); side = Math.max(side, Math.abs(d.p.z)); a.safe = 0; return c === d ? act(t) : {}; }, secs); return { m, a, d, got, top, side };
}
const tapAt = (...at) => (t) => at.some((q) => t > q && t < q + 0.05) ? BOTH : {}, flips = (q) => q.got.filter((e) => e.type === 'flip' && e.car === q.d && !e.shot);
test('Alley-Oop: on defence with the stick at rest the middle button is one high jump, straight up, with nothing to hold', () => {
  const one = defence(60, tapAt(0.3)), held = defence(60, (t) => t > 0.3 ? BOTH : {}); assert.ok(one.top > HOOP.y + 1 && one.top < 18, one.top); assert.ok(Math.abs(held.top - one.top) < 0.01, 'holding it changes nothing');
  assert.ok(Math.abs(one.d.p.x) < 1 && one.side < 1 && one.d.grounded, `came down at ${one.d.p.x}`); assert.equal(flips(one).length, 0);
  for (const again of [0.36, 0.4, 0.6, 0.9, 1.2]) { const q = defence(60, tapAt(0.3, again)); assert.ok(Math.abs(q.top - one.top) < 0.01, `again at ${again}: ${q.top}`); assert.equal(kinds(q.got).filter((k) => k === 'jump' || k === 'leap').length, 1, 'no double jump'); assert.equal(flips(q).length, 0); }
});
test('Alley-Oop: on defence with the stick pushed the middle button is a flip, forward or back', () => {
  const go = (stick, v) => defence(60, (t) => ({ ...stick, ...(t > 0.3 && t < 0.35 && BOTH) }), 0.7, { v });
  for (const stick of [{ throttle: 1 }, { throttle: 0.5 }, { steer: 1 }]) { const q = go(stick, 10); assert.equal(flips(q).length, 1); assert.ok(!flips(q)[0].back && q.d.speed > 30 && q.top < 3, JSON.stringify(stick)); assert.ok(!kinds(q.got).includes('jump')); assert.equal(button(q.m, q.d)[0], 'Flip'); }
  const back = go({ throttle: -1 }, 0); assert.equal(flips(back).length, 1); assert.ok(flips(back)[0].back && back.d.p.x < -5 && back.top < 3 && !kinds(back.got).includes('jump'));
});
test('Alley-Oop: the middle button says Jump while they have it, and Flip for a loose ball or our own', () => {
  const [m, a, b] = two(40), d = m.cars[2]; assert.equal(button(m, d)[0], 'Jump'); assert.equal(button(m, b)[0], 'Flip'); m.pass(a, b); assert.equal(button(m, d)[0], 'Jump'); m.ball.lastPass = null; assert.equal(button(m, d)[0], 'Flip');
  const q = start('jump', 40, 0, { practice: false, size: 2 }); assert.equal(button(q, q.cars[2])[0], 'Flip', 'only in this game');
});
test('Alley-Oop: jumping next to somebody on the ground takes nothing, a roll or a flip takes the ball', () => {
  const jump = defence(5, (t) => t > 0.3 && t < 0.35 ? BOTH : {}, 1.5), roll = defence(5, (t) => t > 0.3 && t < 0.35 ? RIGHT : {}, 1.5); assert.equal(jump.m.ball.holder, jump.a); assert.ok(!kinds(jump.got).some((k) => k === 'steal' || k === 'block'), kinds(jump.got).join()); assert.ok(kinds(roll.got).includes('steal'), kinds(roll.got).join()); const flip = defence(9, (t) => ({ throttle: 1, ...(t > 0.1 && t < 0.15 && BOTH) }), 1); assert.ok(kinds(flip.got).includes('steal'), kinds(flip.got).join());
});
test('Alley-Oop: one tyre just after the other jumps as well, with the stick at rest', () => {
  const q = defence(60, (t) => t > 0.3 && t < 0.36 ? LEFT : t >= 0.36 && t < 0.42 ? BOTH : {}, 0.6); assert.ok(kinds(q.got).includes('jump'), kinds(q.got).join());
});
test('Alley-Oop: a pass is flat, straight and quick, and gets there', () => {
  for (const far of [15, 30, 45]) for (const [vx, vz] of [[0, 0], [20, 0], [-20, 0], [0, 15]]) {
    const [m, a, b] = two(40), run = vx || vz; Object.assign(a.p, { x: -25, z: 0 }); Object.assign(b.p, { x: -25 + far, z: 0 }); const l = Math.hypot(vx, vz) || 1; b.f = { x: run ? vx / l : 1, y: 0, z: vz / l }; b.v = { x: vx, y: 0, z: vz }; let at = 0, top = 0, got = 0;
    for (let t = 0; t < 3 && !got; t += STEP) { m.step(m.cars.map((c) => ({ ...idle, ...(c === a && press(t, 0.3, LEFT)), throttle: c === b && run ? l / 39 : 0 }))); if (m.events.splice(0).some((e) => e.type === 'pass')) at = t; if (at) { top = Math.max(top, m.ball.p.y); if (m.ball.holder === b) got = t - at; } }
    assert.ok(got && got < 0.3 + far / 40, `${far} away, moving ${vx}, ${vz}: ${got} s`); assert.ok(top < 3.5 + far * 0.15, `${far} away, moving ${vx}, ${vz}: ${top} high`);
  }
});
test('Alley-Oop: a lob nobody goes for just comes down', () => {
  const [m, a] = two(34), got = play(m, (t, c) => c === a ? press(t, 0.3, RIGHT) : {}); assert.ok(kinds(got).includes('lob') && !basket(got)); assert.equal(m.ball.oop, null); assert.ok(m.ball.p.y < 8);
});
test('Alley-Oop: the lob goes to whoever is ready for it, and the buttons say what they do', () => {
  const [m, a, b] = two(100, { size: 3 }), c = m.cars[2]; Object.assign(c.p, { x: H.x - 28, y: 0.98, z: -8 }); assert.equal(cutter(m, a), c); assert.ok(open(m, a, c)); assert.ok(!open(m, a, b)); Object.assign(m.cars[3].p, { x: c.p.x + 3, z: c.p.z }); assert.ok(!open(m, a, c), 'somebody is on them');
  assert.deepEqual(sides(m, a), ['Pass', 'Alley-oop']); assert.equal(sides(m, b), null); assert.equal(sides(start('jump', 40, 0), m.cars[0]), null);
});
test('Alley-Oop: in Free play a team-mate practises with you, and gives the ball back', () => {
  const m = new Match({ practice: true, shot: 'oop', seed: 3 }), [a, b] = m.cars; assert.equal(m.cars.length, 2); assert.equal(b.team, 0); assert.ok(b.bot && !a.bot); m.phase = 'play'; Object.assign(a.p, { x: 0, z: 0 }); m.grab(b); const got = []; for (let t = 0; t < 6 && m.ball.holder !== a; t += STEP) { m.step(idle); got.push(...m.events.splice(0)); } assert.ok(kinds(got).includes('pass')); assert.equal(m.ball.holder, a);
  for (const shot of ['aim', 'jump', 'ramp']) assert.equal(new Match({ practice: true, shot }).cars.length, 1);
});
test('Alley-Oop: run at the hoop and a computer team-mate lobs it to you', () => {
  let n = 0; for (let seed = 1; seed <= 8; seed++) { const m = new Match({ shot: 'oop', size: 2, skill: 1, seed }), [a, b, ...foes] = m.cars; m.phase = 'play'; for (const f of foes) f.bot = null; Object.assign(b.p, { x: H.x - 60, y: 0.98, z: 10 }); m.grab(b); let to = null; for (let t = 0; t < 5 && !to; t += STEP) { if (t % 1.2 < STEP) { Object.assign(a.p, { x: H.x - 46, y: 0.98, z: -6 }); a.f = { x: 1, y: 0, z: 0 }; a.v = { x: 25, y: 0, z: 0 }; } for (const f of foes) Object.assign(f.p, { x: -50, z: 25 }); m.step(m.cars.map((c) => ({ ...idle, throttle: c === a ? 1 : 0 }))); to = m.events.splice(0).find((e) => e.type === 'lob')?.to || to; } n += to === a; } assert.ok(n >= 6, `${n} of 8`);
});

test('a flip near somebody in the air goes up and knocks it loose', () => {
  const m = start('jump', 40, 22, { practice: false, size: 1, skill: 0 }), [c, d] = m.cars; c.bot = d.bot = null; c.safe = 0; let pressed = false; const got = [];
  for (let t = 0; t < 3; t += STEP) { const b = t > 0.3 && t < 0.72; if (t < 0.88) { Object.assign(d.p, { x: H.x - 10, y: 0.98, z: 3 }); Object.assign(d.v, { x: 0, y: 0, z: 0 }); d.f = { x: -1, y: 0, z: 0 }; } const go = !pressed && t > 0.9 && button(m, d)[0] === 'Block'; if (go) pressed = true; m.step([{ ...idle, throttle: 1, left: b, right: b }, { ...idle, left: go, right: go }]); got.push(...m.events.splice(0)); if (got.some((e) => e.type === 'block')) break; }
  assert.ok(pressed && kinds(got).includes('leap')); assert.ok(kinds(got).includes('block'), kinds(got).join()); assert.notEqual(m.ball.holder, c); assert.equal(d.stats.blocks, 1);
});
test('there is no shooting in these games: on the ground the button never throws at the hoop', () => {
  for (const shot of DUNK.games) { const l = run(start(shot, 30, 0), (t) => t > 0.4 && t < 0.44, { secs: 1, drive: 0 }); assert.ok(!kinds(l).includes('shoot') && !kinds(l).includes('pop'), `${shot}: ${kinds(l)}`); }
});
test('the other games are as they were: no ramps, no slams', () => {
  for (const shot of ['aim', 'flip', 'pop']) { const m = new Match({ shot, size: 1, skill: 2, minutes: 1, allBots: true, seed: 6 }), k = new Set(); for (let i = 0; i < 120 * 40; i++) { m.step(idle); for (const e of m.events.splice(0)) k.add(e.type); } for (const e of ['jump', 'slam', 'lob', 'leap', 'trick']) assert.ok(!k.has(e), `${shot}: ${e}`); assert.equal(m.ramps, null); }
});
for (const shot of DUNK.games) for (const size of [1, 3]) test(`computer drivers play a whole match of ${shot}, ${size} a side`, () => {
  const m = new Match({ shot, size, skill: 1, minutes: 3, allBots: true, seed: 12 }); let n = 0, made = 0, dunks = 0; while (m.phase !== 'over' && n++ < 120 * 900) { m.step(idle); for (const e of m.events.splice(0)) if (e.type === 'basket') { made++; dunks += !!e.slam; } }
  assert.equal(m.phase, 'over'); for (const s of m.score) assert.ok(s >= 1 && s <= 70, `score ${m.score}`); assert.ok(dunks >= made * 0.5, `${dunks} slams of ${made}`); for (const c of m.cars) assert.ok(Number.isFinite(c.p.x + c.p.y + c.p.z));
});
test('Alley-Oop: jump when the button says so and the lob is yours, with the stick still pushed or let go', () => {
  for (const react of [0.03, 0.25]) for (const x of [10, 16, 26]) for (const z of [-8, 0, 3]) for (const v of [0, 12, 22]) for (const push of [0, 1]) {
    const m = new Match({ shot: 'oop', practice: true, seed: 3 }), [a, b] = m.cars, l = Math.hypot(40 - x, z), f = { x: (40 - x) / l, y: 0, z: -z / l }; b.bot = null; m.phase = 'play'; Object.assign(b.p, { x: 0, y: 0.98, z: 8 }); b.f = { x: 1, y: 0, z: 0 }; m.grab(b); let gold = 0, at = 0, made = null;
    for (let t = 0; t < 5 && !made; t += STEP) {
      if (t < 0.45) { Object.assign(a.p, { x, y: 0.98, z }); a.f = { ...f }; a.v = { x: f.x * v, y: 0, z: f.z * v }; }
      if (m.ball.oop && !at) { gold = button(m, a)[1] ? gold + STEP : 0; if (gold > react) at = t; } const up = !!at && t - at < 0.12;
      m.step([{ ...idle, throttle: at ? push : 1, left: up, right: up }, { ...idle, right: t > 0.45 && t < 0.48 }]); for (const e of m.events.splice(0)) if (e.type === 'basket') made = e;
    }
    assert.ok(at && made?.oop && made.by === a, `from ${x}, ${z} at ${v}, ${react} s, stick ${push}: ${at ? 'missed' : 'never said jump'}`);
  }
});
test('Alley-Oop online: a copy of the match knows whose lob it is', () => {
  const m = new Match({ shot: 'oop', size: 2, seed: 1 }), n = new Match({ shot: 'oop', size: 2, seed: 9 }), [a, b] = m.cars.filter((c) => c.team === 0); m.phase = 'play'; for (const c of m.cars) c.bot = null;
  Object.assign(a.p, { x: 0, y: 0.98, z: 0 }); Object.assign(b.p, { x: 20, y: 0.98, z: 5 }); m.grab(a); for (let i = 0; i < 90; i++) m.step(m.cars.map((c) => ({ ...idle, right: c === a && i > 80 && i < 84 })));
  assert.equal(m.ball.oop?.to, b); unpack(n, JSON.parse(JSON.stringify(pack(m)))); const c = n.cars[b.id];
  assert.equal(n.ball.oop.to, c); assert.equal(n.ball.oop.by.team, c.team); assert.equal(button(n, c)[0], 'Jump'); assert.deepEqual(flight(n, c), flight(m, b));
});
