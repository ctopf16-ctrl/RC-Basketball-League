// Jump Slam and Ramp Slam: nobody shoots, you take the ball up to the rim yourself.
// A good driver knows before leaving the ground whether it will get there, and whether there is time for a flip. slot() below is that sum, the same one the dots on the screen show a player.
import { COURT, CAR, FLIP, DUNK, JUMP, THROW, WORLD, HOOP } from './config.js';
import { PUSH, REACT, AHEAD, CARE, HOOPS, flat, clamp, out, due, job, drive, weave, danger, steal, team, person, foes, mates, lands, nearest, eta, from, wing, inside, high } from './brain.js';
import { ramps, inReach, canBlock, toward, pull } from './dunk.js';
import { rise, along, wallAt } from '../courts/roof.js';
const { abs, hypot, max, min, sin, cos, atan2, sqrt } = Math, G = WORLD.gravity, REST = FLIP.time + FLIP.rest + 0.02, wall = {};
const floor = (x, z) => -high({ x, y: 0, z }), kicks = () => COURT.bumps?.filter((q) => q.kick) || [];

//                  rookie pro  all-star
export const WILD = [4.5, 2.4, 1];       // how far from the right spot they can take off
export const LATE = [0.42, 0.24, 0.12];  // the longest it takes them to see the rim, a lob or a rival in the air
export const SHOW = [0.3, 0.65, 0.95];   // how often they think of a flip in the air at all
const SURE  = [0.42, 0.26, 0.16];        // seconds the slam has to be there for before they count on it
const SPOT  = [0.2, 0.45, 0.55];         // how many of the slams within reach they go up to block
const DODGE = [0.12, 0.4, 0.7];          // how often they roll or flip away from somebody about to take the ball
const BOOST = [0.45, 0.8, 1];            // Ramp Slam: how often they flip for speed on a straight bit
const HURRY = [0.22, 0.27, 0.3];         // points they think a second costs them, with nobody near...
const PRESS = 0.35;                      // ...this much more with a rival on them...
const CROWD = 0.35;                      // ...and this much for each extra rival there is: with six cars about, nothing gets better by waiting
const CALM  = { jump: [1.2, 1.8, 1], ramp: [1, 0.8, 0.7] };          // how long they wait before going for the ball, on top of what brain.js says
const HOME  = { jump: [0.15, 0.3, 0.3], ramp: [0.5, 0.5, 0.6] };     // how often they stay home and go up with whoever comes, instead of driving out to meet them

// ── the sum ──
// Leaving at height y, with the hoop `ahead` the way it flies and `miss` to the side, at speed sp and vy upwards: when could it slam, after n flips in the air? { from, len }: len is how long that lasts, 0 for never
const at = { from: 9, len: 0 };
export function slot(ahead, miss, y, sp, vy, n = 0, wait = 0, g = G) { // g: how hard it is pulled down
  at.from = 9; at.len = 0; const R = DUNK.reach - 0.3, first = wait + 0.1; if (abs(miss) >= R - 1) return at;
  const lift = y + (n ? DUNK.cost * (n * first + REST * n * (n - 1) / 2) : 0) - DUNK.low - 0.2, up = vy - DUNK.cost * n, q = up * up + 2 * g * lift; if (q < 0) return at;
  const lo = max(0, (up - sqrt(q)) / g), hi = (up + sqrt(q)) / g, push = CAR.airPush * DUNK.push, when = (s) => s <= 0 ? 0 : (sqrt(sp * sp + 2 * push * s) - sp) / push, gone = (t) => sp * t + push * t * t / 2;
  if (lift < 0 && ahead - gone(lo) < 6) return at; // up into the net from below
  const from = max(lo, when(ahead - sqrt(R * R - miss * miss))), last = first + REST * (n - 1); if (n && from - DUNK.early - 0.03 < last) return at; // that close to the rim the button slams it
  at.from = max(from, n ? last + REST : wait); at.len = max(0, min(hi, when(ahead + 2.5)) - at.from); return at;
}
// They get tired of waiting for the perfect chance: the longer they have had it, the less they care about who is near
const patience = (m, c) => clamp(1.25 - (m.time - (c.bot.since ?? m.time)) / 8, 0.1, 1);
const fine = (S, len) => clamp(len / SURE[S], 0, 1) * 0.96;
// How likely is it that somebody gets up there too? x, z: where it leaves from. t: when. air: how long it is up
function risk(m, c, x, z, t, air) {
  const h = HOOPS[c.team], calm = patience(m, c); let all = 0;
  for (const o of foes(m, c)) { const w = min(t, 0.8), X = o.p.x + o.v.x * w * 0.5, Z = o.p.z + o.v.z * w * 0.5, D = hypot(X - (x + h.x) / 2, Z - (z + h.z) / 2) - max(0, t - o.stun) * 14; all = max(all, clamp((36 - D) / 18, 0, 1)); }
  return all * clamp((air - 0.2) * 0.75, 0, 0.6) * calm;
}
// ...and that somebody is standing where it wants to jump from, and takes the ball on the way there?
function crowd(m, c, x, z, t) { let all = 0; for (const o of foes(m, c)) all += clamp(1 - hypot(o.p.x + o.v.x * 0.3 - x, o.p.z + o.v.z * 0.3 - z) / 18, 0, 1) * 0.5 * min(1, t); return 1 - min(0.8, all) * patience(m, c); }
// Points still to be had: what are they worth right now? Near the end only what helps counts
function price(m, c, pts) { const down = m.score[1 - c.team] - m.score[c.team]; if (m.overtime) return 2 + pts * 0.05; if (m.clock < 14 && !m.practice) return down > 0 ? (pts >= down ? 3 : 1) + pts * 0.1 : 2 + pts * 0.15; return pts; }
const hurry = (m, c) => HURRY[m.skill] + PRESS * clamp((26 - nearest(foes(m, c), c.p)[1]) / 16, 0, 1) + CROWD * (m.size - 1);

// ── up in the air ──
export function air(m, c, dt) { // a flip if there is time, then down through the rim
  const k = c.bot, S = m.skill, h = HOOPS[c.team], D = flat(c.p, h); drive(m, c, h.x, h.z); out.throttle = 1; if (!k.up) { k.up = true; k.seen = 0; k.slip = (0.1 + 0.5 * m.rand()) * LATE[S]; k.show = m.rand() < SHOW[S] ? 1 + (m.rand() < 0.7) : 0; if (m.overtime) k.show = 0; }
  if (c.dunk.slam >= 0 || high(c.p) < 2.6 || c.was || c.flip.t < FLIP.time + FLIP.rest + 0.01) return;
  if (inReach(m, c)) { k.seen += dt; if (k.seen > k.slip) out.action = true; return; }
  if (!(k.show > 0) || !due(k, 'at', dt, 0.05)) return;
  const sp = hypot(c.v.x, c.v.z) || 0.01, ahead = ((h.x - c.p.x) * c.v.x + (h.z - c.p.z) * c.v.z) / sp, miss = ((h.x - c.p.x) * c.v.z - (h.z - c.p.z) * c.v.x) / sp;
  if (slot(ahead, miss, c.p.y, sp, c.v.y, 1, -0.1, pull(c)).len > SURE[S] * 0.8) { k.show--; out.action = true; }
}

// ── on the ground with it ──
// Somebody is about to flip for the ball: roll out of the way. True if it did
function dodge(m, c, dt, straight) {
  const k = c.bot, S = m.skill; if (!due(k, 'dg', dt, 0.06)) return false; k.soon = danger(m, c); const [o, near] = nearest(foes(m, c), c.p); if (!o) return false;
  const a = toward(c, o.p), stuck = near < 7.5 && abs(a) < 1.2 && c.speed < 14; if (k.soon > 0.42 && !stuck) { k.hot = 0; return false; } // stuck: nose to nose with them
  k.hot = (k.hot || 0) + 0.06; if (k.hot < REACT[S] * (0.4 + (k.seed ?? 0.5) * 0.4) || c.was || c.dunk.wait > 0 || c.dunk.squat) return false; k.hot = -0.6; if (m.rand() > DODGE[S] + (stuck ? 0.4 : 0)) return false;
  const h = HOOPS[c.team], b = toward(c, h); if (straight && !stuck) { out.action = true; return true; }
  out.side = abs(a) > 2.6 || abs(a) < 0.3 ? (b > 0 ? 1 : -1) : a > 0 ? -1 : 1; const x = c.f.x * cos(0.85) - c.f.z * sin(0.85) * out.side, z = c.f.z * cos(0.85) + c.f.x * sin(0.85) * out.side; const X = c.p.x + x * 14, Z = c.p.z + z * 14, q = inside(X, Z, 4); if (hypot(q.x - X, q.z - Z) > 1) { out.side = 0; return false; } return true;
}
// Jump Slam: where to take off, and with how many flips? Is that right now?
const TOP = CAR.maxSpeed * CAR.carrySpeed * JUMP.slow;
function plan(m, c, D) {
  const k = c.bot, S = m.skill, h = HOOPS[c.team], v = min(TOP * PUSH[S], max(0, c.speed) + 22), rush = hurry(m, c), left = m.overtime || m.practice ? 99 : m.clock; let best = -9, now = false;
  const tryIt = (d, q, n, first) => { const t = first ? JUMP.squat * q : (D - d) / v, vy = JUMP.low + (JUMP.high - JUMP.low) * q, f = d / (D || 1), x = h.x + (c.p.x - h.x) * f, z = h.z + (c.p.z - h.z) * f, w = slot(d, 0, floor(x, z) + CAR.rideHeight + 0.12, v * JUMP.carry, vy, n, 0, JUMP.gravity); if (w.len <= 0) return; const pts = (d > THROW.threeLine + 0.5 ? 3 : 2) + n;
    const s = price(m, c, pts) * fine(S, w.len) * (1 - risk(m, c, x, z, t, w.from + 0.3)) * crowd(m, c, x, z, t) - (t + w.from * 0.5) * rush - (t > left - 0.2 ? 3 : 0); if (s > best) { best = s; now = first; k.go = d; k.dip = q; } };
  for (let i = 0; i < 8; i++) { const d = D - v * JUMP.squat - i * 4; if (d < 11) break; for (let n = 0; n <= (S ? 2 : 1); n++) tryIt(d, 1, n, !i); }
  const d = D - v * JUMP.squat * 0.55; if (d > 11) tryIt(d, 0.55, 0, true); // a quick one, not so high
  return best < -8 ? null : now;
}
function jumper(m, c, dt) {
  const k = c.bot, S = m.skill, h = HOOPS[c.team], D = flat(c.p, h), ang = toward(c, h), d = c.dunk;
  if (d.squat) { // down, and let go at the spot, or right now if somebody is about to take it and it would get there anyway
    drive(m, c, h.x, h.z); if (due(k, 'dg', dt, 0.06)) k.soon = danger(m, c); const sp = hypot(c.v.x, c.v.z) * JUMP.carry, w = slot(D * cos(ang), D * sin(ang), c.p.y + 0.12, sp, JUMP.low + (JUMP.high - JUMP.low) * d.squat, 0, 0, JUMP.gravity);
    const there = D < k.go + k.off && d.squat > (k.dip || 1) - 0.04, scared = S && k.soon < 0.25 && w.len > SURE[S] && abs(ang) < 1; k.hold = (k.hold || 0) + dt; out.action = !(there || scared || D < 11 || k.hold > 1.3); return;
  }
  k.hold = 0; if (k.away) { k.away = D < 27; const q = from(h, 40, wing(h, c.p) > 0 ? 14 : -14); weave(m, c, q.x, q.z, dt); dodge(m, c, dt); return; } // too close: out again
  if (dodge(m, c, dt)) return; if (k.now) drive(m, c, h.x, h.z); else { const q = D > 58 && k.lane ? from(h, 46, k.lane) : h; weave(m, c, q.x, q.z, dt); } // now is the moment: square up. Before that, up one side or the other
  if (!due(k, 'pl', dt, [0.16, 0.11, 0.07][S]) || high(c.p) > 2.5) return; const q = D > 82 ? false : plan(m, c, D); k.now = !!q; if (q === null) { if (D < 24) k.away = true; return; }
  if (q && !c.was && m.ball.holdT > 0.15 && c.flip.t > FLIP.time * 0.75 && abs(ang) * D < 9 && abs(ang) < 0.5) { k.off = (m.rand() + m.rand() - 1) * WILD[S]; out.action = true; }
}

// ── Ramp Slam: getting to a ramp ──
// Where to point to come round onto this ramp in one smooth curve and go straight up it. bend: come at it from that side. In `way`: x, z, and on: lined up
const way = { x: 0, z: 0, on: false };
export function line(r, x, z, fx, fz, bend = 0) {
  const X = x - r.x, Z = z - r.z, u = X * r.dx + Z * r.dz, w = Z * r.dx - X * r.dz, f = fx * r.dx + fz * r.dz, base = -r.long, in_ = r.wide / 2 + 0.5; let U, W = 0; way.on = false;
  if (u > base - 4 && u < r.down && abs(w) < in_ && f > 0.8) { U = u + 20; W = w * 0.5; way.on = true; } // going up
  else if (u > base - 5 || abs(w) > (base - u) * 1.3 + 3) { const s = w < 0 ? -1 : 1; U = base - 20; W = s * (u > base ? 13 : 8); } // beside it or past it: round again
  else { const go = max(11, abs(w) * 1.5); U = min(u + go, base + 3); W = bend * clamp((base - 12 - U) / 26, 0, 1) * 15; way.on = abs(w + (fz * r.dx - fx * r.dz) / max(0.3, f) * (base - u)) < in_ && f > 0.94; }
  way.x = r.x + r.dx * U - r.dz * W; way.z = r.z + r.dz * U + r.dx * W; return way;
}
// Drive it in the head first. How long, how tight past the others, and is the slam there at the end? Points it is worth on average
function trip(m, c, r, bend) {
  const S = m.skill, dt = 0.1, others = foes(m, c), bumps = [...ramps, ...kicks()], fast = c.bot.fast ? 42 : 32; let x = c.p.x, z = c.p.z, a = atan2(c.f.z, c.f.x), v = max(10, c.speed), t = 0, tight = 0, rough = 0, straight = 0;
  for (; t < 4.4; t += dt) {
    const fx = cos(a), fz = sin(a), q = line(r, x, z, fx, fz, bend), e = atan2(fx * (q.z - z) - fz * (q.x - x), fx * (q.x - x) + fz * (q.z - z)), s = clamp(e * 2.4, -1, 1);
    a += s * (3.9 - 1.4 * min(1, v / 51)) * dt * 0.9; straight = abs(e) < 0.2 ? straight + dt : 0; const top = straight > 0.25 ? max(v, fast) : abs(e) > 1.3 ? 18 : 32 - 6 * abs(s); v += clamp(top - v, -30 * dt, 45 * dt); x += fx * v * dt; z += fz * v * dt;
    if (wallAt(COURT, x, z, wall).w < 4) rough += 0.12; for (const o of COURT.round) if (hypot(x - o.x, z - o.z) < o.r + 3.5) rough += 0.3;
    if (t < 1.3) for (const o of others) if (o.stun < t) { const l = min(t, 0.5) * AHEAD[S], gap = hypot(x - o.p.x - o.v.x * l, z - o.p.z - o.v.z * l) - 6 - max(0, t - 0.25) * 9; if (gap < 5) tight = max(tight, (5 - gap) * (1.15 - t * 0.5)); }
    for (const g of bumps) if ((g !== r || fx * r.dx + fz * r.dz < 0.5) && abs(x - g.x) < 14 && abs(z - g.z) < 14 && rise(g, ...along(g, { x, z })) > 0.6) rough += 0.2; // over another ramp, or the wrong way over this one
    const X = x - r.x, Z = z - r.z, u = X * r.dx + Z * r.dz; if (u > -1 && q.on) break; if (COURT.bumps && u < -r.long && u > -r.long - 12 && floor(x, z) > 0.6) rough += 0.4; // coming off a hill there is no time to line up
  }
  const h = HOOPS[c.team], end = t < 4.4, fx = cos(a), fz = sin(a), sp = sqrt(max(60, v * v - 1.3 * G * r.high)), dx = h.x - x, dz = h.z - z, ahead = dx * fx + dz * fz, miss = dx * fz - dz * fx, far = hypot(dx, dz) > THROW.threeLine || r.from > THROW.threeLine; let best = 0;
  if (end) for (let n = 0; n <= (S ? 1 : 0); n++) { const w = slot(ahead, miss, r.high + CAR.rideHeight, sp * cos(r.tilt), sp * sin(r.tilt), n); if (w.len > 0) best = max(best, price(m, c, (far ? 3 : 2) + n) * fine(S, w.len) * (1 - risk(m, c, r.x, r.z, t, w.from + 0.3))); }
  const left = m.overtime || m.practice ? 99 : m.clock; return best - t * hurry(m, c) - tight * tight * 0.035 * CARE[S] * patience(m, c) - rough - (t > left - 0.1 ? 3 : 0) - (end ? 0 : 1);
}
function rider(m, c, dt) {
  const k = c.bot, S = m.skill, h = HOOPS[c.team]; let r = ramps[k.ramp]; if (r?.end !== c.team) r = null; let q = r && line(r, c.p.x, c.p.z, c.f.x, c.f.z, k.bend);
  const u = r ? (c.p.x - r.x) * r.dx + (c.p.z - r.z) * r.dz : -99, close = q?.on && u > -r.long - 18; // that near and lined up: go
  if (!close && (due(k, 'pl', dt, [0.4, 0.28, 0.2][S]) || !r)) {
    let best = -99; const was = k.ramp, bent = k.bend; for (let i = 0; i < ramps.length; i++) if (ramps[i].end === c.team) for (let b = -1; b <= 1; b++) { const s = trip(m, c, ramps[i], b) + (i === was ? 0.5 : 0) + (i === was && b === bent ? 0.15 : 0) + m.rand() * [0.5, 0.2, 0.08][S]; if (s > best) { best = s; k.ramp = i; k.bend = b; } }
    if (k.ramp !== was || !r) { k.wide = (m.rand() + m.rand() - 1) * WILD[S] * 0.8; k.fast = m.rand() < BOOST[S] ? 4 + m.rand() * [16, 8, 3][S] : 0; } r = ramps[k.ramp]; q = line(r, c.p.x, c.p.z, c.f.x, c.f.z, k.bend);
  }
  drive(m, c, q.x - r.dz * (k.wide || 0), q.z + r.dx * (k.wide || 0)); if (q.on) out.throttle = 1; if (!c.grounded || high(c.p) > 2.4) return;
  // flip for speed: on a straight bit, and in time to do it again before the ramp
  const U = (c.p.x - r.x) * r.dx + (c.p.z - r.z) * r.dz, togo = -r.long - U, ang = toward(c, q); if (!(togo < 3 && togo > -14) && dodge(m, c, dt, q.on && abs(ang) < 0.3)) return;
  if (k.fast && !c.was && c.dunk.wait <= 0 && c.speed > 12 && c.speed < 40 && m.ball.holdT > 0.2 && (q.on ? togo > -5 && (togo < k.fast || togo > 50) && abs(ang) < (togo < 9 ? 0.3 : 0.16) : abs(ang) < 0.12 && U < -60)) out.action = true;
}
export function carry(m, c, dt) { // with the ball
  const k = c.bot; if (job(k, 'ball')) Object.assign(k, { since: m.time, lane: (m.rand() * 2 - 1) * 26, up: false, away: false, show: 0, seen: 0, hot: 0, hold: 0, now: false, pl: 0, go: 0, off: 0 });
  if (!c.grounded && high(c.p) > 1.6) { air(m, c, dt); return; } if (k.up) { k.up = false; k.pl = 0; }
  if (m.ramps) rider(m, c, dt); else jumper(m, c, dt);
}
// To a team-mate who is free, when it is getting tight here or they are much better placed
// The best place to have it is a good run-up from the hoop, not under it and not at the other end
export function passes(m, c, dt = 1 / 120) {
  const k = c.bot, S = m.skill, hoop = HOOPS[c.team]; if (c.was || c.dunk.wait > 0 || c.dunk.squat || m.ball.holdT < 0.3 || high(c.p) > 2.4 || !due(k, 'pt', dt, [0.4, 0.28, 0.18][S])) return false;
  const o = m.openMate(c), q = o && lands(m, c, o); if (!q || q.t > 1.7 || o.stun > 0 || high(o.p) > 3 || hypot(o.v.x, o.v.z) > 38 || eta(o, q.x, q.z, 4) > q.t - 0.05) return false;
  const room = min(...foes(m, c).map((e) => hypot(e.p.x + e.v.x * 0.5 - q.x, e.p.z + e.v.z * 0.5 - q.z))); if (room < 15) return false; // they can still come, but our mate is there first, and nobody can take it right after a catch
  const D = flat(c.p, hoop), soon = danger(m, c), seat = (d) => -max(0, d - 38) * 0.012 - max(0, 22 - d) * 0.03, gain = seat(flat(q, hoop)) - seat(D) + min(room - 11, 20) * 0.02 + (o.bot ? 0 : 0.15) - q.t * 0.2, need = (k.away || soon < 0.5 ? 0 : k.tight > 1.5 ? 0.2 : 0.45) + (m.ramps ? 0.1 : 0); // onto a ramp takes a run-up, so a pass has to be worth more there
  if (gain < need || m.rand() > [0.5, 0.75, 0.95][S]) return false; drive(m, c, hoop.x, hoop.z); if (m.shot === 'oop') out.side = -1; else out.action = out.pass = true; return true;
}

// ── stopping them ──
// If this car went up now, would it get to the ball? The same sum the game does: up to where they will be. But near the rim they slam it, and are gone from there
export function meetsIt(m, c, early = 0) {
  const b = m.ball, h = b.holder, T = DUNK.leapTime; if (!h) return flat(b.p, c.p) < 15; const goal = HOOPS[h.team], slam = h.dunk.slam >= 0, X = slam ? goal.x : h.p.x + h.v.x * T, Z = slam ? goal.z : h.p.z + h.v.z * T, Y = clamp(slam ? HOOP.y + 2 : h.p.y + h.v.y * T - pull(h) * T * T / 2, 5, 15);
  let vx = (X - c.p.x) / T, vz = (Z - c.p.z) / T; const l = hypot(vx, vz), s = l > DUNK.leapPush ? DUNK.leapPush / l : 1, vy = (Y - c.p.y) / T + G * T / 2; vx *= s; vz *= s; let go = slam ? 0 : 9, D = 0, x0 = h.p.x, y0 = h.p.y, z0 = h.p.z;
  const long = () => DUNK.time + D / DUNK.speed; if (slam) D = max(0, (h.dunk.time - h.dunk.slam - DUNK.time) * DUNK.speed);
  for (let t = 0.04; t < 0.66; t += 0.05) {
    const w = t + early; let x, y, z; if (go > 8) { x = h.p.x + h.v.x * w; y = h.p.y + h.v.y * w - pull(h) * w * w / 2; z = h.p.z + h.v.z * w; const d = hypot(x - goal.x, z - goal.z); if (y > DUNK.low && d < DUNK.reach && w > 0.12) { go = w + 0.1; D = d; } x0 = x; y0 = y; z0 = z; if (y < 1) return false; }
    if (go < 8 && w > go) { const f = min(1, slam ? (h.dunk.slam + w) / h.dunk.time : (w - go) / long()); if (f >= 1) return false; x = x0 + (goal.x - x0) * f; z = z0 + (goal.z - z0) * f; y = y0 + (HOOP.y + DUNK.over - y0) * f + 1; } else { x = x0; y = y0; z = z0; }
    const ex = c.p.x + vx * t - x, ez = c.p.z + vz * t - z, ey = c.p.y + vy * t - G * t * t / 2 - y; if (min(hypot(ex, ey, ez), hypot(ex, ey - 2.2, ez)) < (go < 8 && w > go ? DUNK.late : DUNK.swat) - 0.5) return true;
  }
  return false;
}
// A rival in the air with it, or their lob: go up and knock it away, if that would get there
export function block(m, c, dt) {
  const k = c.bot, S = m.skill, b = m.ball; if (!canBlock(m, c)) { if (k.spot !== undefined && !(b.holder && !b.holder.grounded)) k.spot = undefined; return false; } if (!c.grounded && high(c.p) > 3) return false;
  if (k.spot === undefined) { k.spot = m.rand() < SPOT[S] * (1.15 - m.size * 0.15); k.near = 0; k.slip = (0.3 + 0.7 * m.rand()) * LATE[S]; k.off = (m.rand() + m.rand() - 1) * LATE[S] * 0.4; }
  const h = b.holder, goal = HOOPS[1 - c.team], q = h || b; drive(m, c, q.p.x * 0.5 + goal.x * 0.5, q.p.z * 0.5 + goal.z * 0.5, { stop: 3 }); // between them and the rim
  if (!k.spot || c.was || (h && h.safe > 0.2) || mates(m, c).some((o) => o.dunk.leap < 0.6 || (o.stun <= 0 && flat(o.p, b.p) < flat(c.p, b.p)))) return true; // the nearest one goes
  k.near += dt; if (k.near > k.slip && due(k, 'at', dt, 0.05) && meetsIt(m, c, k.off)) { out.action = true; k.spot = false; } return true;
}
// Which ramp are they going for? The one that takes the least turning and driving from here
function theirs(h) {
  let best = null, low = 1e9; for (const r of ramps) if (r.end === h.team) { const b = r.long + 4, x = r.x - r.dx * b - h.p.x, z = r.z - r.dz * b - h.p.z, D = hypot(x, z) || 1, u = (h.p.x - r.x) * r.dx + (h.p.z - r.z) * r.dz, s = D * (1.7 - 0.7 * (x * h.f.x + z * h.f.z) / D) - (r.from > THROW.threeLine ? 6 : 0) + (u > -r.long ? 40 : 0); if (s < low) { low = s; best = r; } }
  return best;
}
// They have it. The one who gets in their way first presses them, before they take off. One waits by the rim to go up with them, and with three the last one stays with whoever is free
function guard(m, c, h, dt) {
  const k = c.bot, S = m.skill, own = HOOPS[1 - c.team], gap = flat(h.p, own);
  if (due(k, 'lk', dt, 0.1) || k.gx === undefined) {
    let gx = own.x, gz = own.z, off = m.ramps ? 6 : 24; if (m.ramps) { const r = theirs(h), b = r.long + 5; gx = r.x - r.dx * b; gz = r.z - r.dz * b; } // where they want to get to: a ramp, or close enough to jump
    const D = hypot(gx - h.p.x, gz - h.p.z) || 1, sp = max(22, h.speed), spot = (o) => { let u = 0; for (; u < 1; u += 0.1) if (eta(o, h.p.x + (gx - h.p.x) * u, h.p.z + (gz - h.p.z) * u, 4) < u * D / sp) break; return u; }; // the first place on their way that we get to before them
    const mine = spot(c), cost = (o, u) => u * D / sp + flat(o.p, h.p) * 0.012 + person(o, h.p); let rank = 0; const me = cost(c, mine); for (const o of mates(m, c)) { const e = cost(o, spot(o)); if (e < me - 0.01 || (abs(e - me) <= 0.01 && o.id < c.id)) rank++; }
    if (rank !== k.rank && m.time - (k.rt || 0) < 0.6) rank = k.rank ?? rank; else if (rank !== k.rank) k.rt = m.time;
    const late = mine > 0.95 || D < off, u = min(1, mine + 0.05); Object.assign(k, { rank, late, deep: m.ramps ? max(5, theirs(h).from - 15) : clamp(gap * 0.4, 6, 13), gx: h.p.x + (gx - h.p.x) * u, gz: h.p.z + (gz - h.p.z) * u });
  }
  const D = flat(c.p, h.p), keep = () => { const g = min(k.deep, gap * 0.6); drive(m, c, own.x + (h.p.x - own.x) / (gap || 1) * g, own.z + (h.p.z - own.z) / (gap || 1) * g, { stop: 3, dash: D > 24 }); };
  if (!k.rank) {
    const lead = clamp(D / 45, 0, 0.45) * AHEAD[S]; if (D < 9 || (D < 20 && flat(c.p, own) < gap + 2)) drive(m, c, h.p.x + h.v.x * lead + (own.x - h.p.x) * 0.06, h.p.z + h.v.z * lead + (own.z - h.p.z) * 0.06);
    else if (k.late || k.home) keep(); else { const f = 0.4 + 0.6 * AHEAD[S]; drive(m, c, h.p.x + (k.gx - h.p.x) * f, h.p.z + (k.gz - h.p.z) * f, { dash: D > 30 }); }
    steal(m, c, h, dt, CALM[m.ramps ? 'ramp' : 'jump'][S] * (k.mood ?? 1) * (S ? 0.95 + m.size * 0.05 : 0.7 + m.size * 0.3)); return;
  }
  const [man] = k.rank > 1 ? nearest(foes(m, c).filter((o) => o !== h), c.p) : [null]; if (man) drive(m, c, man.p.x + (own.x - man.p.x) * 0.3, man.p.z + (own.z - man.p.z) * 0.3, { stop: 3, dash: true }); else keep();
  if (D < 14) steal(m, c, h, dt, CALM[m.ramps ? 'ramp' : 'jump'][S] * (k.mood ?? 1) * 2.5);
}
export function dunk(m, c, dt) {
  if (block(m, c, dt)) return; const h = m.owner; if (h === c) { if (!(m.size > 1 && c.grounded && passes(m, c, dt))) carry(m, c, dt); } else if (h && h.team !== c.team) { if (job(c.bot, 'def')) { c.bot.mood = 0.6 + m.rand() * 0.8; c.bot.home = m.size < 3 && m.rand() < HOME[m.ramps ? 'ramp' : 'jump'][m.skill]; } guard(m, c, h, dt); } else team(m, c, dt, { near: 22, far: 38 });
}
