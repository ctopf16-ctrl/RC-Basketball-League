// Computer drivers. Same controls you have: a direction and one button.
import { BOX, HOOP, CAR, SHOT, ZIP, SLAM as LEAP, GRAVITY } from './config.js';
import { STEP, HOOPS, RAMPS, BUMPERS, flat, wrap, clamp, inside, ground, onRamp, laid } from './sim.js';
const { abs, cos, sin, atan2, hypot, max, min, sign, PI } = Math;
//             easy  fair  tough
const PUSH = [0.75, 0.89, 1];    // how much of the stick they use
const MISS = [1.35, 1.1, 0.95];  // spread of their timing, in window widths
const NOSE = [1.2, 0.8, 0.5];    // seconds beside a carrier before they zip at them
const SOON = [0.196, 0.296, 0.396]; // seconds of safety left when a carrier starts to dodge, pass or shoot. Between two steps of the game, so online both sides make up their minds on the same one
const DASH = [0.15, 0.5, 0.9];     // how often they zip just to get somewhere
const SLAM = [0.2, 0.4, 0.5];    // how often they pick the kicker
const DODGE = [0.15, 0.4, 0.8];  // chance to swerve when someone zips at them
const LEAD = [0.1, 0.55, 0.75];  // how far ahead of a carrier they aim

const BLOCK = { vault: [0.25, 0.42, 0.6], hook: [0.16, 0.3, 0.46] }; // chance they go for a block at all, once for each try at the hoop
const LATE = [0.4, 0.24, 0.12];  // at most this many seconds slow on the button

// Keeps games close: a side that is behind drives, aims and hunts a little sharper, a side that is ahead a little softer.
export const TIDE = { points: 10, push: 0.07, miss: 0.25, nose: 0.4 }; // how far behind for the full effect, and how much it changes each
const tide = (m, c) => m.practice ? 0 : clamp((m.score[1 - c.team] - m.score[c.team]) / TIDE.points, -1, 1);

// Seen from a hoop: how far out in front of it, and how far to one side
const spot = (h, out, side) => ({ x: h.x - h.nx * out + h.tx * side, z: h.z - h.nz * out + h.tz * side }), wide = (h, p) => (p.x - h.x) * h.tx + (p.z - h.z) * h.tz, beside = (h, p) => p.x * h.tx + p.z * h.tz; // beside: the same, from the middle of the court
// The way round what stands between here and there. A bumper: just past the side of it you would pass anyway. A ramp you would run into from the side or from behind: by its nearest corner. Gives back where to steer for instead
function round(c, x, z) {
  const px = c.p.x, pz = c.p.z, D = hypot(x - px, z - pz) || 1, ux = (x - px) / D, uz = (z - pz) / D; if (c.p.y > 2.5) return null; let best = null, soon = min(D + 2, 17);
  for (const r of RAMPS) {
    const a = onRamp(r, px, pz), b = onRamp(r, x, z), du = b.u - a.u, dw = b.w - a.w, H = r.hw + 2, end = r.len + 2, up = min(r.len, 0.9 / r.slope) - 1; if (a.u > 0 && a.u < r.len && abs(a.w) < r.hw) continue; // on it already
    if (a.u <= up && du > 0 && abs(a.w + dw * (up - a.u) / du) < r.hw) continue; // straight up it is a fine way over
    let t0 = 0, t1 = 1; for (const [p, d, lo, hi] of [[a.u, du, up, end], [a.w, dw, -H, H]]) { if (abs(d) < 1e-6) { if (p <= lo || p >= hi) t1 = -1; continue; } const q = (lo - p) / d, v = (hi - p) / d; t0 = max(t0, min(q, v)); t1 = min(t1, max(q, v)); } if (t0 >= t1 || t0 * D > soon || t1 * D < 0.3) continue;
    let least = 1e9, to = null; for (const u of [up - 1, end + 0.9]) for (const w of [-H - 0.9, H + 0.9]) { if (a.u > up && a.u < end && sign(w) !== sign(a.w)) continue; if (abs(a.w) < H && (a.u >= end) !== (u > end)) continue; const l = hypot(u - a.u, w - a.w) + hypot(u - b.u, w - b.w); if (l < least) { least = l; to = { x: r.x + r.dx * u - r.dz * w, z: r.z + r.dz * u + r.dx * w }; } }
    if (to && hypot(to.x - px, to.z - pz) > 2.2) { soon = t0 * D; best = to; }
  }
  const want = best || { x, z }; let a = atan2(want.z - pz, want.x - px), hit = false;
  for (const b of BUMPERS) { const X = b.x - px, Z = b.z - pz, d = hypot(X, Z), R = b.r + CAR.radius + 1.2; if (d > min(D, 20) + R) continue; const at = atan2(Z, X), off = wrap(a - at), half = d > R ? Math.asin(R / d) : PI / 2 + (R - d) * 0.4; if (abs(off) >= half) continue; a = at + (off < 0 ? -half : half); hit = true; }
  return hit ? { x: px + cos(a) * 9, z: pz + sin(a) * 9 } : best;
}
// a zip can't be steered round a bumper, so not at one
const clear = (c, x, z) => { const d = hypot(x, z) || 1, l = min(d, 17); return !BUMPERS.some((b) => { const X = b.x - c.p.x, Z = b.z - c.p.z, along = (X * x + Z * z) / d; return along > 0 && along < l + 2 && abs(X * z - Z * x) / d < b.r + CAR.radius; }); };
// wedged in between a ramp and something else: back out at a slant for a moment
function loose(c, aim) {
  const k = c.bot; if (k.back > 0) { k.back -= STEP; const x = aim.x, z = aim.z, a = 2.3 * k.turn; aim.x = x * cos(a) - z * sin(a); aim.z = x * sin(a) + z * cos(a); return; }
  k.still = hypot(c.v.x, c.v.z) < 3 && c.flop <= 0 ? (k.still || 0) + STEP : 0; if (k.still > 0.35) { k.still = 0; k.back = 0.4; k.turn = k.turn > 0 ? -1 : 1; }
}
function go(m, c, x, z, stop = 0) {
  const o = c.out; ({ x, z } = inside(x, z));
  let dx = x - c.p.x, dz = z - c.p.z; const D = hypot(dx, dz); if (D <= stop || D < 0.5) return D;
  if (laid() !== 'home') { const q = round(c, x, z); if (q) { dx = q.x - c.p.x; dz = q.z - c.p.z; } }
  else for (const r of RAMPS) { // go round the back of a kicker, not into it
    const X = c.p.x - r.x, Z = c.p.z - r.z, u = X * r.dx + Z * r.dz, w = -X * r.dz + Z * r.dx, along = (dx * r.dx + dz * r.dz) / D, tu = u + dx * r.dx + dz * r.dz;
    if (c.p.y < 0.5 && abs(w) < r.hw + 2 && u > r.len && u < r.len + 5 && along < -0.3 && tu < r.len) { const s = sign(w) || 1; dx = -r.dz * s * D; dz = r.dx * s * D; break; }
  }
  const l = hypot(dx, dz) || 1, k = min(1, PUSH[m.skill] * (1 + TIDE.push * tide(m, c))); o.aim = { x: dx / l * k, z: dz / l * k }; if (laid() !== 'home') loose(c, o.aim); return D;
}
// Blocks. Each time a rival tries for the hoop they decide once whether to go for it, and how sharp they will be.
function block(m, c, k, dt) {
  const R = m.rules, b = m.ball, h = b.holder, S = m.skill; if (!R.hook && !R.vault) return false;
  if (k.tried !== m.tries) { k.tried = m.tries; k.will = m.rand() < (1 - (1 - BLOCK[R.hook ? 'hook' : 'vault'][S]) ** (1 / m.size)) * (1 + TIDE.nose * tide(m, c)); k.slow = m.rand() * LATE[S]; k.run = 0; }
  if (!k.will) return false;
  if (m.inReach(c) && m.stretch(c) < 0.9) { if ((k.slow -= dt) <= 0 && !c.was) { c.out.btn = true; k.will = c.vault; } }
  if (!R.vault) return false;
  if (c.vault) { const t = b.p; go(m, c, t.x, t.z, 2); return true; } // up there: drift to the ball
  const foe = h && h.team !== c.team ? h : b.shot && b.shot.by.team !== c.team ? b.shot.by : null; if (!foe || !(foe.loading || foe.slam || b.shot)) return false;
  const own = HOOPS[1 - c.team], shot = b.shot, far = flat(foe.p, own), fly = SHOT.time + SHOT.timeFar * far; if (!shot && !foe.slam && flat(c.p, foe.p) < 9) return false; // close enough to take it off them
  // seconds until the ball is at the rim
  const eta = foe.slam ? (1 - foe.slam.t) * LEAP.time * foe.slam.k : shot ? (b.v.y + Math.sqrt(max(0, b.v.y * b.v.y + 2 * GRAVITY * (b.p.y - HOOP.y)))) / GRAVITY : max(0, SHOT.beat - foe.loadT) + fly;
  let best = null, soon = 9; for (const r of RAMPS) if (r.s === sign(own.x)) {
    const X = c.p.x - r.x, Z = c.p.z - r.z, u = X * r.dx + Z * r.dz, w = abs(-X * r.dz + Z * r.dx), on = u > -7 && u < r.len && w < 3, t = on ? (r.len - u) / 30 : flat(c.p, { x: r.x - r.dx * 5, z: r.z - r.dz * 5 }) / (31 * PUSH[S]) + 0.5; if (t < soon) { soon = t; best = [r, on, u]; }
  }
  const hang = 0.55, spare = eta - hang - soon; if (!best || spare < -0.35) return false; const [r, on, u] = best;
  if (!on) go(m, c, r.x - r.dx * 5, r.z - r.dz * 5); else if (spare > 0.12 && u < 0) go(m, c, r.x - r.dx * 4, r.z - r.dz * 4, 1.5); else go(m, c, r.x + r.dx * (r.len + 3), r.z + r.dz * (r.len + 3));
  return true;
}
const strike = (c, k, p) => { if (!c.was && c.rest <= 0 && !(k.tell > 0) && clear(c, p.x - c.p.x, p.z - c.p.z)) { k.tell = ZIP.tell; k.at = { x: p.x - c.p.x, z: p.z - c.p.z }; } }; // crouch, then go where they were
const tap = (c, k) => { if (!c.was && c.rest <= 0) { c.out.btn = true; k.nerve = 0; } };
export function think(m, c, dt) {
  const k = c.bot, o = c.out, b = m.ball, S = m.skill, h = b.holder; o.aim = null; o.btn = false;
  if (k.tell > 0) { const l = hypot(k.at.x, k.at.z) || 1; c.tell = 1; k.tell -= dt; if (h && h.team === c.team) k.tell = 0; else { o.aim = { x: k.at.x / l * 0.4, z: k.at.z / l * 0.4 }; if (k.tell <= 0) { o.aim = { x: k.at.x / l, z: k.at.z / l }; k.nerve = 0; if (flat(c.p, b.p) < 19) o.btn = true; } return o; } } c.tell = 0;
  const goal = HOOPS[c.team], own = HOOPS[1 - c.team], D = flat(c.p, goal), side = sign(goal.x);
  if (h === c) {
    if (k.mode !== 'ball') { k.mode = 'ball'; const three = m.rand() < 0.3; k.lane = wide(goal, c.p) > 0 ? 1 : -1; if (m.rand() < 0.3) k.lane *= -1; k.slam = m.rand() < SLAM[S]; k.up = RAMPS.reduce((q, r, i) => { const d = r.s !== side ? 1e9 : flat(c.p, r) + (r.k === k.lane ? 0 : 1e3); return d < q[0] ? [d, i] : q; }, [1e9, -1])[1]; k.range = three ? HOOP.three + 2 + m.rand() * 4 : 11 + m.rand() * 11; k.err = (m.rand() + m.rand() + m.rand() + m.rand() - 2) * 1.73 * MISS[S] * (1 - TIDE.miss * tide(m, c)); k.t0 = m.time; k.fire = false; k.wide = m.rand() * 9; k.passed = false; }
    const rival = m.cars.reduce((q, e) => e.team !== c.team && (!q || flat(e.p, c.p) < flat(q.p, c.p)) ? e : q, null), near = rival ? flat(rival.p, c.p) : 99;
    if (k.fire) { // drift toward the hoop and let go on the beat
      if (D > 9) go(m, c, goal.x, goal.z); const l = m.lob(c); o.btn = !(c.loading && c.loadT > SHOT.tap + 0.04 && (l.err >= k.err * l.good || (c.loadT > SHOT.beat * 2.4 && laid() !== 'home'))); if (!c.loading && c.was) o.btn = false; return o;
    }
    if (rival && rival.zip > 0 && near < 17 && c.safe < SOON[0]) { if (!k.saw) { k.saw = true; k.dodge = m.rand() < DODGE[S] ? 0.35 : 0; const a = rival.zipA; k.way = (c.p.x - rival.p.x) * -sin(a) + (c.p.z - rival.p.z) * cos(a) > 0 ? 1 : -1; k.zx = -sin(a) * k.way; k.zz = cos(a) * k.way; } } else k.saw = false;
    if (k.dodge > 0) { k.dodge -= dt; go(m, c, c.p.x + k.zx * 12, c.p.z + k.zz * 12); return o; }
    const mate = m.cars.find(q => q !== c && q.team === c.team);
    if (mate && !k.passed && near < 9 && c.safe < SOON[1] && flat(mate.p, goal) < D - 4) { k.passed = true; if (m.rand() < 0.55) { o.btn = !c.was; go(m, c, goal.x, goal.z); return o; } }
    const late = m.time - k.t0 > 4.5 * BOX.halfL / 41 || (m.clock < 2 && !m.overtime && !m.practice);
    if (k.slam && !late) {
      const r = RAMPS[k.up], X = c.p.x - r.x, Z = c.p.z - r.z, u = X * r.dx + Z * r.dz, w = -X * r.dz + Z * r.dx;
      if (u > -2 && !(abs(w) < r.hw && c.p.y > 0.1)) { if (u > 1) k.slam = false; else go(m, c, r.x - r.dx * 7, r.z - r.dz * 7); }
      else if (abs(w) < 3.5 || u > -2) go(m, c, r.x + r.dx * r.len, r.z + r.dz * r.len); else go(m, c, r.x - r.dx * 6, r.z - r.dz * 6);
      return o;
    }
    if (D < k.range || (late && D < 48) || (near < 8 && D < 26 && c.safe < SOON[2])) { k.fire = true; o.btn = !c.was; go(m, c, goal.x, goal.z); return o; }
    let { x: tx, z: tz } = spot(goal, 8, clamp(k.lane * k.wide * min(1, D / 30), -20, 20)); const mid = beside(goal, c.p), edge = goal.wide;
    if (rival && near < 19) { // swing round whoever is in the way
      const dx = tx - c.p.x, dz = tz - c.p.z, l = hypot(dx, dz) || 1, ox = rival.p.x - c.p.x, oz = rival.p.z - c.p.z, ahead = (ox * dx + oz * dz) / l, across = (oz * dx - ox * dz) / l;
      if (ahead > -2 && abs(across) < 9) { if (!k.round) k.round = mid > edge - 11 ? -1 : mid < 11 - edge ? 1 : (across > 0 ? -1 : 1) * sign(dx * goal.tz - dz * goal.tx || 1); const q = [0.35, 0.8, 1.1][S]; tx = c.p.x + (dx / l) * 10 + goal.tx * k.round * 11 * q; tz = c.p.z + (dz / l) * 10 + goal.tz * k.round * 11 * q; const to = tx * goal.tx + tz * goal.tz; if (abs(to) > edge - 3) k.round = -sign(to); }
    } else k.round = 0;
    go(m, c, tx, tz); return o;
  }
  k.mode = ''; if (block(m, c, k, dt)) return o;
  const mates = m.cars.filter(q => q.team === c.team), face = (x, z) => abs(wrap(atan2(z - c.p.z, x - c.p.x) - c.a));
  if (h && h.team !== c.team) {
    const d = flat(c.p, h.p), first = mates.every(q => q === c || flat(q.p, h.p) >= d);
    if (first) {
      const t = clamp(d / 45, 0, 0.6) * LEAD[S], cut = d > 9 ? LEAD[S] * 0.3 : 0; go(m, c, h.p.x + h.v.x * t + (own.x - h.p.x) * cut, h.p.z + h.v.z * t + (own.z - h.p.z) * cut);
      if (d < 15) { k.nerve = (k.nerve || 0) + dt; if (k.nerve > NOSE[S] * (1 - TIDE.nose * tide(m, c)) * (0.7 + (c.id % 2) * 0.2) && h.safe <= 0 && !h.slam && face(h.p.x, h.p.z) < 0.7) strike(c, k, h.p); } else { k.nerve = max(0, (k.nerve || 0) - dt); dash(m, c, k, d, dt); }
    } else go(m, c, own.x + (h.p.x - own.x) * 0.35, own.z + (h.p.z - own.z) * 0.35, 2);
    return o;
  }
  if (h) { const q = spot(goal, 15 + sin(m.time * 0.9 + c.id) * 6, (wide(goal, h.p) > 0 ? -1 : 1) * (11 + sin(m.time * 1.3) * 5)); go(m, c, q.x, q.z, 1); return o; } // our ball: get open
  if (b.give === 1 - c.team || m.phase === 'goal' && m.conceded !== c.team) { go(m, c, own.x * (0.25 + S * 0.12) + c.slot * 4, own.z * (0.25 + S * 0.12) + (c.slot ? 9 : b.p.z * 0.3), 2); return o; } // they get the ball back: drop in and defend
  const meet = m.path.find(q => q.y - ground(q.x, q.z) < 5 && flat(c.p, q) / (32 * PUSH[S]) < q.t) || m.path[m.path.length - 1] || b.p, d = flat(c.p, meet);
  if (mates.every(q => q === c || flat(q.p, meet) >= d)) { go(m, c, meet.x, meet.z); if (!b.shot && d > 6) dash(m, c, k, d + 8, dt); } else go(m, c, own.x * 0.3 + meet.x * 0.4, own.z * 0.3 + (meet.z > 0 ? -9 : 9), 2);
  return o;
}
function dash(m, c, k, d, dt) { // zip to cover ground
  if (d < 15 || !c.out.aim || abs(wrap(atan2(c.out.aim.z, c.out.aim.x) - c.a)) > 0.3) return; k.urge = (k.urge || 0) - dt; if (k.urge <= 0) { k.urge = 0.3; if (m.rand() < DASH[m.skill] * 0.6 && clear(c, c.out.aim.x * 17, c.out.aim.z * 17)) tap(c, k); }
}
