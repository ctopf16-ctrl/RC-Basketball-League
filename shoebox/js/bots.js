// Computer drivers. Same controls you have: a direction and one button.
// They look at the court a few times a second (LOOK), compare what they could do next, and do the best of it until the next look.
//   with the ball:     run each way in their head for half a second, then keep going for a kicker, shoot, or pass
//   against the ball:  get to a spot on the carrier's way to the kicker first, crouch, and zip at where the carrier is heading
//   ball in the air:   go to where it comes down, or home if it is lost or already good
//                      in Block Party and High Rise they see a cut late, keep a car's length off, and run for home when they are beaten (follow)
//   Block Party:       up a ramp in time to meet the ball at the rim.   High Rise: get under the ball, then stretch
// Courts differ (courts/box.js), so nothing here counts on where a hoop or a ramp is: places are worked out from the hoop, and every ramp says how big it is.
// All they remember is on c.bot, as plain numbers, because an online match is copied from phone to phone.
import { BOX, CAR, HOOP, SHOT, ZIP, HOT, PACE, SLAM, GRAVITY } from './config.js';
import { HOOPS, RAMPS, HILLS, BUMPERS, flat, wrap, clamp, inside, ground, onRamp } from './sim.js';
const { abs, cos, sin, atan2, hypot, max, min, sign, sqrt, tanh, PI } = Math;
//             Rookie Pro  All-star
const PUSH = [0.8, 0.91, 1];      // how much of the stick they use
const LOOK = [0.2, 0.13, 0.08];   // seconds between two looks at the court
const HAND = [0.25, 0.132, 0.115]; // how far out their timing usually is on a shot, in seconds
const NOSE = [1.5, 0.33, 0.25];   // seconds they line up a zip before they go for it...
const DUO = [0.57, 1, 1];         // ...times this in Block Party 2v2, where waiting that long only gives the other side a free road
const FROM = [0.2, 0.19, 0.17];   // they let a zip go from this many seconds away at the least, so there is time to turn out of it...
const STUCK = [1.2, 0.8, 0.5];    // ...unless you let them sit next to you this much longer
const CUT = [0.6, 0.85, 1];       // how far they go to cut you off instead of chasing you
const LEAD = [0.2, 0.55, 0.75];    // how much of your speed they allow for when they pick the way to zip
const DASH = [0.2, 0.65, 0.9];   // how often they zip just to get somewhere
const NOTICE = [0.4, 0.78, 0.9];   // chance they see a zip coming at them
const REACT = [0.3, 0.18, 0.14];   // and how long that takes
const RAMPY = [0.5, 0.95, 1];       // how much they like a slam next to a shot
const CARE = [1.2, 2.2, 3];       // how wide a berth they give a rival when they have the ball
const RUN = [-14, -10, -6];        // after a basket against them they run this far past the middle and take the ball there
const BLOCK = { vault: [0.5, 0.6, 0.75], hook: [0.48, 0.5, 0.56] }; // chance they go for a block at all, once for each try at the hoop
const LATE = [0.4, 0.22, 0.1];    // at most this many seconds slow on the button

// Block Party and High Rise only: defending the way a person does
const SEES = [0.38, 0.29, 0.23];  // seconds before a change of direction sinks in, give or take a third. Until then they carry on for where you were going
const ROOM = [6.5, 6, 5.5];         // how far off you they stand, on the side of their own hoop
const POISE = [0.45, 0.18, 0.14]; // NOSE for these games: they don't get to sit on you, so they go for it sooner
const HOME = [0.93, 1, 1];        // how much of the stick they use to get back...
const BURST = [0.4, 0.8, 0.95];   // ...and how often they zip on the way, at each look
const real = (m) => !!(m.rules.vault || m.rules.hook);

// Keeps games close: a side that is behind drives, aims and hunts a little sharper, a side that is ahead a little softer.
export const TIDE = { points: 10, push: 0.07, miss: 0.25, nose: 0.4 }; // how far behind for the full effect, and how much it changes each
const tide = (m, c) => m.practice ? 0 : clamp((m.score[1 - c.team] - m.score[c.team]) / TIDE.points, -1, 1);
const BENDS = [0, 0.7, -0.7, 1.3, -1.3, 2.2, -2.2]; // how far off the straight way they think of turning
const ZIPS = ZIP.speed * ZIP.time; // how far a zip goes

// ── working things out ──
const spot = (h, out, side) => ({ x: h.x - h.nx * out + h.tx * side, z: h.z - h.nz * out + h.tz * side }), wide = (h, p) => (p.x - h.x) * h.tx + (p.z - h.z) * h.tz; // seen from a hoop: so far out in front of it, so far to one side
const mid = (h, on, side) => { const s = sign(h.x); return { x: h.ux * on - h.uz * s * side, z: h.uz * on + h.ux * s * side }; }, across = (h, p) => (p.z * h.ux - p.x * h.uz) * sign(h.x); // seen from the middle, looking at a hoop: so far toward it, so far to one side
const high = (c) => c.p.y - (HILLS.length ? ground(c.p.x, c.p.z) : 0); // how far off the floor
const gap = (r, h) => hypot(r.x + r.dx * r.len - h.x, r.z + r.dz * r.len - h.z), flight = (r) => SLAM.time * (1 + max(0, gap(r, HOOPS[r.s > 0 ? 0 : 1]) - SLAM.short - 10) * 0.05); // from the lip to the rim: how far, and how long a slam takes
const off = (a, x, z) => abs(wrap(atan2(z, x) - a)); // how far you'd have to turn
const quick = (d, rest) => { const v = 36; if (d <= v * rest) return d / v; d -= v * rest; return rest + (d < ZIPS ? d / ZIP.speed : ZIP.time + (d - ZIPS) / 46); }; // seconds to cover d without the ball, zips included
const reach = (e, x, z, near = 0) => { const dx = x - e.p.x, dz = z - e.p.z, d = max(0, hypot(dx, dz) - near); return e.flop + (e.slam ? 1 : high(e) > 1 ? high(e) / 14 : 0) + (d > 1 ? off(e.a, dx, dz) * 0.1 : 0) + quick(d, e.rest); }; // the same from where that car is now
// Seconds to the lip of the best kicker for the hoop on side s with the ball, driving from x, z with the nose at a (one: only those on that side of the hoop). q: which one, how long the slam takes from there, and where to steer for it
function kicker(x, z, a, s, one = 0, q = {}) {
  q.t = q.f = 99; for (const r of RAMPS) if (r.s === s && !(one * r.k < 0)) {
    const { u, w } = onRamp(r, x, z); let t, ax, az;
    if (u > -8 && u < r.len && abs(w) < r.hw + (u < 0 ? 1.5 : 0.1)) { t = (r.len - u) / 33 + abs(wrap(r.a - a)) * 0.13 + abs(w) * 0.015; ax = r.x + r.dx * (r.len + 1.5); az = r.z + r.dz * (r.len + 1.5); }
    else { const W = clamp(w, -2, 2); ax = r.x - r.dx * 5 - r.dz * W; az = r.z - r.dz * 5 + r.dx * W; const dx = ax - x, dz = az - z, A = atan2(dz, dx); t = hypot(dx, dz) / 34 + abs(wrap(A - a)) * 0.1 + abs(wrap(r.a - A)) * 0.1 + 0.17 + r.len * (u > 0 ? 0.064 : 0.031); }
    const f = flight(r); if (t + f < q.t + q.f) { q.t = t; q.f = f; q.r = r; q.x = ax; q.z = az; }
  }
  return q;
}
// Where a carrier will be in t seconds: the way they are going now, bending toward the kicker they are nearest to
function ahead(h, way, t) {
  const v = CAR.carry * 1.05, x = h.p.x + h.v.x * t, z = h.p.z + h.v.z * t; if (h.loading) return { x, z };
  const l = hypot(way.x - h.p.x, way.z - h.p.z), r = way.r, d = v * t, on = d > l ? min(d - l, r.len + 4.5) : 0, k = min(1, d / (l || 1)), m = min(1, t / 0.6);
  return { x: x + (h.p.x + (way.x - h.p.x) * k + r.dx * on - x) * m, z: z + (h.p.z + (way.z - h.p.z) * k + r.dz * on - z) * m };
}
// The first spot on that way where this car gets there before the carrier does. t = when, 9 or more = too late
function cutOff(c, h, way) {
  const end = way.t + (h.loading ? 1 : 0); for (let t = 0.1; t < end; t += 0.12) { const p = ahead(h, way, t); if (reach(c, p.x, p.z, 3) <= t) { p.t = t; return p; } }
  const p = ahead(h, way, end); p.t = 9 + flat(c.p, p) / 40; return p;
}
// Chance that a rival gets a block in on a try that is at the rim in `eta` seconds
function blocked(m, c, eta, slam) {
  const R = m.rules, H = HOOPS[c.team]; let ok = 1; if (!R.vault && !R.hook) return 0;
  for (const e of m.cars) if (e.team !== c.team) {
    if (R.vault) { if (e.vault || e.flop > 0.2) continue; const q = kicker(e.p.x, e.p.z, e.a, sign(H.x)); if (q.t * 0.95 + gap(q.r, H) * 0.028 < eta) ok *= 0.55; }
    else { if (e.reel > eta - 0.35) continue; const k = clamp(((e.p.x - c.p.x) * (H.x - c.p.x) + (e.p.z - c.p.z) * (H.z - c.p.z)) / (flat(c.p, H) ** 2 || 1), 0.15, 0.95), d = hypot(c.p.x + (H.x - c.p.x) * k - e.p.x, c.p.z + (H.z - c.p.z) * k - e.p.z); if (d < 5 + 35 * max(0, (slam ? eta - 0.55 : eta * 0.6) - 0.3)) ok *= 0.5; }
  }
  return 1 - ok;
}

// A person who sits still or drives off doesn't get a ball kept free for them. Seconds to add to their time
const idle = (e, p) => { if (e.bot) return 0; const x = p.x - e.p.x, z = p.z - e.p.z, D = hypot(x, z) || 1; return D < 7 || (e.v.x * x + e.v.z * z) / D > 6 ? 0 : 1.5; };
const guarded = (c) => c.free && c.p.x * HOOPS[c.team].ux + c.p.z * HOOPS[c.team].uz > CAR.freeLine - 3 ? min(c.safe, 0.25) : c.safe; // seconds nobody can rob them

// ── driving ──
const wedge = (r, a, e, by) => { let lo = 0, hi = 1; for (const [p, d, A, B] of [[a.u, e.u - a.u, -0.4, r.len + by], [a.w, e.w - a.w, -r.hw - by, r.hw + by]]) { if (abs(d) < 1e-6) { if (p <= A || p >= B) return false; continue; } const s = (A - p) / d, t = (B - p) / d; lo = max(lo, min(s, t)); hi = min(hi, max(s, t)); } return hi - lo > 0.02; }; // is a kicker between these two spots?
function go(m, c, x, z, stop = 0) { // to a spot, round the kickers
  const H = m.ball.holder === c ? sign(HOOPS[c.team].x) : 0; ({ x, z } = inside(x, z)); for (const b of BUMPERS) { const X = x - b.x, Z = z - b.z, d = hypot(X, Z) || 1, R = b.r + CAR.radius + 1; if (d < R) { x = b.x + X / d * R; z = b.z + Z / d * R; } }
  let dx = x - c.p.x, dz = z - c.p.z; const D = hypot(dx, dz); if (D <= stop || D < 0.5) return D;
  if (c.p.y < 0.5) for (const r of RAMPS) {
    const a = onRamp(r, c.p.x, c.p.z), e = onRamp(r, x, z), W = r.hw, at = (u, w) => { dx = r.x + r.dx * u - r.dz * w - c.p.x; dz = r.z + r.dz * u + r.dx * w - c.p.z; }; if (hypot(a.u, a.w) > 19 + r.len || (r.s === H && a.u < 1)) continue; // with the ball, up is where you want to go
    if (e.u > -1 && e.u < r.len + 1.4 && abs(e.w) < W + 1.4) { if (a.u < 0) e.u = -2; else if (a.u > r.len) e.u = r.len + 2; else e.w = (sign(a.w) || 1) * (W + 2); at(e.u, e.w); } // never stop on one
    if (a.u > 0 && a.u < r.len && abs(a.w) < W) { if (a.u < 3) { dx = -r.dx; dz = -r.dz; } break; }
    if (a.u > -0.5 && a.u < r.len + 1.1 && abs(a.w) < W + 1.1) { if (abs(a.w) >= W) a.w = sign(a.w) * (W + 1.1); else a.u = r.len + 1.1; } // leaning on it: count from just beside it
    if (!wedge(r, a, e, 1.05)) continue;
    let best = 1e9, U = 0, w = 0; for (const u of [-1.8, r.len + 2.2]) for (const s of [1, -1]) { const q = { u, w: s * (W + 2.2) }, near = hypot(q.u - a.u, q.w - a.w), cost = near + hypot(e.u - q.u, e.w - q.w) + (wedge(r, a, q, 1) ? 30 : 0) + (wedge(r, q, e, 1) ? 6 : 0); if (near > 1 && cost < best) { best = cost; U = u; w = q.w; } }
    at(U, w); break;
  }
  push(m, c, dx, dz, stop > 0 ? clamp(D / 7, 0.3, 1) : 1, hypot(dx, dz)); return D;
}
function push(m, c, x, z, k = 1, D = 20) { // that way, round the bumpers
  if (BUMPERS.length) { const a = around(c, atan2(z, x), D); x = cos(a); z = sin(a); }
  const l = hypot(x, z) || 1, p = k * (c.bot.rush ? HOME[m.skill] : min(1, PUSH[m.skill] * (1 + TIDE.push * tide(m, c)))); c.out.aim = { x: x / l * p, z: z / l * p };
}
// just past the side of a bumper you would pass anyway
function around(c, a, D) { for (const b of BUMPERS) { const X = b.x - c.p.x, Z = b.z - c.p.z, d = hypot(X, Z), R = b.r + CAR.radius + 1.2; if (d > min(D, 20) + R) continue; const at = atan2(Z, X), o = wrap(a - at), half = d > R ? Math.asin(R / d) : PI / 2 + (R - d) * 0.4; if (abs(o) < half) a = at + (o < 0 ? -half : half); } return a; }
// a zip can't be steered round a bumper, so not at one
const clear = (c, x, z, l = ZIPS) => !BUMPERS.some((b) => { const X = b.x - c.p.x, Z = b.z - c.p.z, d = hypot(x, z) || 1, on = (X * x + Z * z) / d; return on > 0 && on < l + 2 && abs(X * z - Z * x) / d < b.r + CAR.radius; });
function dash(m, c, k, d, look) { // zip to cover ground
  if (!look || d < (k.rush ? 19 : 22) || c.was || c.rest > 0 || high(c) > 0.3 || !c.out.aim || off(c.a, c.out.aim.x, c.out.aim.z) > 0.25) return; const x = c.p.x + cos(c.a) * 20, z = c.p.z + sin(c.a) * 20, i = inside(x, z, 0);
  if (i.x === x && i.z === z && clear(c, cos(c.a), sin(c.a), 20) && !RAMPS.some((r) => { for (const q of [6, 13, 20]) { const { u, w } = onRamp(r, c.p.x + cos(c.a) * q, c.p.z + sin(c.a) * q); if (u > -1 && u < r.len + 1 && abs(w) < r.hw + 1.5) return true; } return false; }) && m.rand() < (k.rush ? BURST : DASH)[m.skill] * 0.7) c.out.btn = true;
}

// What they knew only while they had the ball, and only while they followed somebody. Dropped afterwards, so there is little to copy online
const BALLS = ['hot', 'saw', 'taste', 'bend', 'was', 'side', 'a', 'let', 'away'], EYES = ['who', 'sx', 'sz', 'su', 'sw', 'late', 'wait'];
const forget = (k, l) => { for (const q of l) delete k[q]; };

export function think(m, c, dt) {
  const k = c.bot, o = c.out, b = m.ball, S = m.skill, h = b.holder; o.aim = null; o.btn = false; k.rush = 0;
  if (k.tell > 0) { // crouched: the way they will go is settled, so there is time to turn out of it
    c.tell = 1; k.tell -= dt; const at = k.at || { x: cos(c.a), z: sin(c.a) };
    if ((h && h.team === c.team) || (h && h.slam)) k.tell = 0; else { const end = k.tell <= 0, q = end ? 1 : 0.4; o.aim = { x: at.x * q, z: at.z * q }; if (end) { k.nerve = 0; o.btn = !c.was; } return o; }
  }
  c.tell = 0; k.t = (k.t || 0) - dt; const look = k.t <= 0; if (look) k.t = LOOK[S];
  if (c.slam) return o;
  if (h === c) { if (k.who !== undefined) forget(k, EYES); attack(m, c, k, dt, look); return o; }
  if (real(m)) { if (k.mode) forget(k, BALLS); if (k.who !== undefined && !(h && h.team !== c.team)) forget(k, EYES); }
  k.mode = ''; k.act = ''; if (!h) k.gone = 0; if (block(m, c, k, dt)) return o;
  if (h && h.team !== c.team) guard(m, c, k, h, dt, look); else if (h) open(m, c, k, h, look); else loose(m, c, k, look);
  return o;
}

// ── with the ball ──
function attack(m, c, k, dt, look) {
  const o = c.out, S = m.skill, H = HOOPS[c.team], D = flat(c.p, H), mate = m.cars.find((q) => q !== c && q.team === c.team);
  if (k.mode !== 'ball') { k.mode = 'ball'; k.act = ''; k.hot = 0; k.saw = 0; k.taste = m.rand() - 0.5; k.bend = 0; k.was = 0; look = true; }
  if (c.loading && k.act !== 'pass') k.act = 'shot';
  if (k.act === 'pass') { if (c.loading) return go(m, c, H.x, H.z); if (!c.was && c.throwT > 0.3) { o.btn = true; return go(m, c, H.x, H.z); } k.act = ''; }
  if (k.act === 'shot') return shoot(m, c, k, D, H, look);
  // a rival crouches or zips at you: it takes a moment to see it
  const foe = m.cars.find((e) => e.team !== c.team && (e.tell > 0 || e.zip > 0) && flat(e.p, c.p) < 22);
  if (!foe) k.saw = 0; else if (!k.saw) k.saw = m.rand() < NOTICE[S] ? REACT[S] : 9; else if (k.saw < 5 && k.saw > 0) { k.saw -= dt; if (k.saw <= 0) { k.saw = -1; look = true; } }
  if (look) plan(m, c, k, D, H, mate, k.saw < 0);
  if (k.act === 'shot') { o.btn = !c.was; k.let = SHOT.beat + (m.rand() + m.rand() + m.rand() + m.rand() - 2) * 1.73 * HAND[S] * (1 - TIDE.miss * tide(m, c)); k.away = 0; return shoot(m, c, k, D, H, true); }
  if (k.act === 'pass') { o.btn = !c.was; return go(m, c, H.x, H.z); }
  if (k.bend) push(m, c, cos(k.a), sin(k.a)); else { const q = kicker(c.p.x, c.p.z, c.a, sign(H.x), k.side); go(m, c, q.x, q.z); }
}
// The cross is running: drift out of trouble and let go on the beat
function shoot(m, c, k, D, H, look) {
  const o = c.out; if (!c.loading) { o.btn = !c.was; } else { if (!(k.let > 0)) k.let = SHOT.beat; const back = 2 * (SHOT.to - 1) / ((1 - SHOT.from) / SHOT.beat); o.btn = c.loadT < SHOT.tap + 0.02 || !(c.loadT >= k.let && (c.loadT < SHOT.beat + 0.5 || c.loadT >= k.let + back)); }
  if (look || k.away === undefined) { // stay behind the line for a three, away from whoever is close
    let x = H.x - c.p.x, z = H.z - c.p.z; const l = hypot(x, z) || 1, w = D > HOOP.three + 9 || D < HOOP.three ? (D < 10 ? 0 : 1) : -0.7; x = x / l * w; z = z / l * w;
    for (const e of m.cars) if (e.team !== c.team) { const d = flat(e.p, c.p); if (d < 20) { const q = (20 - d) / 8 / (d || 1); x += (c.p.x - e.p.x) * q; z += (c.p.z - e.p.z) * q; } } k.away = atan2(z, x);
  }
  push(m, c, cos(k.away), sin(k.away));
}
// Drive a second in your head: off to one side for a moment (bend), then round to the kicker on side `one`, with every rival coming at you.
// Lower is better: the seconds it takes, plus how close they get on the way
function run(m, c, one, bend, seen) {
  const S = m.skill, s = sign(HOOPS[c.team].x), dt = 0.1, top = CAR.carry * PUSH[S] * (m.hot === c.team ? HOT.speed : 1); const safe = guarded(c); let { x, z } = c.p, a = c.a, v = hypot(c.v.x, c.v.z), bad = 0, q = kicker(x, z, a, s, one); const way = atan2(q.z - z, q.x - x) + bend, foes = m.cars.filter((e) => e.team !== c.team).map((e) => ({ e, x: e.p.x, z: e.p.z }));
  for (let i = 1; i <= 10; i++) {
    const t = i * dt, w = wrap((bend && i < 4 ? way : atan2(q.z - z, q.x - x)) - a); a += clamp(w, -0.8, 0.8); v += clamp(top * clamp(1 - (abs(w) - 0.6) * 0.58, 0.3, 1) - v, -12, 12); x += cos(a) * v * dt; z += sin(a) * v * dt;
    const w2 = inside(x, z, 2); if (w2.x !== x || w2.z !== z) { bad += 0.06; ({ x, z } = w2); }
    for (const b of BUMPERS) { const X = x - b.x, Z = z - b.z, d = hypot(X, Z) || 1, R = b.r + CAR.radius + 0.6; if (d < R) { x = b.x + X / d * R; z = b.z + Z / d * R; v = min(v, 20); bad += 0.05; } } // slides along it
    for (const f of foes) {
      const e = f.e, on = seen && (e.tell > 0 || e.zip > 0); if (e.flop > t + 0.1) continue; let near;
      if (on && t < 0.5) { const A = e.zip > 0 ? e.zipA : e.a, L = clamp(t - (e.zip > 0 ? 0 : 0.08), 0, e.zip > 0 ? e.zip : ZIP.time) * ZIP.speed; f.x = e.p.x + cos(A) * L; f.z = e.p.z + sin(A) * L; near = L > 0 ? clamp((8.5 - hypot(x - f.x, z - f.z)) / 3, 0, 1) * 4 : 0; }
      else { const up = high(e) > 2 && t < 0.5, dx = x + cos(a) * v * 0.2 - f.x, dz = z + sin(a) * v * 0.2 - f.z, d = hypot(dx, dz) || 1, go = up ? 0 : min(d, 33 * dt); f.x += dx / d * go; f.z += dz / d * go; near = up ? 0 : clamp(1 - (d - 5) / 11, 0, 1) ** 2 * (e.rest > t + 0.1 ? 0.35 : 1); }
      if (high(e) < 2) { const X = x - f.x, Z = z - f.z, d = hypot(X, Z) || 1; if (d < 4) { x = f.x + X / d * 4; z = f.z + Z / d * 4; v = min(v, 14); } } // you can't drive through them
      if (safe < t) bad += near * CARE[S] * dt;
    }
    q = kicker(x, z, a, s, i < 4 ? one : 0); if (q.t < 0.08) return t + q.t + bad;
  }
  return q.t + 1 + bad;
}
function plan(m, c, k, D, H, mate, seen) {
  const S = m.skill, s = sign(H.x), foes = m.cars.filter((e) => e.team !== c.team), live = !m.practice && !m.overtime, T = m.clock, lead = m.score[c.team] - m.score[1 - c.team], kick = kicker(c.p.x, c.p.z, c.a, s), held = m.ball.holdT;
  // how good is a shot from here, and how likely are they to take the ball off you first?
  const three = D > HOOP.three + 1, sec = (SHOT.good[0] + (SHOT.good[1] - SHOT.good[0]) * clamp((D - 12) / 33, 0, 1)) * (m.hot === c.team ? HOT.window : 1), hit = tanh(max(sec, 1.5 / D) / HAND[S] * 0.83);
  let free = 1, near = 99, clear = 1; for (const e of foes) {
    const t = max(guarded(c), reach(e, c.p.x, c.p.z, 4.5) + 0.12); near = min(near, flat(e.p, c.p)); if (high(e) < 3) free *= 1 - 0.8 * clamp((SHOT.beat + 0.2 - t) / 0.35, 0, 1);
    const q = reach(e, kick.x, kick.z, 4) - kick.t + 0.35; clear *= clamp(0.72 + q * 0.5, 0.42, 0.97); // who is first to the kicker
  }
  const fly = SHOT.beat + SHOT.time + SHOT.timeFar * D, stop = blocked(m, c, fly, false), shot = (three ? 3 : 2) * hit * free * (1 - stop) + (1 - hit) * free * 0.35 - max(0, D - (real(m) ? HOOP.three + 3 : 28)) * 0.09, slam = 2 * RAMPY[S] * clear * (1 - blocked(m, c, kick.t + kick.f, true)) * (1 - 0.06 * (kick.t + kick.f - SLAM.time));
  let must = false; // the clock
  if (live && T < 2.6) { must = kick.t > T - 0.1 && T > 0.62 && T < 1.1; if (lead > 0 && T < 2.2) must = false; }
  // the last seconds count double: with a moment to go and nobody near, wait for it
  const hold = (live && S > 0 && !m.double && T > PACE.double && T < PACE.double + 2.2 && near > 11), early = hold && kick.t + kick.f < T - PACE.double, soon = hold && fly < T - PACE.double;
  if (mate && !(c.safe > 0.6) && held > 0.25) { // a team-mate in a better place?
    const f = 0.5 + flat(mate.p, c.p) / 75, { x: X, z: Z } = inside(mate.p.x + mate.v.x * f * 0.7, mate.p.z + mate.v.z * f * 0.7), q = kicker(X, Z, mate.a, s), dx = X - c.p.x, dz = Z - c.p.z, L = hypot(dx, dz) || 1; let lane = 1, better = 1;
    for (const e of foes) { const ex = e.p.x - c.p.x, ez = e.p.z - c.p.z, u = (ex * dx + ez * dz) / L; if (u > 0 && u < 7 && abs(ex * dz - ez * dx) / L < 4) lane *= 0.4; if (high(e) < 3) lane *= clamp(1 + reach(e, X, Z, 4.5) - f, 0.35, 1); // it can only be picked off right in front of you, or where it lands
      better *= q.t < 0.6 ? 0.92 : clamp(0.72 + (reach(e, q.x, q.z, 4) - f - q.t + 0.35 + m.rules.protect) * 0.5, 0.42, 0.97); }
    const gain = 2 * RAMPY[S] * better * lane * (1 - blocked(m, mate, f + q.t + q.f, true)) * (1 - 0.06 * (q.t + q.f - SLAM.time + f)) - max(shot, slam); if (L > 9 && L < 55 && mate.flop <= 0 && !mate.slam && gain > (near > 13 ? 0.2 : q.t < 0.6 && kick.t > 0.7 ? -0.4 : 0.02)) { k.act = 'pass'; return; }
  }
  const back = real(m) && stop < 0.3 && foes.some((e) => flat(e.p, H) < min(D - 4, HOOP.three)); // somebody is home and waiting at the rim, but can't block it: pull up sooner
  const eager = k.taste * 0.9 + min(0.5, held * 0.05) + (back ? 0.3 : 0), bar = max(slam, 0.7 - held * 0.08); // the longer they have had it, the less picky
  if (must || (!soon && kick.t > 0.3 && shot + eager > bar + 0.12 && !(live && lead > 0 && T < 4 && !must))) { k.act = 'shot'; return; }
  // which way now? Straight for either kicker, or round somebody first
  k.side = kick.r.k; k.bend = 0; if (kick.t < 0.26 && !seen && !early) return; // up you go
  if (early || (live && lead > 0 && T < 5)) { let far = -9; for (let i = 0; i < 12; i++) { const a = i * PI / 6, x = c.p.x + cos(a) * 9, z = c.p.z + sin(a) * 9; let v = -abs(x) / BOX.halfL * 1.37 - abs(z) / BOX.halfW * 1.39 + cos(a - c.a) * 0.15; for (const e of foes) v += min(1, hypot(x - e.p.x, z - e.p.z) / 20) * 2; if (v > far) { far = v; k.a = a; } } k.bend = 1; return; } // keep it away from them
  // running away only puts it off, and running away for ever is no plan at all
  let best = 1e9; for (const one of [1, -1]) for (const bend of S ? BENDS : BENDS.slice(0, 5)) { const v = run(m, c, one, bend, seen) - (one === k.was && !seen ? 0.12 : 0) + abs(bend) * 0.05 + (abs(bend) > 2 && !seen ? 0.25 + held * 0.15 : 0); if (v < best) { best = v; k.side = one; k.bend = bend; } }
  k.was = k.side; if (k.bend) { const q = kicker(c.p.x, c.p.z, c.a, s, k.side); k.a = wrap(atan2(q.z - c.p.z, q.x - c.p.x) + k.bend); }
}

// ── against the ball ──
// The carrier as this driver sees them: a change of direction takes a moment to sink in, and until then they are where they would have been
const drives = (h, s) => RAMPS.some((r) => r.s === s && off(atan2(h.v.z, h.v.x), r.x - h.p.x, r.z - h.p.z) < 0.35); // heading for a kicker on side s
function eyes(m, c, k, h, dt, s) {
  if (k.who !== h.id) { k.who = h.id; k.sx = h.p.x; k.sz = h.p.z; k.su = h.v.x; k.sw = h.v.z; k.late = 0; k.wait = SEES[m.skill]; }
  k.sx += k.su * dt; k.sz += k.sw * dt; const cut = hypot(h.v.x - k.su, h.v.z - k.sw) > 9 || hypot(h.p.x - k.sx, h.p.z - k.sz) > 4;
  if (!cut) { const q = min(1, 4 * dt); k.late = 0; k.sx += (h.p.x - k.sx) * q; k.sz += (h.p.z - k.sz) * q; k.su += (h.v.x - k.su) * q; k.sw += (h.v.z - k.sw) * q; }
  else if ((k.late += dt) >= k.wait * (drives(h, s) ? 0.4 : 1)) { // a drive at the hoop is no surprise
    k.late = 0; k.wait = SEES[m.skill] * (0.67 + m.rand() * 0.66); k.sx = h.p.x; k.sz = h.p.z; k.su = h.v.x; k.sw = h.v.z; }
  const { x, z } = inside(k.sx, k.sz, 2); return { id: h.id, team: h.team, p: { x, y: h.p.y, z }, v: { x: k.su, y: 0, z: k.sw }, a: hypot(k.su, k.sw) > 4 ? atan2(k.sw, k.su) : h.a, loading: h.loading, slam: h.slam, safe: h.safe };
}
// Stay in front of them with some room, or get home if they are past. True: beaten by so much that a zip at them is a waste of time
function follow(m, c, k, h, own, way, look) {
  const X = way.x * 0.6 + own.x * 0.4 - h.p.x, Z = way.z * 0.6 + own.z * 0.4 - h.p.z, l = hypot(X, Z) || 1, g = way.r, d = flat(c.p, h.p);
  const under = { x: (g.x + g.dx * g.len + own.x) / 2, z: (g.z + g.dz * g.len + own.z) / 2 }; // where the slam will come over
  if (h.slam || (flat(c.p, under) > flat(h.p, under) - 1 && !h.loading)) {
    k.rush = 1; if (d < 9 && !h.slam) { go(m, c, h.p.x + h.v.x * 0.25, h.p.z + h.v.z * 0.25); return false; } // only just past: chase them down
    if (m.rules.vault && !h.slam && climb(m, c, h, own, way.t + way.f)) return true; // up the other ramp, to meet the slam
    go(m, c, under.x, under.z, 1); dash(m, c, k, flat(under, c.p), look); return true;
  }
  if (d > 11) { go(m, c, k.x, k.z, 1); dash(m, c, k, d < 26 && !k.gone ? 0 : hypot(k.x - c.p.x, k.z - c.p.z), look); return false; }
  const R = min(h.loading ? 4.5 : ROOM[m.skill], l); go(m, c, h.p.x + h.v.x * 0.2 + X / l * R, h.p.z + h.v.z * 0.2 + Z / l * R, 1.5); return false;
}
function guard(m, c, k, h, dt, look) {
  const S = m.skill, own = HOOPS[1 - c.team], s = sign(own.x), seen = real(m); if (seen) h = eyes(m, c, k, h, dt, s);
  const d = flat(c.p, h.p), way = kicker(h.p.x, h.p.z, hypot(h.v.x, h.v.z) > 4 ? atan2(h.v.z, h.v.x) : h.a, s);
  if (c.zip > 0) return; // on the way, and straight
  if (look || k.x === undefined) {
    const p = cutOff(c, h, way); k.first = 1; k.gone = +(p.t >= 9); for (const q of m.cars) if (q !== c && q.team === c.team) { const e = cutOff(q, h, way); if (e.t < 9) k.gone = 0; if (e.t < p.t - (k.first ? 0 : 0.15) || (e.t === p.t && q.id < c.id)) k.first = 0; }
    if (k.first) { if (p.t < 9) { k.x = h.p.x + (p.x - h.p.x) * CUT[S]; k.z = h.p.z + (p.z - h.p.z) * CUT[S]; } else { k.x = p.x; k.z = p.z; } }
    else { const e = m.cars.find((q) => q.team !== c.team && q.id !== h.id), t = e && flat(e.p, own) < 48 ? e.p : kicker(h.p.x, h.p.z, h.a, s, -way.r.k); k.x = t.x + (own.x - t.x) * 0.35; k.z = t.z + (own.z - t.z) * 0.35; } // somebody else has the ball carrier: watch the other one
  }
  if (!k.first) { go(m, c, k.x, k.z, 2); return; }
  if (seen) { if (follow(m, c, k, h, own, way, look)) { k.nerve = 0; return; } } else if (d < 11 && !h.slam) go(m, c, h.p.x + h.v.x * 0.22 * CUT[S], h.p.z + h.v.z * 0.22 * CUT[S]); else { go(m, c, k.x, k.z, 1); dash(m, c, k, d < 26 ? 0 : hypot(k.x - c.p.x, k.z - c.p.z), look); }
  // would a zip land? Their place after the crouch, then who meets whom
  if (d > 26 || h.slam || c.rest > 0 || high(c) > 0.5 || abs(c.p.y - h.p.y) > 3) { k.nerve = max(0, (k.nerve || 0) - dt); return; }
  k.nerve = (k.nerve || 0) + dt * (h.loading ? 1.6 : 1); const T = ZIP.tell, L = LEAD[S], x = h.p.x + h.v.x * T * L - c.p.x, z = h.p.z + h.v.z * T * L - c.p.z, l = hypot(x, z) || 1, q0 = max(0, 1 - 4.5 / l), X = x * q0, Z = z * q0, vx = h.v.x * L, vz = h.v.z * L; let t = 0; for (let i = 0; i < 4; i++) t = max(0, (hypot(X + vx * t, Z + vz * t) - 3.6) / ZIP.speed);
  const need = (seen ? POISE : NOSE)[S] * (m.rules.vault && m.size > 1 ? DUO[S] : 1) * (1 - TIDE.nose * tide(m, c)); if (t > ZIP.time - 0.03 || h.safe > T + t || k.nerve < need + (t < FROM[S] && !h.loading ? STUCK[S] * (seen ? 0.3 : 1) : 0) || off(c.a, x + vx * t, z + vz * t) > 1.2 || c.was || !clear(c, x + vx * t, z + vz * t, l)) return;
  const q = hypot(x + vx * t, z + vz * t) || 1; k.tell = T; k.at = { x: (x + vx * t) / q, z: (z + vz * t) / q };
}

// ── a team-mate has it: be somewhere useful ──
function open(m, c, k, h, look) {
  if (look || k.x === undefined) {
    const g = HOOPS[c.team], foes = m.cars.filter((e) => e.team !== c.team), side = wide(g, h.p) > 0 ? -1 : 1; let best = -99;
    const try1 = (at, more) => { const { x, z } = inside(at.x, at.z); let v = more + min(14, hypot(x - h.p.x, z - h.p.z)) * 1.2 - hypot(x - c.p.x, z - c.p.z) * 0.25; for (const e of foes) v += min(18, hypot(x - e.p.x, z - e.p.z)) * 0.5; if (k.x === x && k.z === z) v += 3; if (v > best) { best = v; k.nx = x; k.nz = z; } };
    for (const r of RAMPS) if (r.s === sign(g.x)) try1({ x: r.x - r.dx * 8, z: r.z - r.dz * 8 }, r.k === side ? 9 : 0); // in front of a kicker, the one on the other side if they can
    try1(spot(g, 32, 14 * side), 0); try1(spot(g, 12, 21 * side), 0); try1(spot(g, 32, -14 * side), 0); try1(spot(g, 5, 14 * side), 0);
    k.x = k.nx; k.z = k.nz; delete k.nx; delete k.nz;
  }
  go(m, c, k.x, k.z, 1.5);
}

// ── nobody has it ──
function loose(m, c, k, look) {
  const b = m.ball, S = m.skill, goal = HOOPS[c.team], own = HOOPS[1 - c.team], other = m.cars.find((q) => q !== c && q.team === c.team);
  if (m.phase === 'goal' && m.conceded === c.team) { // they scored. The net throws it to whoever is nearest: the others run
    const last = !other || flat(c.p, own) <= flat(other.p, own), at = mid(goal, last && other ? min(RUN[S], -8) : RUN[S], other ? (c.slot ? 14 : -14) : across(goal, c.p) > 0 ? 12 : -12); go(m, c, at.x, at.z, 2); return;
  }
  const lost = b.give === 1 - c.team || m.phase === 'goal' || (S > 0 && b.shot && b.shot.by.team === c.team && b.shot.grade > 0 && !b.shot.touched); // it is theirs next, or it is going in and everyone can see it
  if (lost) { // get home, between them and the kickers
    if (real(m)) k.rush = 1;
    const e = b.to && b.to.team !== c.team && b.give >= 0 ? b.to : m.cars.filter((q) => q.team !== c.team).sort((p, q) => flat(p.p, own) - flat(q.p, own) || p.id - q.id)[0], lone = !other || flat(c.p, own) <= flat(other.p, own), at = mid(goal, hypot(own.x, own.z) * (lone ? -0.42 : -0.06), (e ? across(goal, e.p) : 0) * 0.5); go(m, c, at.x, at.z, 2); dash(m, c, k, flat(c.p, at), look); return;
  }
  if (look || k.x === undefined) {
    let mine = 9, at = m.path[m.path.length - 1] || b.p; const when = (e) => { for (const q of m.path) if (q.y - ground(q.x, q.z) < 5.5 && reach(e, q.x, q.z, 3.5) <= q.t) return q; return null; }, p = when(c); if (p) { at = p; mine = p.t; }
    k.first = 1; let foe = 9; for (const q of m.cars) if (q !== c && q.noCatch < 0.3) { const e = when(q); if (!e) continue; if (q.team === c.team) { const t = e.t + idle(q, e); if (t < mine - 0.01 || (t <= mine + 0.01 && (q.human || q.id < c.id))) k.first = 0; } else foe = min(foe, e.t); }
    if (k.first && !(foe < mine - 0.3 && b.give !== c.team)) { k.x = at.x; k.z = at.z; } else if (k.first) { k.x = at.x + (own.x - at.x) * 0.3; k.z = at.z + (own.z - at.z) * 0.3; k.first = 0; } // they get there first: be in the way instead
    else { const q = mid(own, 0, across(own, at) > 0 ? -9 : 9); k.x = own.x * 0.3 + at.x * 0.4 + q.x; k.z = own.z * 0.3 + (own.z ? at.z * 0.4 : 0) + q.z; }
  }
  const d = go(m, c, k.x, k.z, k.first ? 0 : 2); if (k.first && !b.shot) dash(m, c, k, d + 6, look);
}

// ── blocks ──
// Each time a rival tries for the hoop they decide once whether to go for it, and how sharp they will be.
function block(m, c, k, dt) {
  const R = m.rules, b = m.ball, h = b.holder, S = m.skill; if (!R.hook && !R.vault) return false;
  if (k.tried !== m.tries) { k.tried = m.tries; k.will = m.rand() < (1 - (1 - BLOCK[R.hook ? 'hook' : 'vault'][S]) ** (1 / m.size)) * (1 + TIDE.nose * tide(m, c)) ? 1 : 0; if (c.vault) k.will = 1; k.slow = m.rand() * LATE[S]; k.see = k.gone ? 0 : REACT[S]; }
  if ((S || m.size < 2) && k.gone && h && h.team !== c.team && !h.slam && !h.loading && c.reel <= 0 && !c.vault) { // nobody can cut them off any more: be up there, or under there, when the slam comes
    const q = kicker(h.p.x, h.p.z, h.a, sign(HOOPS[c.team].x) * -1), r = q.r; if (q.t < 1.2) { k.rush = 1; if (R.vault) return climb(m, c, h, HOOPS[1 - c.team], q.t + q.f); go(m, c, r.x + r.dx * (r.len + 6), r.z + r.dz * (r.len + 6), 2); return true; }
  }
  if (!k.will && !c.vault) return false;
  if (k.will && m.inReach(c) && m.stretch(c, 0.08) < 0.92) { if ((k.slow -= dt) <= 0 && !c.was) { c.out.btn = true; k.will = c.vault ? 1 : 0; } }
  const foe = h && h.team !== c.team ? h : b.shot && b.shot.by.team !== c.team ? b.shot.by : null; if (c.vault) { const n = 0.2; go(m, c, b.p.x + (h ? 0 : b.v.x * n), b.p.z + (h ? 0 : b.v.z * n), 2); return true; } // up there: drift to the ball
  if (!foe || !(foe.loading || foe.slam || b.shot) || (foe.loading && foe.loadT > SHOT.beat + 0.3)) return false; // still holding it? Then it is a bluff: go and take it
  if ((k.see -= dt) > 0) return false;
  const own = HOOPS[1 - c.team], shot = b.shot, far = flat(foe.p, own), fly = SHOT.time + SHOT.timeFar * far; if (!shot && !foe.slam && flat(c.p, foe.p) < 11) return false; // close enough to take it off them
  return R.hook ? under(m, c, k, foe, own) : climb(m, c, foe, own, foe.slam ? (1 - foe.slam.t) * SLAM.time * foe.slam.k : shot ? (b.v.y + sqrt(max(0, b.v.y * b.v.y + 2 * GRAVITY * (b.p.y - HOOP.y)))) / GRAVITY : max(0, SHOT.beat - foe.loadT) + fly);
}
function climb(m, c, foe, own, eta) { // up the ramp that gets you to the rim with the ball. eta = when that is
  const q = kicker(c.p.x, c.p.z, c.a, sign(own.x)), r = q.r, spare = eta - 0.05 - gap(r, own) / 25 - q.t, { u, w } = onRamp(r, c.p.x, c.p.z), on = u > -8 && u < r.len && abs(w) < r.hw - 0.1; if (spare < -0.35) return false;
  if (!on) go(m, c, r.x - r.dx * 5, r.z - r.dz * 5); else if (spare > 0.1 && u < 0.5) go(m, c, r.x - r.dx * 5, r.z - r.dz * 5, 1.2); else push(m, c, r.dx, r.dz);
  return true;
}
function under(m, c, k, foe, own) { // the first spot below the ball's flight you can make in time
  if (c.reel > 0) return false; const b = m.ball; if (foe.slam) { k.rush = 1; go(m, c, foe.slam.tx, foe.slam.tz, 1.5); return true; }
  if (!b.shot) { go(m, c, (foe.p.x + own.x) / 2, (foe.p.z + own.z) / 2, 2); return true; }
  for (let t = 0.05; t < 1.6; t += 0.1) { const y = b.p.y + b.v.y * t - GRAVITY * t * t / 2, x = b.p.x + b.v.x * t, z = b.p.z + b.v.z * t; if (y < HOOP.y && b.v.y - GRAVITY * t < 0) break; const d = hypot(x - c.p.x, z - c.p.z); if (off(c.a, x - c.p.x, z - c.p.z) * 0.1 + max(0, d - 3) / 34 < t) { go(m, c, x, z, 1); return true; } }
  return false;
}
