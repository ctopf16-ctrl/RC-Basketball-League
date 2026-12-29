// Jump Slam and Ramp Slam: nobody shoots, you take the ball up to the rim yourself. brain-oop.js uses some of this too.
import { COURT, FLIP } from './config.js';
import { HOOPS, flat, clamp, out, job, drive, team } from './brain.js';
import { ramps, inReach, canBlock, toward } from './dunk.js';
const { abs, hypot, max, min, sign } = Math;

// The dunk games: how to get up there with the ball. WILD: how far off they take off. LATE: how long they need to see the rim, a lob or a rival in the air. SHOW: how often they add a flip
export const WILD = [9, 5, 2.5], LATE = [0.42, 0.24, 0.12], SHOW = [0.12, 0.3, 0.5];
export const dunkPlan = (m, c) => {
  const k = c.bot, S = m.skill, r = () => m.rand() * 2 - 1, mine = ramps.filter((q) => q.end === c.team), far = m.rand() < [0.25, 0.4, 0.5][S];
  Object.assign(k, { since: m.time, seen: 0, show: m.rand() < SHOW[S] ? 1 + (m.rand() < 0.3) : 0, go: (far ? 34 : 17 + 9 * m.rand()) + r() * WILD[S] });
  if (m.shot === 'ramp') { const way = (q) => { const b = q.long + 12, x = q.x - q.dx * b, z = q.z - q.dz * b, D = hypot(x - c.p.x, z - c.p.z); return D * (1.6 - 0.6 * ((x - c.p.x) * q.dx + (z - c.p.z) * q.dz) / (D || 1)) + m.rand() * 25; }; k.ramp = ramps.indexOf(mine.map((q) => [way(q), q]).sort((a, b) => a[0] - b[0])[0][1]); } // the one that is easiest to get to, more or less
  k.wide = r() * WILD[S] * 0.35; k.slip = m.rand() * LATE[S];
};
export function carry(m, c, dt) { // with the ball
  const k = c.bot, h = HOOPS[c.team], D = flat(c.p, h), front = (COURT.halfL - 9 - abs(c.p.x) * sign(c.p.x * h.x)) > 0; if (job(k, 'ball')) dunkPlan(m, c);
  if (!c.grounded) { // up there: a flip if there is time, then down through the rim
    drive(m, c, h.x, h.z); out.throttle = 1; k.up = true; const calm = !c.was && c.flip.t > FLIP.time + 0.06;
    if (c.dunk.slam >= 0 || c.p.y < 2.6) return;
    if (inReach(m, c)) { k.seen += dt; if (k.seen > k.slip && calm) out.action = true; } else if (k.show > 0 && calm && c.v.y > 7 && c.p.y > 4) { k.show--; out.action = true; }
    return;
  }
  if (k.up) { k.up = false; dunkPlan(m, c); } // that didn't work: again
  if (D < (m.shot === 'ramp' ? 9 : 13) && !c.dunk.squat) k.out = true; if (k.out) { k.out = D < 32; drive(m, c, h.x - sign(h.x) * 46, c.p.z > 0 ? 17 : -17); return; }
  if (m.shot === 'ramp') { // line up behind a ramp, then straight up it
    const r = ramps[k.ramp], x = c.p.x - r.x, z = c.p.z - r.z, u = x * r.dx + z * r.dz, w = z * r.dx - x * r.dz, on = u < -r.long * 0.3 && abs(w) < (-u - r.long) * 0.3 + 3 && u > -r.long - 42, back = r.long + 13;
    if (u > -r.long * 0.3 && u < r.down) { drive(m, c, r.x + r.dx * 30, r.z + r.dz * 30); return; }
    if (!on) { const s = w < 0 ? -1 : 1; if (u > -back) drive(m, c, r.x - r.dx * back - r.dz * s * 11, r.z - r.dz * back + r.dx * s * 11); else drive(m, c, r.x - r.dx * back, r.z - r.dz * back); if (m.time - k.since > 9) dunkPlan(m, c); return; }
    drive(m, c, r.x - r.dz * k.wide, r.z + r.dx * k.wide); out.throttle = 1; if (!c.was && c.dunk.wait <= 0 && u < -r.long - 2 && u > -r.long - 26 && abs(out.steer) < 0.2 && (m.skill || k.seed > 0.3)) out.action = true; return;
  }
  drive(m, c, h.x, h.z); const ang = abs(toward(c, h)), ready = front && ang * D < 7 && c.speed > 18;
  if (c.dunk.squat) out.action = D > k.go && D < 60 && ang < 1; else if (ready && D < k.go + 20 && D > k.go - 4) out.action = !c.was; else if (D < k.go - 4) k.out = true; // hold to squat, let go at the spot
}
export function passes(m, c) { // under pressure, to a team-mate who is free
  const k = c.bot, hoop = HOOPS[c.team], D = flat(c.p, hoop); if (c.was || c.safe > 0 || k.wait > 0 || c.dunk.squat || !m.cars.some((o) => o.team !== c.team && flat(o.p, c.p) < 7)) return false; k.wait = 0.5;
  if (m.rand() > (m.shot === 'oop' ? 0.6 : 0.3) || !m.cars.some((o) => o !== c && o.team === c.team && flat(o.p, hoop) < D + 8 && m.cars.every((e) => e.team === c.team || flat(e.p, o.p) > 8))) return false; drive(m, c, hoop.x, hoop.z); if (m.shot === 'oop') out.side = -1; else out.action = out.pass = true; return true;
}
// A rival in the air with it, or their lob: go up and knock it away
export function block(m, c, dt) {
  const k = c.bot, S = m.skill, b = m.ball;
    if (canBlock(m, c) && (c.grounded || c.p.y < 3) && m.cars.every((o) => o === c || o.team !== c.team || flat(o.p, b.p) > flat(c.p, b.p))) { k.near = (k.near || 0) + dt; drive(m, c, b.p.x, b.p.z); if (k.near > LATE[S] + k.seed * 0.12 && !c.was) { k.near = 0; if (m.rand() < [0.35, 0.45, 0.6][S]) out.action = true; else k.near = -1; } return true; }
  return false;
}
export function dunk(m, c, dt) { if (block(m, c, dt)) return; if (m.owner === c) { if (!(m.size > 1 && c.grounded && passes(m, c))) carry(m, c, dt); } else team(m, c, dt); }
