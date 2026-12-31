// What every computer driver on the rooftop knows, whichever game it is: driving, reading the play, going for the ball, defending, getting open.
// What to do with the ball is in brain-*.js, one file for each way to play. They use the same controls a player has.
//
// Everything a driver remembers is in c.bot, as plain values: online, other people's browsers carry on from a copy of it. Chance comes from m.rand().
// All three levels make the same kind of decisions. A better driver sees things sooner, looks further ahead, uses more of the car and is more exact.
import { COURT, CAR, FLIP } from './config.js';
import { HOOPS, flat, clamp, steerToward, high } from './sim.js';
import { guards } from './dunk.js';
import { within, wallAt } from '../courts/roof.js';
export { HOOPS, flat, clamp, steerToward, high }; // high: how far above the floor, also on a hill

//                         rookie pro  all-star
export const PUSH  = [0.83, 0.93, 1];       // how much of the throttle they use
export const REACT = [0.5, 0.3, 0.16];      // seconds from seeing a chance (or trouble) to doing something about it
export const NERVE = [2.7, 2, 1.5];         // seconds within reach of the ball before they flip for it. Less, and the game is nothing but steals
const COOL  = [3, 1.5, 0.75];               // seconds between two flips for speed
const TURN  = [0.15, 0.6, 1];               // how often they think of the half flip that turns the car round at once
export const AHEAD = [0.55, 0.8, 1];               // how much of the play they see coming: 0 goes to where things are, 1 to where they will be
export const CARE  = [0.45, 0.8, 1];               // how much room they keep from somebody who could take the ball
const { abs, hypot, max, min, sin, cos, atan2, sign, PI } = Math;
const wrap = (a) => atan2(sin(a), cos(a));

export const out = {};
export const reset = () => Object.assign(out, { steer: 0, throttle: 0, drift: false, action: false, left: false, right: false, pass: false, fake: false, side: 0, direct: true });

// Is it time to think again? Each kind of thought has its own clock in the driver's memory. It runs out between two steps of the game, so online both sides think on the same one
export function due(k, name, dt, every) { k[name] = (k[name] || 0) - dt; if (k[name] > 0) return false; k[name] = (Math.floor(every / dt) + 0.5) * dt; return true; }
// What this driver is busy with. A new job starts with a clear head. True the first time
export function job(k, name) { if (k.mode === name) return false; Object.assign(k, { mode: name, gx: undefined, lk: 0, rank: undefined, near: name === 'def' ? min(k.near || 0, 0) : 0, wt: 0, wa: 0, tight: 0 }); return true; }
export const foes = (m, c) => m.cars.filter((o) => o.team !== c.team), mates = (m, c) => m.cars.filter((o) => o !== c && o.team === c.team);
export const nearest = (list, p) => { let best = null, d = 999; for (const o of list) { const q = flat(o.p, p); if (q < d) { d = q; best = o; } } return [best, d]; };

// ── finding your way on any court ──
// No two courts are alike: the hoops can hang anywhere, and there are pillars and hills. So nothing here counts in x and z of the home court.
// Seen from a hoop: `out` from it into the court, and `side` ways
export const from = (h, out, side = 0) => { const s = h.nx < 0 ? -1 : 1; return { x: h.x + h.nx * out - h.nz * s * side, z: h.z + h.nz * out + h.nx * s * side }; };
export const front = (h, p) => (p.x - h.wx) * h.nx + (p.z - h.wz) * h.nz, wing = (h, p) => ((p.z - h.z) * h.nx - (p.x - h.x) * h.nz) * (h.nx < 0 ? -1 : 1); // the other way round: how far in front of its wall is p, and how far to the side
// Seen from the middle: u along the line from hoop to hoop, from -1 at the second team's target to 1 at the first's, and w across it
export const at = (u, w) => { const [h] = HOOPS, l = hypot(h.x, h.z); return { x: h.x * u - h.z / l * w, z: h.z * u + h.x / l * w }; };
export const seen = (p) => { const [h] = HOOPS, l = hypot(h.x, h.z); return { u: (p.x * h.x + p.z * h.z) / (l * l), w: (p.z * h.x - p.x * h.z) / l }; };
// The nearest spot a car can stand on: `gap` from the walls, and not inside a pillar
export function inside(x, z, gap = 5) {
  for (const q of COURT.round) { const dx = x - q.x, dz = z - q.z, l = hypot(dx, dz) || 1, R = q.r + 3; if (l < R) { x = q.x + dx / l * R; z = q.z + dz / l * R; } } return within(COURT, x, z, gap);
}
// Something round in the way, a pillar or a bulge in the wall: aim for the side of it that is less of a detour
export function past(p, x, z) {
  const dx = x - p.x, dz = z - p.z, l = hypot(dx, dz) || 1; let first = l, to = null;
  for (const q of COURT.round) { const a = q.x - p.x, b = q.z - p.z, u = (a * dx + b * dz) / l, w = (b * dx - a * dz) / l, R = q.r + 4; if (u < 0 || u > first || abs(w) >= R || hypot(q.x - x, q.z - z) < R) continue; first = u; const s = w > 0 ? -1 : 1; to = { x: q.x - dz / l * s * R, z: q.z + dx / l * s * R }; }
  return to || { x, z };
}

// ── driving ──
export const canFlip = (c) => !c.was && c.stun <= 0 && c.flip.t > FLIP.time + FLIP.rest;
export function flip(m, c, side = 0) { if (!canFlip(c)) return false; if (side) out.side = side; else out.action = true; // side: a roll, with the tyre on that side 
  c.bot.cool = COOL[m.skill] * (0.8 + m.rand() * 0.4); return true; }
// Go to a spot. stop: ease off this close to it. dash: flips for speed are fine (never with the ball). late: seconds until it matters, so there is no need to rush
export function drive(m, c, x, z, { stop = 0, dash = false, late = 0 } = {}) {
  const k = c.bot, S = m.skill, goal = inside(x, z, 3), to = COURT.round.length ? past(c.p, goal.x, goal.z) : goal, dx = to.x - c.p.x, dz = to.z - c.p.z, D = hypot(dx, dz), a = steerToward(c, dx, dz), A = abs(a);
  out.steer = clamp(a * 2.4, -1, 1); let t = PUSH[S];
  if (dash && !guards(m, c) && c.grounded && high(c.p) < 3 && canFlip(c) && !(late > 0.6)) {
    // it is behind us: flip while pulling back, and the car lands facing the other way at full speed
    if (A > 2.25 && D > 9 && !(k.no > m.time)) { if (m.rand() < TURN[S]) { flip(m, c); out.throttle = -1; out.steer = 0; return D; } k.no = m.time + 1.5; }
    if (A < 0.3 && !(k.cool > 0) && D > (stop ? 32 : 19) && !(late > 0.25)) flip(m, c); // a clear run, and room to slow down again
  }
  if (A > 1.3) t *= D < 9 ? 0.15 : 0.5; // too tight to make at speed
  if (D < stop) t = c.speed > 6 ? -0.4 : 0; else if (stop && D < stop + 6) t *= 0.55; else if (late > 0.5) t *= 0.6;
  out.throttle = t; out.drift = A > 1.5 && c.speed > 13; return D;
}
// Seconds until this car could be there, more or less. near: this close counts
export function eta(c, x, z, near = 0) {
  const dx = x - c.p.x, dz = z - c.p.z, D = hypot(dx, dz), a = abs(steerToward(c, dx, dz)); if (D <= near) return 0;
  return min(a / 3, 0.75) * (D < 8 ? 1 : 0.8) + max(0, CAR.maxSpeed - c.speed * cos(a)) / CAR.accel * 0.4 + (D - near) / 39 + c.stun;
}

// ── a flip as a weapon ──
// If this car flipped at that one now, would it touch? The seconds until it does, or -1. off: how close is close enough. side: with a roll to that side, which carries it round
export function strike(c, o, off = FLIP.steal - 0.6, dy = 4, side = 0) {
  if (abs(o.p.y - c.p.y) > dy) return -1; const go = max(c.speed, min(FLIP.top, max(FLIP.min, c.speed + FLIP.kick)));
  let x = c.p.x, z = c.p.z, a = atan2(c.f.z, c.f.x);
  for (let t = 0.06; t <= FLIP.time; t += 0.06) {
    const X = o.p.x + o.v.x * t, Z = o.p.z + o.v.z * t; a += clamp(wrap(atan2(Z - z, X - x) - a), -0.12, 0.12) + (t < 0.2 ? side * FLIP.turn * 0.3 : 0); x += cos(a) * go * 0.06; z += sin(a) * go * 0.06;
    const ex = X - x, ez = Z - z, d = hypot(ex, ez); if (d < off && ex * cos(a) + ez * sin(a) > -0.1 * d) return t;
  }
  return -1;
}
// The way to go for the ball now: { t, side }. On defence in Alley-Oop the middle button jumps, so there it takes a roll, the one that gets there first
export function lunge(m, c, o, off, dy) {
  if (m.shot !== 'oop') return { t: strike(c, o, off, dy), side: 0 };
  const l = strike(c, o, off, dy, -1), r = strike(c, o, off, dy, 1); return l >= 0 && (r < 0 || l < r) ? { t: l, side: -1 } : { t: r, side: 1 };
}
// The same the other way round: how soon could somebody take the ball off this car? 9: nobody near
export function danger(m, c) {
  let soon = 9; for (const o of foes(m, c)) { if (o.stun > 0.2) continue; const { t } = lunge(m, o, c, FLIP.steal); if (t >= 0) soon = min(soon, t + max(0, FLIP.time + FLIP.rest - o.flip.t)); else soon = min(soon, 0.5 + max(0, eta(o, c.p.x, c.p.z, 14))); }
  return max(soon, c.safe);
}
export function open(m, o) { return nearest(m.cars.filter((e) => e.team !== o.team && e.stun <= 0.2), o.p)[1]; } // how far away the nearest rival is

// ── with the ball: a way past them ──
// Tries a fan of directions and takes the one that gets there without passing somebody who can reach us. Returns how tight it is: 0 is a clear road
export function weave(m, c, x, z, dt) {
  const k = c.bot, S = m.skill, w = {};
  if (due(k, 'wt', dt, [0.28, 0.16, 0.1][S])) {
    const base = atan2(z - c.p.z, x - c.p.x), D = hypot(x - c.p.x, z - c.p.z), a0 = atan2(c.f.z, c.f.x), sp = max(c.speed, 22); let best = 1e9;
    for (let i = 0; i < 11; i++) {
      const b = (i % 2 ? 1 : -1) * ((i + 1) >> 1) * 0.3; let cost = b * b * min(1.4, D / 22) + abs(wrap(base + b - a0)) * 0.12, tight = 0, a = a0, X = c.p.x, Z = c.p.z;
      for (let t = 0.12; t < 0.9; t += 0.12) {
        a += clamp(wrap(base + b - a), -0.33, 0.33); X += cos(a) * sp * 0.12; Z += sin(a) * sp * 0.12; if (wallAt(COURT, X, Z, w).w < 6 || COURT.round.some((q) => hypot(X - q.x, Z - q.z) < q.r + 3)) cost += 0.25;
        for (const o of m.cars) if (o.team !== c.team && o.stun < t) { const lead = min(t, 0.5) * AHEAD[S], ox = X - o.p.x - o.v.x * lead, oz = Z - o.p.z - o.v.z * lead, gap = hypot(ox, oz) - 6 - max(0, t - 0.25) * 9; if (gap < 5) tight = max(tight, (5 - gap) * (1.15 - t * 0.5)); }
      }
      cost += tight * tight * 0.035 * CARE[S]; if (cost < best) { best = cost; k.wa = b; k.tight = tight; }
    }
  }
  const b = atan2(z - c.p.z, x - c.p.x) + (k.wa || 0); drive(m, c, c.p.x + cos(b) * 24, c.p.z + sin(b) * 24); return k.tight || 0;
}

// ── passing ──
// Where a pass to this team-mate would come down (the same sum as in sim.js), and whether they get there before anybody else: { x, z, t, ok, room }
export function lands(m, c, o) {
  const b = m.ball, t = m.passTime(o), to = inside(o.p.x + o.v.x * t, o.p.z + o.v.z * t), rival = min(9, ...foes(m, c).map((e) => m.shot === 'oop' ? lane(e, b.p, to, t) : eta(e, to.x, to.z, 5)));
  return { ...to, t, room: rival - t, ok: t < 1.7 && rival > t + 0.1 && eta(o, to.x, to.z, 4) < t - 0.05 && hypot(o.v.x, o.v.z) < 38 && high(o.p) < 3 && o.stun <= 0 };
}

// A flat pass can be cut off anywhere along the way: seconds until this rival is there, as if it was all about the far end
const lane = (e, a, z, t) => min(...[0.4, 0.6, 0.8, 1].map((u) => eta(e, a.x + (z.x - a.x) * u, a.z + (z.z - a.z) * u, 5) + t * (1 - u)));

// ── without the ball ──
// Where and when could this car meet a loose ball? { x, z, t: when the ball is there, e: when the car is }
export function meet(m, o) {
  let last = m.path[m.path.length - 1]; for (const q of m.path) if (high(q) < 4.4) { const e = eta(o, q.x, q.z, 4); if (e < q.t) return { x: q.x, z: q.z, t: q.t, e: q.t + e * 0.15 }; } // two of them in time: the closer one is a little sooner
  last ??= { x: m.ball.p.x, z: m.ball.p.z, t: 0 }; return { x: last.x, z: last.z, t: last.t, e: last.t * 0.5 + max(last.t, eta(o, last.x, last.z, 4)) };
}
// A person on our side goes first, but only if they are really going: sitting still or driving off, they don't get a ball kept free for them. Seconds to add to their time
export function person(o, p, good = 0.25) { if (o.bot) return 0; const x = p.x - o.p.x, z = p.z - o.p.z, D = hypot(x, z) || 1; return D < 7 || (o.v.x * x + o.v.z * z) / D > 6 ? -good : 1.5; }
// Loose ball: whoever gets there first goes. The others cover, and somebody always stays between the ball and our hoop
export function loose(m, c, dt) {
  const k = c.bot, S = m.skill, own = HOOPS[1 - c.team], b = m.ball;
  if (!m.path.length) { k.lk = 0; out.throttle = PUSH[S]; return; } // it has only just left somebody: nobody can tell yet where it is going
  if (due(k, 'lk', dt, 0.1) || k.gx === undefined) {
    const q = meet(m, c); let rank = 0; for (const o of mates(m, c)) { const w = meet(m, o), e = w.e + person(o, w); if (e < q.e - 0.02 || (abs(e - q.e) <= 0.02 && o.id < c.id)) rank++; }
    const rival = min(9, ...foes(m, c).map((o) => meet(m, o).e)); Object.assign(k, { gx: q.x, gz: q.z, gt: q.t, ge: q.e, rank, beat: rival < q.e - 0.45 });
  }
  if (k.rank === 0) {
    const see = (1 - AHEAD[S]) * 0.6, x = k.gx + (b.p.x - k.gx) * see, z = k.gz + (b.p.z - k.gz) * see, D = flat(c.p, { x, z }), over = high(b.p) > 4 && flat(c.p, b.p) < 16; // flipping under a high ball knocks it away
    if (k.beat && S && m.size === 1) { drive(m, c, k.gx * 0.75 + own.x * 0.25, k.gz * 0.75 + own.z * 0.25, { dash: !over }); return; } // they get it first: be in the way instead of behind
    drive(m, c, x, z, { dash: !over, late: k.gt - eta(c, k.gx, k.gz, 3) });
    if (c.speed > D / max(0.12, k.gt) + 6) out.throttle = c.speed > 8 ? -0.8 : 0; return; // too early is as bad as too late: be there when it comes down
  }
  const deep = k.rank === m.size - 1 || k.beat; // the last one stays home, one in between waits for the ball to come out
  if (deep) { drive(m, c, own.x * 0.5 + k.gx * 0.4, own.z * 0.5 + k.gz * 0.5, { stop: 3, dash: true }); return; }
  const b0 = seen({ x: k.gx, z: k.gz }), q = at(b0.u * 0.55 + (c.team ? -0.25 : 0.25), b0.w > 0 ? -14 : 14); drive(m, c, q.x, q.z, { stop: 3, dash: true });
}
// They have it. One presses, the others pick up whoever is free and stay on the hoop side.
// want: how close to the hoop the other side likes to get. nerve: more than 1 and they wait longer before they go for the ball, in games where losing it hurts more
export function defend(m, c, h, dt, { want = 20, nerve = 1 } = {}) {
  const k = c.bot, S = m.skill, own = HOOPS[1 - c.team];
  if (due(k, 'lk', dt, 0.1) || k.gx === undefined) {
    const meets = (o) => cutoff(m, o, h, want), q = meets(c); let rank = 0; for (const o of mates(m, c)) { const e = meets(o).t + person(o, h.p, 0.2); if (e < q.t - 0.02 || (abs(e - q.t) <= 0.02 && o.id < c.id)) rank++; }
    if (rank !== k.rank && m.time - (k.rt || 0) < 0.6) rank = k.rank; else if (rank !== k.rank) k.rt = m.time; // no swapping back and forth
    Object.assign(k, { gx: q.x, gz: q.z, gt: q.t, rank });
  }
  if (!k.rank) {
    const D = flat(c.p, h.p), home = flat(c.p, own) < flat(h.p, own) + 2, near = D < 20 && home, lead = clamp(D / 45, 0, 0.45) * AHEAD[S];
    // goal side and close: right at them. Otherwise to the spot where our ways cross
    if (near || D < 9) drive(m, c, h.p.x + h.v.x * lead + (own.x - h.p.x) * 0.06, h.p.z + h.v.z * lead + (own.z - h.p.z) * 0.06, { dash: false }); else drive(m, c, h.p.x + (k.gx - h.p.x) * (0.4 + 0.6 * AHEAD[S]), h.p.z + (k.gz - h.p.z) * (0.4 + 0.6 * AHEAD[S]), { dash: D > 30 }); // a flip for speed from closer than that would be a steal without waiting for the moment
    steal(m, c, h, dt, nerve * (0.85 + m.size * 0.15)); return;
  }
  const [man] = nearest(foes(m, c).filter((o) => o !== h), { x: own.x + (c.p.x - own.x) * 0.5, z: c.p.z }), f = 0.26 + k.rank * 0.08;
  if (man && k.rank === 1 && m.size > 2 && flat(man.p, own) < 60) drive(m, c, man.p.x + (own.x - man.p.x) * 0.3 + (h.p.x - man.p.x) * 0.12, man.p.z + (own.z - man.p.z) * 0.3 + (h.p.z - man.p.z) * 0.12, { stop: 3, dash: true });
  else drive(m, c, own.x + (h.p.x - own.x) * f, own.z + (h.p.z - own.z) * f, { stop: 3, dash: true });
  if (flat(c.p, h.p) < 14) steal(m, c, h, dt, nerve * 1.8);
}
// Where to head somebody off: the first place on their way to our hoop that this car reaches no later than they do
export function cutoff(m, c, h, want) {
  const own = HOOPS[1 - c.team], D = flat(h.p, own), sp = max(18, hypot(h.v.x, h.v.z)); let x = h.p.x, z = h.p.z, vx = h.v.x, vz = h.v.z, t = 0;
  for (; t < 2.6; t += 0.2) {
    if (eta(c, x, z, 5) <= t) break; const d = hypot(own.x - x, own.z - z) || 1; if (d < want) break;
    vx += ((own.x - x) / d * sp - vx) * 0.3; vz += ((own.z - z) / d * sp - vz) * 0.3; x += vx * 0.2; z += vz * 0.2;
  }
  return { x, z, t: t + max(0, eta(c, x, z, 5) - t) * 1.5 + eta(c, h.p.x, h.p.z) * 0.15 + (D < flat(c.p, own) ? 0.3 : 0) };
}
// Flip for the ball when it would get there, not before they can be robbed. They wait for their moment: it takes a while in reach to go for it, and longer after a miss
export function steal(m, c, h, dt, nerve = 1) {
  const k = c.bot, S = m.skill, { t, side } = c.grounded ? lunge(m, c, h, FLIP.steal - [0.4, 0.7, 0.9][S]) : { t: -1, side: 0 }, on = t >= 0 && h.safe < t - 0.03, close = on || (side && c.grounded && flat(c.p, h.p) < 16 && h.safe < 0.2); // a roll reaches less far, so there it is the time spent close by that counts
  if (close) k.near = (k.near || 0) + dt; else if (flat(c.p, h.p) > 16) k.near = max(min(k.near || 0, 0), (k.near || 0) - dt * 0.5);
  if (on && k.near > NERVE[S] * nerve * (0.7 + (k.seed || 0.5) * 0.6) && canFlip(c)) { k.near = -NERVE[S]; flip(m, c, side); return true; } return false;
}
// Our ball, and somebody else has it: find room where a pass or a rebound can reach us, out of the way of whoever has it
export function support(m, c, h, dt, { near = 17, far = 32 } = {}) {
  const k = c.bot, S = m.skill, goal = HOOPS[c.team], side = c.slot % 2 ? 1 : -1;
  if (due(k, 'lk', dt, 0.45) || k.gx === undefined) {
    let best = -1e9; const last = { x: k.gx ?? c.p.x, z: k.gz ?? c.p.z };
    for (let i = 0; i < 8; i++) { // a fan of spots in front of the hoop
      const a = (i % 4 - 1.5) * 0.62, r = i < 4 ? near : far, spot = from(goal, cos(a) * r, sin(a) * r), p = inside(spot.x, spot.z, 6), L = flat(h.p, goal) || 1, u = clamp(((p.x - h.p.x) * (goal.x - h.p.x) + (p.z - h.p.z) * (goal.z - h.p.z)) / (L * L), 0, 1);
      const lane = hypot(p.x - h.p.x - (goal.x - h.p.x) * u, p.z - h.p.z - (goal.z - h.p.z) * u), crowd = min(20, ...mates(m, c).map((o) => o === h ? 20 : flat(o.p, p) + (o.id < c.id ? 0 : 6))), free = min(18, ...foes(m, c).map((o) => flat(o.p, p)));
      const score = free * AHEAD[S] + min(12, lane) * (h.bot ? 0.8 : 1.6) + min(14, crowd) - flat(p, last) * 0.2 + (sign(wing(goal, p)) === side ? 2 : 0); if (score > best) { best = score; k.gx = p.x; k.gz = p.z; }
    }
  }
  drive(m, c, k.gx, k.gz, { stop: 2.5, dash: flat(c.p, goal) > 34 });
}
// Everything except having the ball
export function team(m, c, dt, o = {}) {
  const h = m.owner, k = c.bot; if (!h) { job(k, 'loose'); loose(m, c, dt); } else if (h.team === c.team) { job(k, 'free'); support(m, c, h, dt, o); } else { job(k, 'def'); defend(m, c, h, dt, o); }
}
// After a basket: everybody heads for their own end, until they line up
export function settle(m, c) {
  const up = c.team === m.conceded ? 0.75 : 0.3 + c.slot * 0.2, q = at(c.team ? up : -up, c.slot ? (c.slot % 2 ? 12 : -12) : 0); drive(m, c, q.x, q.z, { stop: 4, dash: true });
}
