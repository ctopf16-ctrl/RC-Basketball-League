// Pop Shot's Pass button, the jump on defence, and the short hops up in the air that Pop Shot and Alley-Oop share.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, STEP, HOOPS, flat } from '../js/sim.js';
import { word, button, swats } from '../js/dunk.js';
import { HOP, HOOP } from '../js/config.js';
import { ROOFTOP, pack, unpack } from '../net/state.js';

const idle = { steer: 0, throttle: 0, drift: false, left: false, right: false }, BOTH = { left: true, right: true }, LEFT = { left: true }, RIGHT = { right: true }, kinds = (l) => l.map((e) => e.type);
// at: [x, z, facing (1: +x), speed] for each car. Nobody is a computer driver. Cars 0 to size - 1 are one side
function set(shot, at, { size = 2, ball = 0 } = {}) {
  const m = new Match({ shot, size, seed: 4 }); m.phase = 'play'; m.cars.forEach((c, i) => { const [x, z, f = 1, v = 0] = at[i] || [-55, 30 - i * 9]; c.bot = null; Object.assign(c.p, { x, y: 0.98, z }); c.f = { x: f, y: 0, z: 0 }; c.v = { x: f * v, y: 0, z: 0 }; c.speed = v; });
  if (ball !== null) { Object.assign(m.ball.p, m.cars[ball].p, { y: 3.2 }); m.grab(m.cars[ball]); m.cars[ball].safe = 0; } m.events = []; return m;
}
function play(m, act, secs, each = () => false) { const got = []; for (let t = 0; t < secs; t += STEP) { m.step(m.cars.map((c) => ({ ...idle, ...act(c, t) }))); for (const e of m.events.splice(0)) got.push({ ...e, t }); if (each(t, got)) break; } return got; }
const tap = (t, at, b) => t > at && t < at + 0.05 ? b : {};

test('Pop Shot: Pass fires a quick, flat ball at the team-mate you point at, from the car or out of the air', () => {
  for (const up of [false, true]) for (const [x, z] of [[18, 0], [32, 6], [45, -10], [-25, 5]]) {
    const m = set('pop', [[-15, 0], [-15 + x, z]]), [a, b] = m.cars; let at = 0, top = 0, got = 0, from = 0;
    play(m, (c, t) => c === a ? (up && t < 0.95 ? tap(t, 0.4, BOTH) : tap(t, 1, { pass: true })) : {}, 3, (t, l) => { if (!at && l.some((e) => e.type === 'pass')) { at = t; from = m.ball.p.y; } if (at) top = Math.max(top, m.ball.p.y); if (at && m.ball.holder === b) { got = t - at; return true; } });
    assert.ok(got && got < 0.3 + Math.abs(x) / 40, `${up ? 'in the air' : 'on the car'}, ${x} away: ${got} s`); assert.ok(top < from + 1 + Math.abs(x) * 0.07, `${x} away: ${top} high from ${from}`); if (up) assert.ok(from > 5);
  }
});
test('Pop Shot: with three, it goes to whoever is nearest to straight ahead, and that is the one who lights up', () => {
  const m = set('pop', [[0, 0], [20, 12], [20, -9]], { size: 3 }), [a, b, c] = m.cars; assert.equal(m.target(a), c); a.f = { x: Math.cos(0.6), y: 0, z: Math.sin(0.6) }; assert.equal(m.target(a), b);
  const got = play(m, (q, t) => q === a ? tap(t, 0.3, { pass: true }) : {}, 0.5); assert.equal(got.find((e) => e.type === 'pass').to, b); assert.ok(!kinds(got).includes('pop'));
  const o = set('oop', [[0, 0], [20, 12], [20, -9]], { size: 3 }), l = play(o, (q, t) => q === o.cars[0] ? tap(t, 0.3, LEFT) : {}, 0.5); assert.equal(l.find((e) => e.type === 'pass').to, o.cars[2], 'Alley-Oop too');
});
test('Pop Shot: one press is one pass, held or not, the R key passes too, and alone it does nothing', () => {
  for (const b of [{ pass: true }, { roll: 0 }]) { const m = set('pop', [[-20, 0], [5, 0]]), got = play(m, (c, t) => c === m.cars[0] && t > 0.3 ? b : {}, 2); assert.equal(kinds(got).filter((k) => k === 'pass').length, 1); assert.equal(m.ball.holder, m.cars[1]); }
  const m = set('pop', [[-20, 0], [40, 30]], { size: 1 }), got = play(m, (c, t) => c === m.cars[0] ? tap(t, 0.3, { pass: true }) : {}, 1); assert.deepEqual(kinds(got), []); assert.equal(m.ball.holder, m.cars[0]); assert.equal(m.target(m.cars[0]), null);
  assert.equal(ROOFTOP.controls.open(ROOFTOP.controls.pack({ ...idle, pass: true })).pass, true); assert.equal(ROOFTOP.controls.open(ROOFTOP.controls.pack(idle)).pass, false);
});

// the other side has the ball far away, and car 2 stands at the middle
const guard = (shot, act, secs = 2, extra = {}) => { const m = set(shot, [[55, -30], [50, 30], [0, 0, 1, extra.v || 0]]), d = m.cars[2]; let top = 0; const path = [], got = play(m, (c, t) => c === d ? act(t, d) : {}, secs, (t) => { top = Math.max(top, d.p.y); path.push({ t, x: d.p.x, y: d.p.y, z: d.p.z, v: Math.hypot(d.v.x, d.v.z) }); }); return { m, d, got, top, path }; };
for (const shot of ['pop', 'oop']) test(`${shot}: on defence the button jumps higher than the rim with the stick at rest, and flips with it pushed`, () => {
  const j = guard(shot, (t) => tap(t, 0.3, BOTH)); assert.ok(j.top > HOOP.y + 1 && j.top < 18, j.top); assert.equal(kinds(j.got).filter((k) => k === 'jump').length, 1); assert.ok(Math.abs(j.d.p.x) < 1 && j.d.grounded);
  const f = guard(shot, (t) => ({ throttle: 1, ...tap(t, 0.3, BOTH) }), 0.8); assert.ok(!kinds(f.got).includes('jump') && f.top < 3 && f.d.speed > 30);
  const n = set(shot, [[0, 0], [20, 0]], { ball: null }); assert.equal((shot === 'pop' ? word : button)(n, n.cars[2])[0], 'Flip', 'a loose ball');
});
for (const shot of ['pop', 'oop']) test(`${shot}: in the air a roll is a short hop to that side, a second tap one forward or back, and the nose stays put`, () => {
  const go = (b, at = 0.55) => guard(shot, (t) => ({ ...tap(t, 0.3, BOTH), ...tap(t, at, b) }), 1.6), plain = guard(shot, (t) => tap(t, 0.3, BOTH), 1.6);
  for (const [name, b, x, z] of [['left', LEFT, 0, -1], ['right', RIGHT, 0, 1], ['again', BOTH, 1, 0], ['forward', { ...BOTH, throttle: 1 }, 1, 0], ['back', { ...BOTH, throttle: -1 }, -1, 0], ['stick left', { ...BOTH, steer: -1 }, 0, -1]]) {
    const q = go(b), on = q.d.p.x * x + q.d.p.z * z, off = Math.abs(q.d.p.x * z) + Math.abs(q.d.p.z * x); assert.ok(on > 3.5 && on < 7.5, `${name}: ${on}`); assert.ok(off < 1, `${name}: ${off} the other way`); assert.ok(Math.abs(q.top - plain.top) < 0.05, `${name}: as high as ever, ${q.top}`); assert.ok(q.d.f.x > 0.9, `${name}: still facing the same way`);
    const after = q.path.find((p) => p.t > 1.05); assert.ok(after.v < 2.5, `${name}: the hop ends by itself, ${after.v}`); assert.equal(kinds(q.got).filter((k) => k === 'jump').length, 1, 'no second jump');
  }
  const two = guard(shot, (t) => ({ ...tap(t, 0.3, BOTH), ...tap(t, 0.4, LEFT), ...tap(t, 0.9, RIGHT) }), 1.7); assert.ok(Math.abs(two.d.p.z) < 1.5 && Math.min(...two.path.map((p) => p.z)) < -4, 'left and back again');
  const many = guard(shot, (t) => ({ ...tap(t, 0.3, BOTH), ...tap(t, 0.33 + 0.06, LEFT), ...tap(t, 0.88, LEFT), ...tap(t, 1.37, LEFT) }), 1.7); assert.ok(Math.abs(many.d.p.z) < HOP.most * 7, `${many.d.p.z}`);
});
// somebody shoots from x = 34 at the hoop on the right. The defender stands `gap` in front of them, `side` off the line
function shot(gap, side, after) {
  const m = set('pop', [[34, 0], [-50, 30], [34 + gap, side, -1]]), [a, , d] = m.cars; let hit = 0; const got = play(m, (c, t) => { if (c === a) { if (t > 0.35 && t < 0.4) return BOTH; if (!hit && m.ball.pop === a && m.ball.p.y > 6) { hit = t; return BOTH; } return {}; } return c === d ? after(t, hit, m, d) : {}; }, 2.5); return { m, d, got, blocked: kinds(got).includes('block') };
}
test('Pop Shot: a jump in front of a shooter blocks the shot, standing there does not, and a hop to the side gets to one that is wide', () => {
  const jump = (t) => t > 0.5 && t < 0.55 ? BOTH : {}; assert.ok(!shot(9, 0, () => ({})).blocked); const b = shot(9, 0, jump); assert.ok(b.blocked, kinds(b.got).join()); assert.equal(b.d.stats.blocks, 1); assert.ok(!kinds(b.got).includes('basket'));
  const wide = [5.5, 6.5, 7.5]; for (const side of wide) assert.ok(!shot(9, side, jump).blocked, `${side} wide is too far`); // facing -x, so this is on its right
  const hop = (side, b) => shot(9, side, (t) => ({ ...jump(t), ...(t > 0.59 && t < 0.64 && b) })).blocked; for (const side of wide) { assert.ok(hop(side, RIGHT), `${side} wide with a hop to it`); assert.ok(!hop(side, LEFT), 'the wrong way'); }
});
test('Pop Shot: the button says Block when a jump gets to the ball', () => {
  const m = set('pop', [[34, 0], [-50, 30], [43, 0, -1]]), [a, , d] = m.cars; assert.equal(word(m, d)[0], 'Jump'); let said = 0; const got = play(m, (c, t) => { if (c === a) return { ...tap(t, 0.35, BOTH), ...tap(t, 0.46, BOTH) }; if (c === d && t > 0.4 && !said && word(m, d)[1]) { said = t; } return c === d && said && t < said + 0.05 ? BOTH : {}; }, 2); assert.ok(said && kinds(got).includes('block'), `${said} ${kinds(got).join()}`);
});
test('Pop Shot: a jump next to somebody with the ball on their car takes nothing, and a lower one can still catch a loose ball', () => {
  const m = set('pop', [[3.5, 0], [-50, 30], [0, 0]]), got = play(m, (c, t) => c === m.cars[2] ? tap(t, 0.3, BOTH) : {}, 1.6); assert.equal(m.ball.holder, m.cars[0]); assert.ok(!kinds(got).some((k) => k === 'steal' || k === 'block'), kinds(got).join());
});
test('Pop Shot: scoring is as it was: a drop through the hoop is two, and a copy of a match in mid-hop is the same', () => {
  const m = set('pop', [[HOOPS[0].x, 0]]); m.cars[0].p.y = 16; const got = play(m, () => ({}), 1.2); assert.equal(got.find((e) => e.type === 'basket')?.pts, 2);
  const a = guard('pop', (t) => ({ ...tap(t, 0.3, BOTH), ...tap(t, 0.55, LEFT) }), 0.7).m, b = new Match({ shot: 'pop', size: 2, seed: 9 }); unpack(b, JSON.parse(JSON.stringify(pack(a)))); for (let i = 0; i < 90; i++) { a.step(a.cars.map(() => idle)); b.step(b.cars.map(() => idle)); } assert.ok(flat(a.cars[2].p, b.cars[2].p) < 0.05 && Math.abs(a.cars[2].p.y - b.cars[2].p.y) < 0.05);
});
test('Pop Shot: computer drivers jump for shots now and then, good ones more often', () => {
  const n = [0, 2].map((skill) => { let jumps = 0, blocks = 0; for (let seed = 1; seed <= 30; seed++) { const m = new Match({ shot: 'pop', size: 1, skill, seed }), [a, d] = m.cars; m.phase = 'play'; Object.assign(a.p, { x: 34, y: 0.98, z: 0 }); Object.assign(d.p, { x: 43, y: 0.98, z: 0 }); a.f = { x: 1, y: 0, z: 0 }; d.f = { x: -1, y: 0, z: 0 }; a.v = { x: 0, y: 0, z: 0 }; d.v = { x: 0, y: 0, z: 0 }; Object.assign(m.ball.p, a.p, { y: 3 }); m.grab(a); a.safe = 9; m.events = []; const got = play(m, (c, t) => c === a ? (t > 0.3 && t < 0.35) || (t > 0.5 && t < 0.55) ? BOTH : {} : {}, 1.8); jumps += got.some((e) => e.type === 'jump' && e.car === d); blocks += got.some((e) => e.type === 'block'); } return [jumps, blocks]; }); assert.ok(n[1][0] > n[0][0] && n[1][0] >= 6, String(n));
});
