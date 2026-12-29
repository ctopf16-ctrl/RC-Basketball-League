// What every computer driver in Twin Stick knows, in both games: driving, reading the play, going for the ball, dodging, defending, getting open.
// What to do with the ball is in brain-quick.js and brain-sling.js. They use the same moves a player has.
//
// Everything a driver remembers is in c.bot, as plain values: online, other people's browsers carry on from a copy of it. Chance comes from m.rand().
// All three levels make the same kind of decisions. A better driver sees things sooner, looks further ahead, uses more of the car and is more exact.
import { COURT, HOOP, CAR, FLIP, TWIN } from './config.js';
import { HOOPS, flat, clamp, steerToward, high } from './sim.js';
import { within, outside } from '../../courts/roof.js';
export { HOOPS, flat, clamp, steerToward, high };

//                         rookie pro  all-star
export const PUSH  = [0.83, 0.93, 1];       // how much of the throttle they use
export const REACT = [0.5, 0.3, 0.16];      // seconds from seeing a chance (or trouble) to doing something about it
export const NERVE = [2.7, 2, 1.5];         // seconds within reach of the ball before they flip for it. Less, and the game is nothing but steals
const BLOCK = [1, 3.5, 8];                  // how quickly they go up for a shot right in front of them (tries a second)
const COOL  = [3, 1.5, 0.75];               // seconds between two flips for speed
const TURN  = [0.15, 0.6, 1];               // how often they think of the half flip that turns the car round at once
export const AHEAD = [0.55, 0.8, 1];               // how much of the play they see coming: 0 goes to where things are, 1 to where they will be
export const CARE  = [0.45, 0.8, 1];               // how much room they keep from somebody who could take the ball
const { abs, hypot, max, min, sin, cos, atan2, sign, floor, PI } = Math;
const wrap = (a) => atan2(sin(a), cos(a));

export const out = {};
export const reset = () => Object.assign(out, { steer: 0, throttle: 0, drift: false, action: false, left: false, right: false, pass: false, fake: false, twin: undefined, direct: true });

// Is it time to think again? Each kind of thought has its own clock in the driver's memory.
// It runs out half-way between two steps, so two copies of a match online always agree on when
export function due(k, name, dt, every) { k[name] = (k[name] || 0) - dt; if (k[name] > 0) return false; k[name] = (floor(every / dt) + 0.5) * dt; return true; }
// What this driver is busy with. A new job starts with a clear head. True the first time
export function job(k, name) { if (k.mode === name) return false; Object.assign(k, { mode: name, gx: undefined, lk: 0, rank: undefined, near: name === 'def' ? min(k.near || 0, 0) : 0, wt: 0, wa: 0, tight: 0 }); return true; }
export const foes = (m, c) => m.cars.filter((o) => o.team !== c.team), mates = (m, c) => m.cars.filter((o) => o !== c && o.team === c.team);
export const nearest = (list, p) => { let best = null, d = 999; for (const o of list) { const q = flat(o.p, p); if (q < d) { d = q; best = o; } } return [best, d]; };
export const inside = (x, z, gap = 5) => within(COURT, x, z, gap);

// ── the court ──
// The hoops hang somewhere else on every court, so spots are counted from a hoop: `out` from the wall it hangs on, and `side` ways. `front` and `wing` are the same the other way round
export const from = (h, out, side = 0) => { const s = h.nx < 0 ? -1 : 1; return { x: h.x + h.nx * out - h.nz * s * side, z: h.z + h.nz * out + h.nx * s * side }; };
export const front = (h, p) => (p.x - h.wx) * h.nx + (p.z - h.wz) * h.nz, wing = (h, p) => ((p.z - h.z) * h.nx - (p.x - h.x) * h.nz) * (h.nx < 0 ? -1 : 1);
// Something round in the way, a pillar or a bulge in the wall: aim for the side of it that is less of a detour
function past(p, x, z) {
  const dx = x - p.x, dz = z - p.z, l = hypot(dx, dz) || 1; let first = l, to = null;
  for (const q of COURT.round) { const a = q.x - p.x, b = q.z - p.z, u = (a * dx + b * dz) / l, w = (b * dx - a * dz) / l, R = q.r + 4.5; if (u < 0 || u > first || abs(w) >= R || hypot(q.x - x, q.z - z) < R) continue; first = u; const s = w > 0 ? -1 : 1; to = { x: q.x - dz / l * s * R, z: q.z + dx / l * s * R }; }
  return to || { x, z };
}
export const blocked = (p, h, gap = 2.2) => COURT.round.some((q) => { const dx = h.x - p.x, dz = h.z - p.z, l = hypot(dx, dz) || 1, a = q.x - p.x, b = q.z - p.z, u = (a * dx + b * dz) / l; return u > 0 && u < l && abs(b * dx - a * dz) / l < q.r + gap; }); // a pillar between here and the hoop stops the ball
const solid = (x, z, gap) => outside(COURT, x, z, gap) || COURT.round.some((q) => hypot(x - q.x, z - q.z) < q.r + gap - 2);

// ── driving ──
export const canFlip = (c) => !c.was && c.stun <= 0 && c.flip.t > FLIP.time + FLIP.rest;
export function flip(m, c) { if (!canFlip(c)) return false; out.action = true; out.throttle = 1; /* pulling back would turn the car round */ c.bot.cool = COOL[m.skill] * (0.8 + m.rand() * 0.4); return true; }
// Go to a spot. stop: ease off this close to it. dash: flips for speed are fine (never with the ball). late: seconds until it matters, so there is no need to rush
export function drive(m, c, x, z, { stop = 0, dash = false, late = 0 } = {}) {
  const k = c.bot, S = m.skill, at = inside(x, z, 3), to = COURT.round.length ? past(c.p, at.x, at.z) : at, dx = to.x - c.p.x, dz = to.z - c.p.z, D = hypot(dx, dz), a = steerToward(c, dx, dz), A = abs(a);
  out.steer = clamp(a * 2.4, -1, 1); let t = PUSH[S];
  if (dash && c.grounded && high(c.p) < 3 && canFlip(c) && !(late > 0.6)) {
    // it is behind us: flip while pulling back, and the car lands facing the other way at full speed
    if (A > 2.25 && D > 9 && !(k.no > m.time)) { if (m.rand() < TURN[S]) { flip(m, c); out.throttle = -1; out.steer = 0; return D; } k.no = m.time + 1.504; }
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
// If this car flipped at that one now, would it touch? The seconds until it does, or -1. off: how close is close enough
export function strike(c, o, off = FLIP.steal - 0.6, dy = 4) {
  if (abs(o.p.y - c.p.y) > dy) return -1; const go = max(c.speed, min(FLIP.top, max(FLIP.min, c.speed + FLIP.kick)));
  let x = c.p.x, z = c.p.z, a = atan2(c.f.z, c.f.x);
  for (let t = 0.06; t <= FLIP.time; t += 0.06) {
    const X = o.p.x + o.v.x * t, Z = o.p.z + o.v.z * t; a += clamp(wrap(atan2(Z - z, X - x) - a), -0.12, 0.12); x += cos(a) * go * 0.06; z += sin(a) * go * 0.06;
    const ex = X - x, ez = Z - z, d = hypot(ex, ez); if (d < off && ex * cos(a) + ez * sin(a) > -0.1 * d) return t;
  }
  return -1;
}
// The same the other way round: how soon could somebody take the ball off this car? 9: nobody near
export function danger(m, c) {
  let soon = 9; for (const o of foes(m, c)) { if (o.stun > 0.2) continue; const t = strike(o, c, FLIP.steal); if (t >= 0) soon = min(soon, t + max(0, FLIP.time + FLIP.rest - o.flip.t)); else soon = min(soon, 0.5 + max(0, eta(o, c.p.x, c.p.z, 14))); }
  return max(soon, c.safe);
}
export function open(m, o) { return nearest(m.cars.filter((e) => e.team !== o.team && e.stun <= 0.2), o.p)[1]; } // how far away the nearest rival is

// ── one side let go: a dodge that keeps the ball ──
// For a dodge a computer driver takes hold of the two sticks, exactly like a person: pull or push, let go, and the match does the rest. Afterwards it puts them down again.
//   which sticks it lets go, how far that turns the car, and at what speed it comes out (0: as fast as before)
const MOVES = [null, [0, 1, -TWIN.roll, 37], [1, 0, TWIN.roll, 37], [-1, 0, -TWIN.pivot, 0], [0, -1, TWIN.pivot, 0], [-1, -1, PI, 35], [1, 1, 0, 37]];
export const ROLL = [1, 2, 3, 4], ABOUT = 5, LEAP = 6; // rolls to either side, a short one and a sharp one. ABOUT turns you round on the spot, LEAP jumps ahead (only Slingshot keeps the ball in a leap, only Quick Flick in an about-turn)
export const EVADE = [0.04, 0.16, 0.3];            // how often they roll away from somebody lined up behind them, each tenth of a second. Somebody already flipping at them they answer after REACT
export const CALM  = [2.4, 1.2, 0.7];              // seconds before the next dodge
const PULL = 7.5 / 120, BACK = 18.5 / 120, DONE = 57.5 / 120; // seconds: a stick pulled back, a thumb on its way back to the stick, and the flip over
export function move(c, kind) { Object.assign(c.bot, { dg: kind, du: 0 }); return true; }
export function dodging(m, c, dt) {
  const k = c.bot, q = MOVES[k.dg]; if (!q) return false; const pull = q[0] < 0 || q[1] < 0 ? PULL : 1.5 / 120, was = k.du || 0, t = k.du = was + dt, up = c.arms.some((a) => a.state === 'up');
  if (m.phase !== 'play' || c.stun > 0 || up || (t < pull && m.owner !== c) || t > pull + DONE) { k.dg = 0; c.sticks = null; return false; }
  c.sticks ??= { v: [0, 0], n: [-1, -1], f: [0, 0], hang: [0, 0], skip: [false, false], t: 9, buf: 0, bend: 0, vel: null, done: false, was: null };
  const gone = t > pull, at = (f) => !gone || !f ? f || 1 : t > pull + BACK ? 1 : 0, n = (f) => gone && f ? 1 : 0; out.twin = [at(q[0]), at(q[1]), q[0], q[1], n(q[0]), n(q[1])]; return true;
}
// How close would that rival come in the next half second, if this car did that? 0: just drives on
function miss(c, o, kind) {
  const [l, r, turn, fast] = MOVES[kind] || [0, 0, 0, 0], pull = l < 0 || r < 0 ? PULL : 0, back = kind === ABOUT, left = o.flip.t < FLIP.time ? FLIP.time - o.flip.t : FLIP.time, go = o.flip.t < FLIP.time ? max(FLIP.min, o.speed) : min(FLIP.top, max(FLIP.min, o.speed + FLIP.kick));
  let x = c.p.x, z = c.p.z, X = o.p.x, Z = o.p.z, b = atan2(o.f.z, o.f.x), near = 99; const a0 = atan2(c.f.z, c.f.x);
  for (let t = 0.06; t <= 0.5; t += 0.06) {
    const a = a0 + (back ? (t > pull ? PI : 0) : turn * clamp((t - pull - TWIN.pair) / 0.2, 0, 1)), v = t > pull && fast ? fast : max(c.speed, 10); x += cos(a) * v * 0.06; z += sin(a) * v * 0.06; if (t > left) continue;
    b += clamp(wrap(atan2(z - Z, x - X) - b), -0.1, 0.1); X += cos(b) * go * 0.06; Z += sin(b) * go * 0.06; near = min(near, hypot(x - X, z - Z));
  }
  return { near, x, z };
}
// Somebody is about to take the ball: roll away, if one of these moves gets clear of them. gx, gz: where we would like to end up
export function dodge(m, c, gx, gz, dt, kinds) {
  const k = c.bot, S = m.skill; if (k.calm > 0 || c.safe > 0.25 || !canFlip(c) || !c.grounded || high(c.p) > 2.5 || c.speed < 12) { k.sh = 0; return false; }
  let by = null, soon = 9; for (const o of foes(m, c)) if (o.stun <= 0.1 && flat(o.p, c.p) < 24) { const t = strike(o, c, FLIP.steal); if (t >= 0 && t < soon) { soon = t; by = o; } }
  if (!by) { k.sh = 0; return false; }
  const hot = by.flip.t < FLIP.time && !by.flip.hit; k.sh = hot ? (k.sh || 0) + dt : 0; const look = due(k, 'dl', dt, 0.1); if (!(hot ? k.sh > REACT[S] * 0.7 : look && soon < 0.36 && m.rand() < EVADE[S])) return false;
  const now = miss(c, by, 0), D = hypot(gx - c.p.x, gz - c.p.z); let best = 0, top = min(now.near, 9) + 1.2;
  for (const i of kinds) { const q = miss(c, by, i), score = min(q.near, 9) + clamp((D - hypot(gx - q.x, gz - q.z)) / 18, -1, 1) * 1.5 - (solid(q.x, q.z, 5) ? 6 : 0) + (m.rand() - 0.5) * [3, 1.2, 0.4][S]; if (q.near > FLIP.steal - 0.6 && score > top) { top = score; best = i; } }
  k.sh = 0; if (!best) { k.calm = 0.2; return false; } k.calm = CALM[S] * (0.8 + m.rand() * 0.5); return move(c, best);
}

// ── with the ball: a way past them ──
// Tries a fan of directions and takes the one that gets there without passing somebody who can reach us. Returns how tight it is: 0 is a clear road
export function weave(m, c, x, z, dt) {
  const k = c.bot, S = m.skill;
  if (due(k, 'wt', dt, [0.28, 0.16, 0.1][S])) {
    const base = atan2(z - c.p.z, x - c.p.x), D = hypot(x - c.p.x, z - c.p.z), a0 = atan2(c.f.z, c.f.x), sp = max(c.speed, 22); let best = 1e9;
    for (let i = 0; i < 11; i++) {
      const b = (i % 2 ? 1 : -1) * ((i + 1) >> 1) * 0.3; let cost = b * b * min(1.4, D / 22) + abs(wrap(base + b - a0)) * 0.12, tight = 0, a = a0, X = c.p.x, Z = c.p.z;
      for (let t = 0.12; t < 0.9; t += 0.12) {
        a += clamp(wrap(base + b - a), -0.33, 0.33); X += cos(a) * sp * 0.12; Z += sin(a) * sp * 0.12; if (solid(X, Z, 6)) cost += 0.25;
        for (const o of m.cars) if (o.team !== c.team && o.stun < t) { const lead = min(t, 0.5) * AHEAD[S], ox = X - o.p.x - o.v.x * lead, oz = Z - o.p.z - o.v.z * lead, gap = hypot(ox, oz) - 6 - max(0, t - 0.25) * 9; if (gap < 5) tight = max(tight, (5 - gap) * (1.15 - t * 0.5)); }
      }
      cost += tight * tight * 0.035 * CARE[S]; if (cost < best) { best = cost; k.wa = b; k.tight = tight; }
    }
  }
  const b = atan2(z - c.p.z, x - c.p.x) + (k.wa || 0); drive(m, c, c.p.x + cos(b) * 24, c.p.z + sin(b) * 24); return k.tight || 0;
}

// ── the slam ──
// Up the end wall beside the hoop, off the gas at the height of the net, and the car falls through the ring with the ball. k.sl: which side of the hoop, or 0
export function slam(m, c) {
  const k = c.bot, h = HOOPS[c.team], side = k.sl * (9 + (k.miss || 0) * [1.3, 0.8, 0.4][m.skill]), far = front(h, c.p), to = far > 18 ? from(h, 8, side) : from(h, -30, side);
  if (c.p.y > HOOP.y - 4.7) { out.throttle = out.steer = 0; return; }
  if (far > 18) drive(m, c, to.x, to.z); else { out.throttle = 1; if (c.p.y < 1.6) { const w = side - wing(h, c.p), q = from(h, far - HOOP.aim - 20, wing(h, c.p) + w * 1.5); out.steer = clamp(steerToward(c, q.x - c.p.x, q.z - c.p.z) * 2.4, -1, 1); } }
}

// ── passing ──
// Where a pass to this team-mate would come down (the same sum as in sim.js), and whether they get there before anybody else: { x, z, t, ok, room }
export function lands(m, c, o) {
  const b = m.ball, t = 0.75 + flat(o.p, b.p) / 40, to = inside(o.p.x + o.v.x * t, o.p.z + o.v.z * t), rival = min(9, ...foes(m, c).map((e) => eta(e, to.x, to.z, 5))), us = eta(o, to.x, to.z, 4), room = max(rival - t, (rival - us) * 0.6 - 0.35); // nobody else is near, or at least the team-mate is there well before them
  return { ...to, t, room, ok: t < 1.7 && room > 0.1 && us < t - 0.05 && hypot(o.v.x, o.v.z) < 31 && o.p.y < 3 && o.stun <= 0 };
}

// Is giving it to that team-mate better than keeping it? worth(m, car, distance): points a shot from there is worth in this game. soon: seconds until somebody can take the ball off us
const later = (D) => max(0.2, 1.45 - max(0, D - 25) * 0.03); // what having the ball this far out is worth, before anybody shoots
export const GIVE = [0.4, 0.65, 0.85];       // how often they see that a pass is on
export function give(m, c, o, D0, worth, soon) {
  const k = c.bot, S = m.skill, q = o && lands(m, c, o); if (!q?.ok) return false; const D = flat(q, HOOPS[c.team]);
  const me = max(worth(m, c, D0), later(D0)) - (soon < 0.5 ? 0.6 : k.tight > 1.5 ? 0.3 : 0), them = max(D < 50 ? worth(m, o, D) : 0, later(D) - 0.1) + min(q.room, 1) * 0.2 - q.t * 0.15 + (o.bot ? 0 : 0.15);
  return them > max(0.2, me) && m.rand() < GIVE[S];
}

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
  const k = c.bot, S = m.skill, own = HOOPS[1 - c.team], goal = HOOPS[c.team], b = m.ball; if (!m.path.length) { k.lk = 0; out.throttle = PUSH[S]; return; } // it left somebody's hands this very moment: nobody knows yet where it goes
  if (b.shot && b.shot.by.team !== c.team && canFlip(c) && b.p.y - c.p.y < 6 && flat(b.p, c.p) < 5 && m.rand() < BLOCK[S] * dt) { flip(m, c); k.lk = 0; return; } // right next to a shot that is still low: up for the block
  if (due(k, 'lk', dt, 0.1) || k.gx === undefined) {
    const q = meet(m, c); let rank = 0; for (const o of mates(m, c)) { const w = meet(m, o), e = w.e + person(o, w); if (e < q.e - 0.02 || (abs(e - q.e) <= 0.02 && o.id < c.id)) rank++; }
    const rival = min(9, ...foes(m, c).map((o) => meet(m, o).e)); Object.assign(k, { gx: q.x, gz: q.z, gt: q.t, ge: q.e, rank, beat: rival < q.e - 0.45 });
  }
  if (k.rank === 0) {
    const see = (1 - AHEAD[S]) * 0.6, x = k.gx + (b.p.x - k.gx) * see, z = k.gz + (b.p.z - k.gz) * see, D = flat(c.p, { x, z }), lob = high(b.p) > 4 && flat(c.p, b.p) < 16; // flipping under a high ball knocks it away
    if (k.beat && S && m.size === 1) { drive(m, c, k.gx * 0.75 + own.x * 0.25, k.gz * 0.75 + own.z * 0.25, { dash: !lob }); return; } // they get it first: be in the way instead of behind
    drive(m, c, x, z, { dash: !lob, late: k.gt - eta(c, k.gx, k.gz, 3) });
    if (c.speed > D / max(0.12, k.gt) + 6) out.throttle = c.speed > 8 ? -0.8 : 0; return; // too early is as bad as too late: be there when it comes down
  }
  const deep = k.rank === m.size - 1 || k.beat; // the last one stays home, one in between waits for the ball to come out
  if (deep) drive(m, c, own.x * 0.5 + k.gx * 0.4, own.z * 0.5 + k.gz * 0.5, { stop: 3, dash: true }); else drive(m, c, k.gx * 0.55 + goal.x * 0.25, goal.z * 0.25 + (k.gz > 0 ? -14 : 14), { stop: 3, dash: true });
}
// They have it. One presses, the others pick up whoever is free and stay on the hoop side.
// want: how close to the hoop the other side likes to get. nerve: more than 1 and they wait longer before they go for the ball, in games where losing it hurts more
export function defend(m, c, h, dt, { want = 20, nerve = 1 } = {}) {
  const k = c.bot, S = m.skill, own = HOOPS[1 - c.team];
  if (due(k, 'lk', dt, 0.1) || k.gx === undefined) {
    const at = (o) => cutoff(m, o, h, want), q = at(c); let rank = 0; for (const o of mates(m, c)) { const e = at(o).t + person(o, h.p, 0.2); if (e < q.t - 0.02 || (abs(e - q.t) <= 0.02 && o.id < c.id)) rank++; }
    if (rank !== k.rank && m.time - (k.rt || 0) < 0.604) rank = k.rank; else if (rank !== k.rank) k.rt = m.time; // no swapping back and forth
    Object.assign(k, { gx: q.x, gz: q.z, gt: q.t, rank });
  }
  if (!k.rank) {
    const D = flat(c.p, h.p), home = flat(c.p, own) < flat(h.p, own) + 2, near = D < 20 && home, lead = near ? D / (hypot(h.v.x, h.v.z) + 34) * AHEAD[S] : clamp(D / 45, 0, 0.45) * AHEAD[S], pull = near ? 0 : 0.06; // in front of them already: face them and meet them half-way, or we would only run along ahead of them
    // goal side and close: right at them. Otherwise to the spot where our ways cross
    if (near || D < 9) drive(m, c, h.p.x + h.v.x * lead + (own.x - h.p.x) * pull, h.p.z + h.v.z * lead + (own.z - h.p.z) * pull, { dash: false }); else drive(m, c, h.p.x + (k.gx - h.p.x) * (0.4 + 0.6 * AHEAD[S]), h.p.z + (k.gz - h.p.z) * (0.4 + 0.6 * AHEAD[S]), { dash: D > 30 }); // a flip for speed from closer than that would be a steal without waiting for the moment
    if (near && D < 9 && abs(steerToward(c, h.p.x - c.p.x, h.p.z - c.p.z)) < 0.7) out.throttle = -PUSH[S]; // nose to nose: give way a little, instead of leaning on them, and wait for the moment
    steal(m, c, h, dt, nerve * (0.85 + m.size * 0.15) * (hypot(h.v.x, h.v.z) < 7 ? 0.5 : 1) / (1 + max(0, m.ball.holdT - 6) * 0.2)); return; // somebody standing still is asking for it, and the longer they keep it the less we wait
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
// Flip for the ball when it would get there, not before they can be robbed. They wait for their moment: it takes a while in reach to go for it, not the same each time so nobody can count on it, and longer after a miss
export function steal(m, c, h, dt, nerve = 1) {
  const k = c.bot, S = m.skill, t = c.grounded ? strike(c, h, FLIP.steal - [0.4, 0.7, 0.9][S]) : -1, on = t >= 0 && h.safe < t - 0.03;
  if (on) k.near = (k.near || 0) + dt; else if (flat(c.p, h.p) > 16) k.near = max(min(k.near || 0, 0), (k.near || 0) - dt * 0.5);
  if (on && k.near > NERVE[S] * nerve * (0.5 + (k.nv ?? 0.5)) && canFlip(c)) { k.near = -NERVE[S]; k.nv = m.rand(); flip(m, c); return true; } return false;
}
// Our ball, and somebody else has it: find room where a pass or a rebound can reach us, out of the way of whoever has it
export function support(m, c, h, dt, { near = 17, far = 32 } = {}) {
  const k = c.bot, S = m.skill, goal = HOOPS[c.team], side = c.slot % 2 ? 1 : -1;
  if (due(k, 'lk', dt, 0.45) || k.gx === undefined) {
    let best = -1e9; const last = { x: k.gx ?? c.p.x, z: k.gz ?? c.p.z };
    for (let i = 0; i < 12; i++) { // a fan of spots in front of the hoop, and four up the floor from whoever has the ball, where a pass can reach
      const a = (i % 4 - 1.5) * 0.62, r = i < 4 ? near : far, up = i > 7, L = flat(h.p, goal) || 1, dx = (goal.x - h.p.x) / L, dz = (goal.z - h.p.z) / L, on = i % 2 ? 27 : 17, w = i > 9 ? 21 : -21, q = up ? { x: h.p.x + dx * on - dz * w, z: h.p.z + dz * on + dx * w } : from(goal, cos(a) * r, sin(a) * r), p = inside(q.x, q.z, 6), u = clamp(((p.x - h.p.x) * (goal.x - h.p.x) + (p.z - h.p.z) * (goal.z - h.p.z)) / (L * L), 0, 1); if (up && flat(p, goal) < near) continue;
      const lane = hypot(p.x - h.p.x - (goal.x - h.p.x) * u, p.z - h.p.z - (goal.z - h.p.z) * u), crowd = min(20, ...mates(m, c).map((o) => o === h ? 20 : flat(o.p, p) + (o.id < c.id ? 0 : 6))), free = min(18, ...foes(m, c).map((o) => flat(o.p, p)));
      const score = free * AHEAD[S] - max(0, flat(h.p, p) - 34) * 0.45 + min(12, lane) * (h.bot ? 0.8 : 1.6) + min(14, crowd) - flat(p, last) * 0.2 + (sign(wing(goal, p)) === side ? 2 : 0); if (score > best) { best = score; k.gx = p.x; k.gz = p.z; }
    }
  }
  drive(m, c, k.gx, k.gz, { stop: 2.5, dash: flat(c.p, goal) > 34 && flat(c.p, { x: k.gx, z: k.gz }) > 45 }); // somebody flipping is hard to pass to
}
// Everything except having the ball
export function team(m, c, dt, o = {}) {
  const h = m.owner, k = c.bot; if (!h) { job(k, 'loose'); loose(m, c, dt); } else if (h.team === c.team) { job(k, 'free'); support(m, c, h, dt, o); } else { if (job(k, 'def')) k.nv = m.rand(); defend(m, c, h, dt, o); }
}
// A basket or a restart: everybody gets home, whoever scored gets set between the ball and their hoop
export function settle(m, c) {
  const own = HOOPS[1 - c.team], up = c.team === m.conceded ? 0.75 : 0.25 + c.slot * 0.22; drive(m, c, own.x * up, own.z * up + (c.slot ? (c.slot % 2 ? 12 : -12) : 0), { stop: 4, dash: true });
}
