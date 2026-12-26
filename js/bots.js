// Computer drivers. They use the same controls a player has.
import { SHOT, FLIP, HOOP } from './config.js';
import { HOOPS, flat, clamp, steerToward } from './sim.js';

//                    rookie  pro   all-star
const MISS  = [0.14, 0.07, 0.036];  // how far off the meter they release
const REACT = [0.9, 0.35, 0.14];     // seconds before they swing at the ball
const PUSH  = [0.78, 0.94, 1];        // throttle
const TURBO = [0.25, 0.7, 1];         // how freely they boost
const { abs, hypot, max, min, cos, sin, sign } = Math;

const out = { steer: 0, throttle: 0, boost: false, drift: false, action: false, direct: true };

function drive(m, c, x, z, { stop = 0, boost = false } = {}) {
  x = clamp(x, -35.5, 35.5); z = clamp(z, -22.5, 22.5);
  const dx = x - c.p.x, dz = z - c.p.z, D = hypot(dx, dz), a = steerToward(c, dx, dz);
  out.steer = clamp(a * 2.4, -1, 1);
  let t = PUSH[m.skill];
  if (abs(a) > 1.3) t *= D < 9 ? 0.15 : 0.5;
  if (D < stop) t = 0; else if (stop && D < stop + 6) t *= 0.55;
  out.throttle = t;
  out.drift = abs(a) > 1.5 && c.speed > 13;
  out.boost = boost && abs(a) < 0.35 && D > 9 && c.boost > 5 && c.bot.seed < 2;
}

const plan = (m, c) => { // pick a place to shoot from for this possession
  const three = m.rand() < 0.3, d = three ? 21 + m.rand() * 2.5 : 7 + m.rand() * 8, a = (m.rand() - 0.5) * (three ? 1.7 : 2.0);
  const h = HOOPS[c.team], s = -sign(h.x);
  c.bot.spot = { x: h.x + s * cos(a) * d, z: sin(a) * d, d };
  c.bot.miss = (m.rand() + m.rand() + m.rand() - 1.5) / 0.75 * 2 * MISS[m.skill];
  c.bot.fire = false; c.bot.since = m.time;
};

export function think(m, c, dt) {
  const b = m.ball, k = c.bot, S = m.skill, h = b.holder;
  Object.assign(out, { steer: 0, throttle: 0, boost: false, drift: false, action: false });
  if (m.phase !== 'play') { if (m.phase === 'goal') out.steer = c.team === 1 - m.conceded ? 1 : 0; return out; }
  const turbo = m.rand() < TURBO[S] || c.boosting;
  k.wait = max(0, (k.wait || 0) - dt);

  if (h === c) {
    if (k.mode !== 'ball') { k.mode = 'ball'; plan(m, c); }
    const hoop = HOOPS[c.team], a = m.aim(c), front = (HOOP.boardX - 1.5 - abs(c.p.x) * sign(c.p.x * hoop.x)) > 0;
    let foe = null, fd = 99;
    for (const o of m.cars) if (o.team !== c.team) { const d = flat(o.p, c.p); if (d < fd) { fd = d; foe = o; } }
    // give it up under pressure if a team-mate is open
    if (!c.charging && m.size > 1 && fd < 6 && c.safe <= 0 && k.wait <= 0) {
      k.wait = 0.5;
      const open = m.cars.some(o => o !== c && o.team === c.team && flat(o.p, hoop) < a.D + 8 && m.cars.every(e => e.team === c.team || flat(e.p, o.p) > 8));
      if (open && m.rand() < 0.55) { k.tap = 0.06; }
    }
    if (k.tap > 0) { k.tap -= dt; out.action = k.tap > 0; drive(m, c, hoop.x, hoop.z); return out; }
    const late = m.time - k.since > 7 || (m.clock < 2.5 && !m.overtime);
    if (!k.fire && front && abs(a.ang) < 0.5 && (a.D < k.spot.d + 2.5 || (late && a.D < 34)) && c.p.y < 3) k.fire = true;
    if (k.fire) {
      drive(m, c, hoop.x, hoop.z); out.throttle = a.D > 9 ? 0.45 : 0; out.boost = false;
      out.action = c.charge < clamp(a.need + k.miss, 0.2, 0.99);
      return out;
    }
    let tx = k.spot.x, tz = k.spot.z;
    if (flat(c.p, k.spot) < 4 || (a.D < k.spot.d + 3 && front)) { tx = hoop.x; tz = hoop.z; }
    if (foe && fd < 11) { // swerve round whoever is in the way
      const dx = tx - c.p.x, dz = tz - c.p.z, l = hypot(dx, dz) || 1, ox = foe.p.x - c.p.x, oz = foe.p.z - c.p.z;
      if ((ox * dx + oz * dz) / l > 0) { const side = sign(ox * -dz + oz * dx) || 1; tx = c.p.x + dx + dz / l * side * 9; tz = c.p.z + dz - dx / l * side * 9; }
    }
    drive(m, c, tx, tz, { boost: turbo && a.D > 14 });
    return out;
  }
  k.mode = ''; k.fire = false; k.tap = 0;

  const mates = m.cars.filter(o => o.team === c.team), own = HOOPS[1 - c.team], goal = HOOPS[c.team];

  if (h && h.team !== c.team) { // defend: closest pressures, the rest protect the hoop
    const order = mates.slice().sort((p, q) => flat(p.p, h.p) - flat(q.p, h.p)).indexOf(c), D = flat(c.p, h.p);
    if (order === 0) {
      const t = clamp(D / 30, 0, 0.8), goalward = D > 7 ? 0.22 : 0;
      drive(m, c, h.p.x + h.v.x * t + (own.x - h.p.x) * goalward, h.p.z + h.v.z * t + (own.z - h.p.z) * goalward, { boost: turbo });
      if (D < FLIP.reach + 0.4 && h.safe <= 0) { k.near = (k.near || 0) + dt; if (k.near > REACT[S] + k.seed * 0.25 && c.flipCd <= 0) { out.action = !c.was; k.near = 0; } } else k.near = 0;
    } else {
      const f = 0.3 + order * 0.12;
      drive(m, c, own.x + (h.p.x - own.x) * f, own.z + (h.p.z - own.z) * f, { stop: 3, boost: turbo });
    }
    return out;
  }

  if (h) { // our ball: get open, spread the floor
    const s = -sign(goal.x), side = c.slot % 2 ? 1 : -1, w = h.p.z * side > 4 ? -side : side;
    drive(m, c, goal.x + s * (13 + c.slot * 3 + sin(m.time * 0.7 + c.id) * 4), w * (11 + sin(m.time * 0.5 + c.id * 2) * 4), { stop: 2.5, boost: turbo && flat(c.p, goal) > 30 });
    return out;
  }

  // loose ball: whoever can meet it first goes, everybody else rotates
  const meet = (o) => {
    for (const q of m.path) if (q.y < 3.4 && flat(o.p, q) / 21 < q.t + 0.1) return q;
    return { ...(m.path[m.path.length - 1] || b.p), t: 3 };
  };
  const mine = meet(c); let rank = 0;
  for (const o of mates) if (o !== c) { const q = meet(o); if (q.t < mine.t - 1e-6 || (abs(q.t - mine.t) < 1e-6 && (flat(o.p, q) < flat(c.p, mine)))) rank++; }
  if (rank === 0) {
    drive(m, c, mine.x, mine.z, { boost: turbo && flat(c.p, mine) > 14 });
    if (flat(c.p, mine) / 21 < mine.t - 0.7) out.throttle *= 0.5;
  } else drive(m, c, own.x * 0.45 + mine.x * 0.4, mine.z * 0.4 + (c.slot % 2 ? 7 : -7), { stop: 3 });
  // go up for a block
  if (b.shot && b.shot.by.team !== c.team && flat(b.p, c.p) < FLIP.reach && b.p.y < FLIP.height && c.flipCd <= 0 && m.rand() < [0.01, 0.03, 0.07][S]) out.action = !c.was;
  return out;
}
