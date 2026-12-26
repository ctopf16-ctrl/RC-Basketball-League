// Computer drivers. Same three controls you have: point, wind, shoot.
import { BOX, HOOP, RAMP } from './config.js';
import { HOOPS, RAMPS, flat, wrap, windFor, clamp } from './sim.js';
const { abs, cos, sin, atan2, hypot, max, min, sign } = Math;
//             easy  fair  tough
const MISS = [6.2, 3.0, 1.6];   // how far off their lobs drift
const WAIT = [0.75, 0.35, 0.1]; // pause before each new launch
const FLICK = [1.1, 0.85, 0.55];
const NERVE = [0.7, 0.9, 1];    // how much of the needed wind they dare use

function go(m, c, x, z, full = false) { // point at a spot, wind enough to get there, let go
  const k = c.bot, o = c.out; x = clamp(x, 3 - BOX.halfL, BOX.halfL - 3); z = clamp(z, 3 - BOX.halfW, BOX.halfW - 3);
  const dx = x - c.p.x, dz = z - c.p.z, D = hypot(dx, dz), sp = hypot(c.v.x, c.v.z), off = abs(wrap(atan2(dz, dx) - c.a));
  if (D > 1.5) o.aim = { x: dx, z: dz };
  if (k.winding) { const w = full ? 1 : max(0.12, windFor(D + 4) * NERVE[m.skill]); if (c.wind >= w - 0.01 && off < 0.25 || k.windT > 1.6) { k.winding = false; k.wait = WAIT[m.skill] * (0.5 + m.rand()); } else { o.wind = 1; k.windT += 1 / 120; if (c.wind >= w) o.wind = w; } return; }
  if (D > 4 && k.wait <= 0 && c.grounded && (sp < 7 || (off > 1.1 && D > 8))) { k.winding = true; k.windT = 0; o.wind = 0.05; }
}
export function think(m, c, dt) {
  const k = c.bot, o = c.out, b = m.ball, S = m.skill, h = b.holder; o.aim = null; o.wind = 0; o.shoot = false; k.wait = max(0, (k.wait || 0) - dt);
  if (m.phase !== 'play') { k.winding = false; return o; }
  const goal = HOOPS[c.team], own = HOOPS[1 - c.team], D = flat(c.p, goal), side = sign(goal.x);
  if (h === c) {
    if (k.mode !== 'ball') { k.mode = 'ball'; k.fire = false; k.err = (m.rand() + m.rand() - 1) * MISS[S]; k.yaw = (m.rand() + m.rand() - 1) * MISS[S] / 45; k.range = m.rand() < 0.3 ? 27 + m.rand() * 5 : 13 + m.rand() * 8; k.slam = m.rand() < [0.1, 0.3, 0.45][S]; k.lane = m.rand() < 0.5 ? 1 : -1; k.t0 = m.time; k.run = 0; }
    const late = m.time - k.t0 > 6 || (m.clock < 3 && !m.overtime);
    if (k.fire) { // sit, line up, bend the spoon until the lob looks long enough
      const A = atan2(goal.z - c.p.z, goal.x - c.p.x) + k.yaw; o.aim = { x: cos(A), z: sin(A) }; const l = m.lob(c, c.load), len = (l.land.x - c.p.x) * cos(A) + (l.land.z - c.p.z) * sin(A);
      o.shoot = !(c.loading && c.loadT > 0.2 && len >= D + k.err && abs(wrap(A - c.a)) < 0.08); if (c.rest > 0) o.shoot = false; return o;
    }
    if (k.slam && !late) { // run-up to a kicker, full wind, over the rim
      const r = RAMPS.find(q => q.s === side && sign(q.z) === k.lane), sx = r.x - r.dx * 9, sz = r.z - r.dz * 9;
      if (!k.run && hypot(c.p.x - sx, c.p.z - sz) < 4.5) k.run = 1;
      if (k.run) { go(m, c, r.x + r.dx * RAMP.len, r.z + r.dz * RAMP.len, true); if (c.launchT < 0.1) k.run = 2; if (k.run === 2 && c.launchT > 0.9 && c.grounded) { k.slam = false; k.winding = false; } } else go(m, c, sx, sz);
      return o;
    }
    const facing = (goal.x - c.p.x) * side > 5;
    if (facing && D > 9 && (D < k.range + 3 || (late && D < 46)) && c.grounded) { k.fire = true; k.winding = false; return o; }
    const a = k.lane * 0.45; go(m, c, goal.x - side * cos(a) * k.range, sin(a) * k.range * 0.8); return o;
  }
  k.mode = ''; k.fire = false;
  const mates = m.cars.filter(q => q.team === c.team);
  if (h && h.team !== c.team) {
    const first = mates.every(q => q === c || flat(q.p, h.p) >= flat(c.p, h.p)), d = flat(c.p, h.p);
    if (first) { const t = clamp(d / 40, 0, 0.7); go(m, c, h.p.x + h.v.x * t, h.p.z + h.v.z * t, d > 10 && S > 0); if (d < 5.2) { k.near = (k.near || 0) + dt; if (k.near > FLICK[S]) { o.shoot = !c.was; if (o.shoot) k.near = 0; } } else k.near = 0; }
    else go(m, c, own.x + (h.p.x - own.x) * 0.35, own.z + (h.p.z - own.z) * 0.35);
    return o;
  }
  if (h) { go(m, c, goal.x - side * 17, h.p.z > 0 ? -12 : 12); return o; }
  const meet = m.path.find(q => q.y < 3.8 && flat(c.p, q) / 30 < q.t) || m.path[m.path.length - 1] || b.p;
  const first = mates.every(q => q === c || flat(q.p, meet) >= flat(c.p, meet));
  if (first) go(m, c, meet.x, meet.z); else go(m, c, own.x * 0.4 + meet.x * 0.4, meet.z > 0 ? -9 : 9);
  if (b.shot && b.shot.by.team !== c.team && flat(b.p, c.p) < 5 && b.p.y < 7 && m.rand() < [0.01, 0.03, 0.06][S]) o.shoot = !c.was;
  return o;
}
