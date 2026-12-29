// Computer drivers. They only get the stick, the jump button and the jets, same as you.
// A few times a second a driver thinks up some ways to reach the ball (drive, jump, jets, flip), plays each one forward in its head
// with the game's own rules, the same way your dots do, and goes for the one that ends best: a basket, a save, or a ball in a good place.
// When nothing is worth it, it gets behind the ball, or covers its own ring while a team-mate goes.
import { COURT, CAR, BALL, HOOP, BOT } from './config.js';
import { Match, STEP, moveBall, send, clamp } from './sim.js';
const { abs, hypot, max, min, sign, atan2, cos, sin, sqrt, PI } = Math;

// One number for each level: Rookie, Pro, All-star. (BOT.bend in config.js, how much of the shot help they get, is used by the game itself.)
export const WIT = {
  lag: [0.7, 0.36, 0.3],      // seconds before they notice that somebody hit the ball
  look: [0.28, 0.2, 0.15],    // seconds between two thoughts
  ideas: [2, 4, 6],           // how many ways to hit it they think of each time
  ahead: [1.0, 1.35, 1.6],    // how many seconds ahead they plan a hit
  miss: [0.36, 0.25, 0.17],   // how badly they time a jump or a flip, and judge their speed
  pace: [0.62, 0.8, 0.93],    // how much of their speed they use
  flip: [0.35, 0.5, 0.7],     // how many of their ideas end in a flip
  fly: [0.2, 0.4, 0.8],       // how many of their jumps use the jets
  read: [9, 22, 30],          // how far out they judge the speed the ball leaves with. The better ones get more shot help, which puts most of it right again
  breath: [2.6, 1, 0.6],      // seconds they hang back after a hit, so you get a turn
};
const out = { x: 0, y: 0, jump: false, jets: false };
const SPAN = 200, bx = new Float64Array(SPAN + 1), by = new Float64Array(SPAN + 1), bu = new Float64Array(SPAN + 1), bv = new Float64Array(SPAN + 1); // where the ball will be, worked out afresh for every thought
const head = { ball: { p: { x: 0, y: 0 } }, emit() {} }, ghost = { p: {}, v: {}, n: {} }, inp = { x: 0, y: 0, jump: false, jets: false };

// Follow a plan. Times are match times, x counts towards the ring they shoot at.
//   a stick on the ground, b jets on the ground, r back up until then, j jump then, u where the nose points in the air, e jets until then, f flip this close to the ball, w which way
function follow(q, c, ball, t, dir, o, err = 0) {
  o.x = o.y = 0; o.jump = o.jets = false; const jump = q.j + err * 0.16;
  if (c.grounded && !(q.j && t >= jump && t < jump + 0.12)) {
    const x = t < q.r ? -sign(q.a) : q.a * (1 + err * 0.4); o.x = clamp(x, -1, 1) * dir; o.jets = q.b > 0 && t >= q.r && c.m === sign(o.x) && c.v.x * o.x > -2; return o;
  }
  if (c.grounded) { o.jump = true; o.x = q.a * dir; return o; }
  if (q.j && t < jump + 0.12 && c.held) o.jump = true;
  o.x = cos(q.u) * dir; o.y = sin(q.u); o.jets = t < q.e && cos(c.a) * o.x + sin(c.a) * o.y > 0.6;
  if (q.f && !c.used && !c.held && hypot(ball.x - c.p.x, ball.y - c.p.y) < q.f * (1 + err * 0.7)) { o.jump = true; o.jets = false; if (q.w > 9) o.x = o.y = 0; else { o.x = cos(q.w) * dir; o.y = sin(q.w); } }
  return o;
}
function copy(c) { const { p, v, n } = ghost; p.x = c.p.x; p.y = c.p.y; v.x = c.v.x; v.y = c.v.y; n.x = c.n.x; n.y = c.n.y; const { a, m, w, s, grounded, jets, used, flip, flipDir, held, over, rest, off, scrape, flat, squash } = c; return Object.assign(ghost, { a, m, w, s, grounded, jets, used, flip, flipDir, held, over, rest, off, scrape, flat, squash, stun: 0, touchT: 0 }); }

// What is a ball worth that comes down at x (towards their ring) after `t` seconds? Near their ring is good, and so is getting to it first.
function worth(m, c, x, t, mx, mv) {
  const dir = c.team ? -1 : 1; let mine = max(t, abs(x - 5 - mx - mv * 0.2) / 30 + (mx > x - 2 ? 0.35 : 0)), theirs = 9;
  for (const o of m.cars) { if (o === c) continue; const ox = (o.p.x + o.v.x * 0.2) * dir, s = o.team === c.team ? -1 : 1, e = max(t, abs(x + 5 * s - ox) / 30 + ((ox - x) * s < 2 ? 0.35 : 0)) + o.stun; if (s < 0) mine = min(mine, e); else theirs = min(theirs, e); }
  return 0.3 * x / COURT.halfL + (x < -14 ? -0.25 : x > 14 ? 0.15 : 0) + 0.35 * clamp(theirs - mine, -1, 1);
}
// Let the ball fly until it scores or lands. What does that give?
const p2 = { x: 0, y: 0 }, v2 = { x: 0, y: 0 };
function result(m, c, x, y, vx, vy, pts, mx, mv, wary, lose) {
  const dir = c.team ? -1 : 1; p2.x = x; p2.y = y; v2.x = vx; v2.y = vy; let t = 0, risk = 1;
  for (; t < 2.9; t += 1 / 60) {
    const was = p2.y, h = moveBall(p2, v2, 1 / 60);
    if (was >= HOOP.y && p2.y < HOOP.y && v2.y < 0 && abs(abs(p2.x) - HOOP.x) < HOOP.half) return p2.x * dir < 0 ? lose : pts * risk;
    if (h && h.hit === 'floor') break;
    if (wary && t < 0.7 && risk === 1) for (const o of m.cars) if (o.team !== c.team && !o.stun) { const dx = o.p.x + o.v.x * t - p2.x, dy = max(CAR.ride, o.p.y + o.v.y * t - (o.grounded ? 0 : 19 * t * t)) - p2.y; if (dx * dx + dy * dy < 14) risk = 0.45; }
  }
  return worth(m, c, p2.x * dir, t, mx, mv);
}

// Play one plan forward. Sets q.t to the moment of the hit and q.v to what it is worth.
function rehearse(m, c, q, S, ahead, late = 0) {
  const g = copy(c), dir = c.team ? -1 : 1, pull = head.ball.p, R = BALL.radius + CAR.radius, n = min(SPAN, ahead / STEP | 0, late || SPAN), mate = m.cars.find((o) => o !== c && o.team === c.team), k = c.bot, calm = clamp(1.25 - 0.4 * (m.time - (k.hit || 0)), 0.5, 1.2); q.v = -9; let safe = 0; // a hurried hit is misjudged more
  for (let i = 0; i < n - 1; i += 2) {
    pull.x = bx[i]; pull.y = by[i]; follow(q, g, pull, m.time + i * STEP, dir, inp); Match.prototype.stepCar.call(head, g, inp, 2 * STEP);
    if (mate && i % 6 === 0) { const t = i * STEP, ex = mate.p.x + mate.v.x * t - g.p.x, ey = max(CAR.ride, mate.p.y + (mate.grounded ? 0 : mate.v.y * t - 19 * t * t)) - g.p.y; if (ex * ex + ey * ey < 10) safe = -0.6; } // never through a team-mate
    const dx = bx[i + 2] - g.p.x, dy = by[i + 2] - g.p.y; if (abs(dx) > 5 || abs(dy) > 5) continue;
    const ca = cos(g.a), sa = sin(g.a), z = clamp(dx * ca + dy * sa, -CAR.half, CAR.half), ex = dx - ca * z, ey = dy - sa * z, l = hypot(ex, ey) || 1e-6; if (l >= R) continue;
    const at = { x: bx[i + 2], y: by[i + 2] }, h = send(at, { x: bu[i + 2], y: bv[i + 2] }, { x: ex / l, y: ey / l }, g.v, c.team, g.flip < CAR.flipTime + 0.08, BOT.bend[S] * (m.overtime ? 1 + m.clock / 20 : 1), g.grounded);
    if (!h) continue;
    const t = (i + 2) * STEP, pts = (at.x * dir < 0 ? 3 : 2) + (!g.grounded && g.p.y > HOOP.y - 1 ? 1 : 0); q.t = m.time + t; if (!m.practice && !m.overtime && t > m.clock) return q; // too late to count
    q.v = result(m, c, at.x, at.y, h.x + (k.rx || 0) * calm, h.y + (k.ry || 0) * calm, pts + (k.need > 0 && pts >= k.need ? 1 : 0), g.p.x * dir, g.v.x * dir, S > 0, k.need < 0 ? -4 : -2.6) - t * 0.3 + safe; return q;
  }
  return q;
}
// A fresh idea: pick a spot on the ball's way and work out roughly how to be behind and under it in time.
function idea(m, c, S, ahead) {
  const r = m.rand, dir = c.team ? -1 : 1, T = m.time, i = min(SPAN, (0.12 + r() * (ahead - 0.12)) / STEP | 0), t = i * STEP, air = !c.grounded, tilt = -0.1 + r() * 1.3, flip = r() < WIT.flip[S] && !(air && c.used), d = 3 + (flip ? r() * 1.5 : 0);
  const X = (bx[i] - c.p.x) * dir - cos(tilt) * d, Y = by[i] - sin(tilt) * d - c.p.y, vx = c.v.x * dir, q = { a: 0, b: 0, r: 0, j: 0, u: 0, e: 0, f: 0, w: 10, t: T + t, v: -9 };
  if (flip) { q.f = 4 + r() * 5; q.w = r() < 0.35 ? 10 : r() * 1.5 - 0.2; }
  if (air) { const ax = 2 * (X - vx * t) / (t * t), ay = 2 * (Y - c.v.y * t) / (t * t) + CAR.gravity; if (hypot(ax, ay) > 25 && r() < WIT.fly[S] + 0.2) { q.u = atan2(max(ay, -20), ax); q.e = T + t * (0.4 + 0.6 * r()); } else q.u = ax > 0 ? 0.3 : PI - 0.3; return q; }
  const go = X / t; q.a = clamp((X > 0 ? 1 : -1) * max(0.35, min(1, abs(go) / 30 + r() * 0.3)), -WIT.pace[S], WIT.pace[S]);
  if (X > 0 && go < 12 && r() < 0.5) q.r = T + t * r() * 0.45; // too close: back up first
  if (abs(go) > 26 && S > 0 && r() < 0.8 || r() < 0.12 * S) q.b = 1;
  if (Y < 1.6 && !flip) return q; // low enough to drive into
  const jets = r() < WIT.fly[S] && c.jets > 25 && Y > 2.5, need = jets ? (-20 + sqrt(400 + 60 * max(0, Y))) / 30 : (20 - sqrt(max(0, 400 - 76 * clamp(Y, 0, 5.2)))) / 38; // how long the climb takes
  const ta = clamp(need + r() * 0.15, 0.1, t); q.j = T + max(0.005, t - ta); if (q.r > q.j) q.r = 0;
  const vj = clamp(X / t, -35, 35), ax = 2 * (X - vx * (t - ta) - vj * ta) / (t * t); q.u = jets ? atan2(55, ax * 1.5 + (r() - 0.4) * 40) : (go > vx ? 0.3 : PI - 0.3); if (jets) q.e = T + t - ta * r() * 0.6; return q;
}
// The plan in hand, nudged a little.
function nudge(m, c, q) {
  const r = m.rand, n = () => r() + r() - 1, o = { ...q }; o.a = clamp(o.a + n() * 0.25, -1, 1); if (o.j > m.time) o.j = max(m.time + 0.005, o.j + n() * 0.12); if (o.r > m.time) o.r += n() * 0.12;
  o.u += n() * 0.5; if (o.e) o.e += n() * 0.15; if (o.f) o.f = clamp(o.f + n() * 1.5, 3.4, 10); if (o.w < 9) o.w += n() * 0.6; return o;
}

// No need to play an idea on for long after the moment it was meant to hit.
const consider = (m, c, q, S, ahead) => rehearse(m, c, q, S, ahead, (q.t - m.time + 0.25) / STEP | 0);

function look(m, c, k, S) {
  const b = m.ball, dir = c.team ? -1 : 1, T = m.time, p = { x: b.p.x, y: b.p.y }, v = { x: b.v.x, y: b.v.y }; let falls = 0, ahead = WIT.ahead[S];
  const mark = (i) => { bx[i] = p.x; by[i] = p.y; bu[i] = v.x; bv[i] = v.y; }; mark(0);
  for (let i = 1; i <= SPAN; i++) { const y = p.y; moveBall(p, v, STEP); mark(i); if (!falls && y >= HOOP.y && p.y < HOOP.y && v.y < 0 && abs(abs(p.x) - HOOP.x) < HOOP.half) falls = sign(p.x) * dir * i * STEP; }
  k.fall = falls; // seconds until it drops in: more than nothing in their ring, less than nothing in ours
  k.first = lead(m, c) ? 1 : 0; if (falls > 0) { k.plan = null; return; } // it is going in: leave it alone
  if (falls < 0) ahead = min(ahead, max(0.2, -falls)); // a save has to come before that
  const mx = c.p.x * dir, still = falls ? -2.6 : worth(m, c, bx[SPAN] * dir, 0.8, mx, c.v.x * dir);
  // the last seconds: how many points are we short? Less than nothing: a small lead to look after
  const gap = m.score[1 - c.team] - m.score[c.team]; k.need = m.practice || m.overtime || m.clock > 15 ? 0 : gap > 0 ? gap : gap > -4 && gap < 0 ? -1 : 0;
  let best = k.plan && k.plan.t > T - 0.02 ? consider(m, c, { ...k.plan }, S, ahead) : null; if (best && best.v < -5) best = null; if (best) best.v += 0.12; // stick with it unless something is clearly better
  const n = WIT.ideas[S]; for (let i = 0; i < n; i++) {
    const q = consider(m, c, best && i % 2 ? nudge(m, c, best) : idea(m, c, S, ahead), S, ahead); if (q.v > (best ? best.v : -5)) best = q;
  }
  if (best && !k.first && !(best.v > 1 && !busy(m, c, best.t)) && !falls) best = null; // a team-mate has it
  if (best && T < (k.free || 0) && !falls && best.v < 1) best = null;
  if (best && best.v < still + 0.05 - max(0, T - (k.hit || 0) - 1.2) * 0.3) best = null;
  if (best && !k.plan) k.err = (m.rand() + m.rand() + m.rand() - 1.5) * 1.6 * WIT.miss[S];
  k.plan = best;
}
// Who goes for the ball? Whoever can get behind it first, and after a hit it is the other one's turn. A person who is on it goes before a computer driver, one who sits still or drives off doesn't.
const reach = (m, o) => { const dir = o.team ? -1 : 1, b = m.ball, g = (b.p.x + b.v.x * 0.35 - o.p.x) * dir; return abs(g - 4) / 30 + (g < 1 ? 0.5 : 0) + o.stun + o.slot * 0.03 + ((o.bot?.free || 0) > m.time ? 0.5 : 0) - (o.human ? (abs(g) < 12 || o.v.x * dir * g > 40 ? 0.25 : -1) : o.bot?.first ? 0.2 : 0); };
const lead = (m, c) => { const e = reach(m, c); for (const o of m.cars) if (o !== c && o.team === c.team && reach(m, o) < e) return false; return true; };
const busy = (m, c, t) => m.cars.some((o) => o !== c && o.team === c.team && (o.bot?.plan ? o.bot.plan.t < t + 0.25 : hypot(o.p.x - m.ball.p.x, o.p.y - m.ball.p.y) < 11));

// Everybody misjudges a ball a little, and differently after every hit.
function guess(m, k, S) { const n = () => (m.rand() + m.rand() - 1) * 1.7 * WIT.read[S]; k.hit = m.time; k.rx = n(); k.ry = n(); }

export function think(m, c, dt) {
  Object.assign(out, { x: 0, y: 0, jump: false, jets: false });
  const k = c.bot, b = m.ball, S = m.skill, dir = c.team ? -1 : 1, T = m.time;
  if (m.phase !== 'play') { k.plan = null; k.see = k.hit = 0; return out; }
  if (!k.hit) guess(m, k, S);
  if (c.stun > 0) { k.plan = null; return out; }
  for (const o of m.cars) if (o.touchT > 0.1 && !(k.see > T)) { k.see = T + WIT.lag[S] * (0.8 + 0.4 * m.rand()) * (o === c ? 0.6 : 1); guess(m, k, S); if (o === c) { k.free = T + WIT.breath[S]; k.plan = null; } }
  if (T >= (k.next || 0) && !(k.see > T)) { k.next = T + WIT.look[S]; look(m, c, k, S); }
  const q = k.plan; if (q && T > q.t + 0.15) k.plan = null;
  if (k.plan) return follow(k.plan, c, b.p, T, dir, out, k.err || 0);
  return wait(m, c, k, S, dir, dt);
}
// Nothing to hit: get into a good place.
function wait(m, c, k, S, dir, dt) {
  const b = m.ball, T = m.time, mx = c.p.x * dir, vx = c.v.x * dir; k.tap = max(0, (k.tap || 0) - dt);
  let q = null; for (const o of m.path) if (o.y < 5) { q = o; break; } const low = (q ? q.x : b.p.x) * dir; let x = low - 9; // a run-up behind the place where it comes down
  if (k.first === 0) x = low < -8 ? max(-34, low - 14) : ((low + b.p.x * dir) / 2 - 34) * 0.55; // covering: between the ball and our ring
  else if (T < (k.free || 0)) x = low - 15;
  if (k.fall < 0) x = -30; // it is dropping into our ring: get under it
  // never quite still: rolling to and fro, ready to go
  x = clamp(x + 2.5 * sin(T * 1.8 + c.id), -36, 30); const d = x - mx;
  if (!c.grounded) { out.x = (abs(d) > 2 ? sign(d) : 1) * dir; if (k.tap > 0) out.jump = true; return out; }
  if (k.tap > 0) { out.jump = true; return out; }
  out.x = abs(d) < 1.5 && abs(vx) < 6 ? 0 : clamp((d - vx * 0.22) / 5, -1, 1) * WIT.pace[S] * dir;
  if (d < -20 && c.jets > 40 && S > 0 && c.m === -dir) out.jets = true; // caught upfield: race back
  // the ball, or a rival, sits in the way: hop over
  k.shove = abs(c.v.x) < 3 && abs(d) > 3 && m.cars.some((o) => o !== c && abs(o.p.x - c.p.x) < 6.5 && abs(o.p.y - c.p.y) < 3) ? (k.shove || 0) + dt : 0;
  if (k.shove > 0.5) { k.shove = 0; k.tap = 0.1; out.jump = true; }
  return out;
}
