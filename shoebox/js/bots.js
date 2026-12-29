// Computer drivers. Same controls you have: a direction and one button.
import { BOX, HOOP, RAMP, SHOT, ZIP, SLAM as LEAP, GRAVITY } from './config.js';
import { HOOPS, RAMPS, flat, wrap, clamp } from './sim.js';
const { abs, cos, sin, atan2, hypot, max, min, sign } = Math;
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

function go(m, c, x, z, stop = 0) {
  const o = c.out; x = clamp(x, 3 - BOX.halfL, BOX.halfL - 3); z = clamp(z, 3 - BOX.halfW, BOX.halfW - 3);
  let dx = x - c.p.x, dz = z - c.p.z; const D = hypot(dx, dz); if (D <= stop || D < 0.5) return D;
  for (const r of RAMPS) { // go round the back of a kicker, not into it
    const X = c.p.x - r.x, Z = c.p.z - r.z, u = X * r.dx + Z * r.dz, w = -X * r.dz + Z * r.dx, along = (dx * r.dx + dz * r.dz) / D, tu = u + dx * r.dx + dz * r.dz;
    if (c.p.y < 0.5 && abs(w) < RAMP.wid / 2 + 2 && u > RAMP.len && u < RAMP.len + 5 && along < -0.3 && tu < RAMP.len) { const s = sign(w) || 1; dx = -r.dz * s * D; dz = r.dx * s * D; break; }
  }
  const l = hypot(dx, dz) || 1, k = min(1, PUSH[m.skill] * (1 + TIDE.push * tide(m, c))); o.aim = { x: dx / l * k, z: dz / l * k }; return D;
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
  const eta = foe.slam ? (1 - foe.slam.t) * LEAP.time : shot ? (b.v.y + Math.sqrt(max(0, b.v.y * b.v.y + 2 * GRAVITY * (b.p.y - HOOP.y)))) / GRAVITY : max(0, SHOT.beat - foe.loadT) + fly;
  let best = null, soon = 9; for (const r of RAMPS) if (r.s === sign(own.x)) {
    const X = c.p.x - r.x, Z = c.p.z - r.z, u = X * r.dx + Z * r.dz, w = abs(-X * r.dz + Z * r.dx), on = u > -7 && u < RAMP.len && w < 3, t = on ? (RAMP.len - u) / 30 : flat(c.p, { x: r.x - r.dx * 5, z: r.z - r.dz * 5 }) / (31 * PUSH[S]) + 0.5; if (t < soon) { soon = t; best = [r, on, u]; }
  }
  const hang = 0.55, spare = eta - hang - soon; if (!best || spare < -0.35) return false; const [r, on, u] = best;
  if (!on) go(m, c, r.x - r.dx * 5, r.z - r.dz * 5); else if (spare > 0.12 && u < 0) go(m, c, r.x - r.dx * 4, r.z - r.dz * 4, 1.5); else go(m, c, r.x + r.dx * (RAMP.len + 3), r.z + r.dz * (RAMP.len + 3));
  return true;
}
const strike = (c, k, p) => { if (!c.was && c.rest <= 0 && !(k.tell > 0)) { k.tell = ZIP.tell; k.at = { x: p.x - c.p.x, z: p.z - c.p.z }; } }; // crouch, then go where they were
const tap = (c, k) => { if (!c.was && c.rest <= 0) { c.out.btn = true; k.nerve = 0; } };
export function think(m, c, dt) {
  const k = c.bot, o = c.out, b = m.ball, S = m.skill, h = b.holder; o.aim = null; o.btn = false;
  if (k.tell > 0) { const l = hypot(k.at.x, k.at.z) || 1; c.tell = 1; k.tell -= dt; if (h && h.team === c.team) k.tell = 0; else { o.aim = { x: k.at.x / l * 0.4, z: k.at.z / l * 0.4 }; if (k.tell <= 0) { o.aim = { x: k.at.x / l, z: k.at.z / l }; k.nerve = 0; if (flat(c.p, b.p) < 19) o.btn = true; } return o; } } c.tell = 0;
  const goal = HOOPS[c.team], own = HOOPS[1 - c.team], D = flat(c.p, goal), side = sign(goal.x);
  if (h === c) {
    if (k.mode !== 'ball') { k.mode = 'ball'; const three = m.rand() < 0.3; k.lane = c.p.z > 0 ? 1 : -1; if (m.rand() < 0.3) k.lane *= -1; k.slam = m.rand() < SLAM[S]; k.range = three ? 27 + m.rand() * 4 : 11 + m.rand() * 11; k.err = (m.rand() + m.rand() + m.rand() + m.rand() - 2) * 1.73 * MISS[S] * (1 - TIDE.miss * tide(m, c)); k.t0 = m.time; k.fire = false; k.wide = m.rand() * 9; k.passed = false; }
    const rival = m.cars.reduce((q, e) => e.team !== c.team && (!q || flat(e.p, c.p) < flat(q.p, c.p)) ? e : q, null), near = rival ? flat(rival.p, c.p) : 99;
    if (k.fire) { // drift toward the hoop and let go on the beat
      if (D > 9) go(m, c, goal.x, goal.z); const l = m.lob(c); o.btn = !(c.loading && c.loadT > SHOT.tap + 0.04 && l.err >= k.err * l.good); if (!c.loading && c.was) o.btn = false; return o;
    }
    if (rival && rival.zip > 0 && near < 17 && c.safe < SOON[0]) { if (!k.saw) { k.saw = true; k.dodge = m.rand() < DODGE[S] ? 0.35 : 0; const a = rival.zipA; k.way = (c.p.x - rival.p.x) * -sin(a) + (c.p.z - rival.p.z) * cos(a) > 0 ? 1 : -1; k.zx = -sin(a) * k.way; k.zz = cos(a) * k.way; } } else k.saw = false;
    if (k.dodge > 0) { k.dodge -= dt; go(m, c, c.p.x + k.zx * 12, c.p.z + k.zz * 12); return o; }
    const mate = m.cars.find(q => q !== c && q.team === c.team);
    if (mate && !k.passed && near < 9 && c.safe < SOON[1] && flat(mate.p, goal) < D - 4) { k.passed = true; if (m.rand() < 0.55) { o.btn = !c.was; go(m, c, goal.x, goal.z); return o; } }
    const late = m.time - k.t0 > 4.5 || (m.clock < 2 && !m.overtime && !m.practice);
    if (k.slam && !late) {
      const r = RAMPS.find(q => q.s === side && sign(q.z) === k.lane), X = c.p.x - r.x, Z = c.p.z - r.z, u = X * r.dx + Z * r.dz, w = -X * r.dz + Z * r.dx;
      if (u > -2 && !(abs(w) < RAMP.wid / 2 && c.p.y > 0.1)) { if (u > 1) k.slam = false; else go(m, c, r.x - r.dx * 7, r.z - r.dz * 7); }
      else if (abs(w) < 3.5 || u > -2) go(m, c, r.x + r.dx * RAMP.len, r.z + r.dz * RAMP.len); else go(m, c, r.x - r.dx * 6, r.z - r.dz * 6);
      return o;
    }
    if (D < k.range || (late && D < 48) || (near < 8 && D < 26 && c.safe < SOON[2])) { k.fire = true; o.btn = !c.was; go(m, c, goal.x, goal.z); return o; }
    let tx = goal.x - side * 8, tz = clamp(k.lane * k.wide * min(1, D / 30), -20, 20);
    if (rival && near < 19) { // swing round whoever is in the way
      const dx = tx - c.p.x, dz = tz - c.p.z, l = hypot(dx, dz) || 1, ox = rival.p.x - c.p.x, oz = rival.p.z - c.p.z, ahead = (ox * dx + oz * dz) / l, across = (oz * dx - ox * dz) / l;
      if (ahead > -2 && abs(across) < 9) { if (!k.round) k.round = c.p.z > 14 ? -1 : c.p.z < -14 ? 1 : (across > 0 ? -1 : 1) * sign(dx || 1); const q = [0.35, 0.8, 1.1][S]; tx = c.p.x + (dx / l) * 10; tz = c.p.z + (dz / l) * 10 + k.round * 11 * q; if (abs(tz) > 22) k.round = -sign(tz); }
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
  if (h) { go(m, c, goal.x - side * (15 + sin(m.time * 0.9 + c.id) * 6), (h.p.z > 0 ? -1 : 1) * (11 + sin(m.time * 1.3) * 5), 1); return o; } // our ball: get open
  if (b.give === 1 - c.team || m.phase === 'goal' && m.conceded !== c.team) { go(m, c, own.x * (0.25 + S * 0.12) + c.slot * 4, c.slot ? 9 : b.p.z * 0.3, 2); return o; } // they get the ball back: drop in and defend
  const meet = m.path.find(q => q.y < 5 && flat(c.p, q) / (32 * PUSH[S]) < q.t) || m.path[m.path.length - 1] || b.p, d = flat(c.p, meet);
  if (mates.every(q => q === c || flat(q.p, meet) >= d)) { go(m, c, meet.x, meet.z); if (!b.shot && d > 6) dash(m, c, k, d + 8, dt); } else go(m, c, own.x * 0.3 + meet.x * 0.4, meet.z > 0 ? -9 : 9, 2);
  return o;
}
function dash(m, c, k, d, dt) { // zip to cover ground
  if (d < 15 || !c.out.aim || abs(wrap(atan2(c.out.aim.z, c.out.aim.x) - c.a)) > 0.3) return; k.urge = (k.urge || 0) - dt; if (k.urge <= 0) { k.urge = 0.3; if (m.rand() < DASH[m.skill] * 0.6) tap(c, k); }
}
