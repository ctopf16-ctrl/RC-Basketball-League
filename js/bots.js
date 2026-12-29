// Computer drivers. They use the same controls a player has.
import { COURT, HOOP, THROW, CAR, FLIP } from './config.js';
import { HOOPS, flat, clamp, steerToward, high } from './sim.js';
import { within } from '../courts/roof.js';
import { ramps, inReach, canBlock, meets, toward, cutter, open } from './dunk.js';

//                    rookie  pro   all-star
const MISS  = [10, 5.8, 3.4];          // how far long or short their shots drift
const REACT = [0.5, 0.6, 0.28];     // seconds in range before they flip for the ball
const PUSH  = [0.83, 0.86, 0.94];    // throttle
const COOL  = [3, 2, 1.2];           // seconds between flips
const EASY = [1.1, 1.1, 1];           // the ring makes Flip Shot and Pop Shot easier, so they miss by more
const V = CAR.maxSpeed * 0.95;
const { abs, hypot, max, min, cos, sin, sign } = Math;

const out = { steer: 0, throttle: 0, drift: false, action: false, left: false, right: false, pass: false, side: 0, direct: true };

// Seen from a hoop: `out` from the wall it hangs on, and `side` ways. Which spot is that, and how far out is one?
const from = (h, out, side = 0) => { const s = h.nx < 0 ? -1 : 1; return { x: h.x + h.nx * out - h.nz * s * side, z: h.z + h.nz * out + h.nx * s * side }; };
const front = (h, p) => (p.x - h.wx) * h.nx + (p.z - h.wz) * h.nz, wing = (h, p) => ((p.z - h.z) * h.nx - (p.x - h.x) * h.nz) * (h.nx < 0 ? -1 : 1);
// Something round in the way, a pillar or a bulge in the wall: aim for the side of it that is less of a detour
function past(p, x, z) {
  const dx = x - p.x, dz = z - p.z, l = hypot(dx, dz) || 1; let first = l, to = null;
  for (const q of COURT.round) { const a = q.x - p.x, b = q.z - p.z, u = (a * dx + b * dz) / l, w = (b * dx - a * dz) / l, R = q.r + 4; if (u < 0 || u > first || abs(w) >= R || hypot(q.x - x, q.z - z) < R) continue; first = u; const s = w > 0 ? -1 : 1; to = { x: q.x - dz / l * s * R, z: q.z + dx / l * s * R }; }
  return to || { x, z };
}

function drive(m, c, x, z, { stop = 0, dash = false } = {}) {
  ({ x, z } = within(COURT, x, z, 3)); if (COURT.round.length) ({ x, z } = past(c.p, x, z));
  const dx = x - c.p.x, dz = z - c.p.z, D = hypot(dx, dz), a = steerToward(c, dx, dz);
  out.steer = clamp(a * 2.4, -1, 1);
  let t = PUSH[m.skill];
  if (abs(a) > 1.3) t *= D < 9 ? 0.15 : 0.5;
  if (D < stop) t = 0; else if (stop && D < stop + 6) t *= 0.55;
  out.throttle = t;
  out.drift = abs(a) > 1.5 && c.speed > 13;
  if (dash && abs(a) < 0.3 && D > 17) flip(m, c); // flip for speed on a clear run
}

const flip = (m, c) => { const k = c.bot; if (k.cool > 0 || c.was || c.stun > 0) return; out.action = true; k.cool = COOL[m.skill] * (0.7 + m.rand() * 0.6); };

const plan = (m, c) => { // pick a place to shoot from for this possession
  const three = m.rand() < 0.3, d = three ? THROW.threeLine + 1 + m.rand() * 3 : 16 + m.rand() * 11, a = (m.rand() - 0.5) * (three ? 1.7 : 2.0);
  c.bot.spot = { ...from(HOOPS[c.team], cos(a) * d, sin(a) * d), d };
  c.bot.miss = (m.rand() + m.rand() + m.rand() - 1.5) / 0.75 * 2 * MISS[m.skill];
  c.bot.fire = c.bot.away = false; c.bot.past = -99; c.bot.since = m.time;
};

// Flip Shot and Pop Shot: line up, watch where the ball would land, and go when that reaches the hoop.
function trick(m, c, hoop, a, ahead, foe, fd) {
  const k = c.bot, b = m.ball, S = m.skill, fly = m.preview(c), l = fly && m.landing(b.p, fly);
  const past = l ? ((l.x - hoop.x) * (hoop.x - b.p.x) + (l.z - hoop.z) * (hoop.z - b.p.z)) / (hypot(hoop.x - b.p.x, hoop.z - b.p.z) || 1) : -99;
  const miss = clamp(k.miss * EASY[S], -9, 12); // within what this way of shooting can reach
  const was = k.past; k.past = past; const on = ahead && abs(a.ang) * a.D < (S ? 4.5 : 6), pressed = m.time - k.since > 9;
  if (b.pop === c) {
    drive(m, c, hoop.x, hoop.z); out.throttle = c.speed > 22 ? 0 : 0.6; const wide = abs(a.ang) * a.D;
    out.action = wide < 3 && !c.was && (was - miss) * (past - miss) <= 0; return true;
  }
  if (!on || a.D > 54 || high(c.p) > 3) return false;
  drive(m, c, hoop.x, hoop.z);
  if (m.shot === 'flip') {
    if (past > miss + 2.5) out.throttle = c.speed > 4 ? -0.8 : 0; // too much on it: slow down until it lands short enough
    // nearly stopped and still too long: throw it anyway, never sit there waiting
    out.action = !c.was && (abs(past - miss) < 1.5 || (past > miss && c.speed < 8)) && (a.D < k.spot.d + 16 || pressed || (S && fd < 16) || c.speed < 8);
  } else out.action = !c.was && a.D < k.spot.d + (S ? 16 : 20) && a.D > 18;
  return true;
}

// The dunk games: how to get up there with the ball. WILD: how far off they take off. LATE: how long they need to see the rim, a lob or a rival in the air. SHOW: how often they add a flip
const WILD = [9, 5, 2.5], LATE = [0.42, 0.24, 0.12], SHOW = [0.12, 0.3, 0.5];
const dunkPlan = (m, c) => {
  const k = c.bot, S = m.skill, r = () => m.rand() * 2 - 1, mine = ramps.filter((q) => q.end === c.team), far = m.rand() < [0.25, 0.4, 0.5][S];
  Object.assign(k, { mode: 'ball', since: m.time, seen: 0, show: m.rand() < SHOW[S] ? 1 + (m.rand() < 0.3) : 0, go: (far ? 34 : 17 + 9 * m.rand()) + r() * WILD[S] });
  if (m.shot === 'ramp') { const way = (q) => { const b = q.long + 12, x = q.x - q.dx * b, z = q.z - q.dz * b, D = hypot(x - c.p.x, z - c.p.z); return D * (1.6 - 0.6 * ((x - c.p.x) * q.dx + (z - c.p.z) * q.dz) / (D || 1)) + m.rand() * 25; }; k.ramp = ramps.indexOf(mine.map((q) => [way(q), q]).sort((a, b) => a[0] - b[0])[0][1]); } // the one that is easiest to get to, more or less
  k.wide = r() * WILD[S] * 0.35; k.slip = m.rand() * LATE[S];
};
function carry(m, c, dt) { // with the ball
  const k = c.bot, h = HOOPS[c.team], D = flat(c.p, h), ahead = front(h, c.p) > 9; if (k.mode !== 'ball') dunkPlan(m, c);
  if (!c.grounded) { // up there: a flip if there is time, then down through the rim
    drive(m, c, h.x, h.z); out.throttle = 1; k.up = true; const calm = !c.was && c.flip.t > FLIP.time + 0.06;
    if (c.dunk.slam >= 0 || high(c.p) < 2.6) return;
    if (inReach(m, c)) { k.seen += dt; if (k.seen > k.slip && calm) out.action = true; } else if (k.show > 0 && calm && c.v.y > 7 && high(c.p) > 4) { k.show--; out.action = true; }
    return;
  }
  if (k.up) { k.up = false; dunkPlan(m, c); } // that didn't work: again
  if (D < (m.shot === 'ramp' ? 9 : 13) && !c.dunk.squat) k.out = true; if (k.out) { k.out = D < 32; const q = from(h, 46, wing(h, c.p) > 0 ? 17 : -17); drive(m, c, q.x, q.z); return; }
  if (m.shot === 'ramp') { // line up behind a ramp, then straight up it
    const r = ramps[k.ramp], x = c.p.x - r.x, z = c.p.z - r.z, u = x * r.dx + z * r.dz, w = z * r.dx - x * r.dz, on = u < -r.long * 0.3 && abs(w) < (-u - r.long) * 0.3 + 3 && u > -r.long - 42, back = r.long + 13;
    if (u > -r.long * 0.3 && u < r.down) { drive(m, c, r.x + r.dx * 30, r.z + r.dz * 30); return; }
    if (!on) { const s = w < 0 ? -1 : 1; if (u > -back) drive(m, c, r.x - r.dx * back - r.dz * s * 11, r.z - r.dz * back + r.dx * s * 11); else drive(m, c, r.x - r.dx * back, r.z - r.dz * back); if (m.time - k.since > 9) dunkPlan(m, c); return; }
    drive(m, c, r.x - r.dz * k.wide, r.z + r.dx * k.wide); out.throttle = 1; if (!c.was && c.dunk.wait <= 0 && u < -r.long - 2 && u > -r.long - 26 && abs(out.steer) < 0.2 && (m.skill || k.seed > 0.3)) out.action = true; return;
  }
  drive(m, c, h.x, h.z); const ang = abs(toward(c, h)), ready = ahead && ang * D < 7 && c.speed > 18;
  if (c.dunk.squat) out.action = D > k.go && D < 60 && ang < 1; else if (ready && D < k.go + 20 && D > k.go - 4) out.action = !c.was; else if (D < k.go - 4) k.out = true; // hold to squat, let go at the spot
}
function fetch(m, c, dt) { // our lob is up: whoever it is for goes and gets it. False: that is somebody else
  const k = c.bot, o = m.ball.oop; if ((o.to || o.by) !== c) return false; if (o.t < dt * 2) { const S = m.cars.some((q) => q.team === c.team && !q.bot) ? max(1, m.skill) : m.skill; k.slip = m.rand() * LATE[S] + (m.rand() < [0.3, 0.15, 0.08][S] ? 0.4 : 0); } // now and then they are late, but less so for you
  drive(m, c, o.x, o.z); if (!c.grounded) return true; if (o.t < dt * 2) k.seen = 0;
  if (meets(m, c, [4, 3.4, 3][m.skill]) >= 0) { k.seen += dt; if (k.seen > k.slip * 1.7 && !c.was) out.action = true; } else { const D = flat(c.p, o), pace = D / max(0.12, o.T - o.t + 0.1); if (D < 3) out.throttle = c.speed > 2 ? -1 : c.speed < -2 ? 1 : 0; else if (abs(toward(c, o)) < 1) out.throttle = c.speed > pace + 3 ? -1 : c.speed > pace ? 0 : 1; } return true; // there just as the ball is, not before
}

export function think(m, c, dt) { // bots work both tyres together
  decide(m, c, dt); out.left = out.action || out.side < 0; out.right = out.action || out.side > 0; return out;
}
function passes(m, c) { // under pressure, to a team-mate who is free
  const k = c.bot, hoop = HOOPS[c.team], D = flat(c.p, hoop); if (c.was || c.safe > 0 || k.wait > 0 || c.dunk.squat || !m.cars.some((o) => o.team !== c.team && flat(o.p, c.p) < 7)) return false; k.wait = 0.5;
  if (m.rand() > (m.shot === 'oop' ? 0.6 : 0.3) || !m.cars.some((o) => o !== c && o.team === c.team && flat(o.p, hoop) < D + 8 && m.cars.every((e) => e.team === c.team || flat(e.p, o.p) > 8))) return false; drive(m, c, hoop.x, hoop.z); if (m.shot === 'oop') out.side = -1; else out.action = out.pass = true; return true;
}
function feed(m, c) { // Alley-Oop: a team-mate is ready, so up it goes. A person has to be on the way to the hoop, or they would only watch it drop
  const k = c.bot, S = m.skill; if (m.shot !== 'oop' || c.was || k.wait > 0 || c.dunk.squat || m.ball.holdT < 0.6 || c.dunk.slam >= 0) return false; const o = cutter(m, c); if (!o || !open(m, c, o)) return false; k.wait = 0.25;
  const h = HOOPS[c.team], D = flat(o.p, h), at = { x: h.x + (o.p.x - h.x) / D * 7, z: h.z + (o.p.z - h.z) / D * 7 }; if (m.cars.some((e) => e.team !== c.team && flat(e.p, at) < [9, 13, 16][S])) return false; // somebody is there to knock it away
  const run = (o.v.x * (h.x - o.p.x) + o.v.z * (h.z - o.p.z)) / D; if (m.rand() > [0.05, 0.08, 0.13][S] * (o.bot ? 1 : run > 8 ? 6 : 0.2)) return false; drive(m, c, h.x, h.z); out.side = 1; return true;
}
function spar(m, c) { // Free play: it gives you the ball back, and stands ready for the next lob
  const k = c.bot, b = m.ball, you = m.cars[0], h = HOOPS[c.team]; if (b.holder !== c) { if (b.oop?.to === c) return false; const q = from(h, 27, wing(h, you.p) > 0 ? -15 : 15); drive(m, c, q.x, q.z, { stop: 3 }); return true; }
  if (!c.grounded) return false; const q = from(h, 34, wing(h, c.p)); drive(m, c, q.x, q.z); if (b.holdT > 1 && !c.was) out.side = open(m, c, you) && you.speed > 10 ? 1 : b.holdT > 2.2 ? -1 : 0; return true;
}
function decide(m, c, dt) {
  const b = m.ball, k = c.bot, S = m.skill, h = m.owner;
  Object.assign(out, { steer: 0, throttle: 0, drift: false, action: false, pass: false, side: 0 });
  k.wait = max(0, (k.wait || 0) - dt); k.cool = max(0, (k.cool ?? 1) - dt);
  if (m.phase !== 'play') { // after a basket everyone heads back to their own end; the scorers get set to defend
    Object.assign(k, { mode: '', fire: false, tap: 0, near: 0 });
    if (m.phase === 'goal' || m.phase === 'inbound') { const own = HOOPS[1 - c.team], up = c.team === m.conceded ? 0.75 : 0.3 + c.slot * 0.2; const w = c.slot ? (c.slot % 2 ? 12 : -12) : 0; drive(m, c, own.x * up, own.z * up + w, { stop: 4, dash: true }); }
    return out;
  }

  if (m.dunks) { // the ones without a shot
    if (m.practice && spar(m, c)) return out;
    if (canBlock(m, c) && (c.grounded || high(c.p) < 3) && m.cars.every((o) => o === c || o.team !== c.team || flat(o.p, b.p) > flat(c.p, b.p))) { k.near = (k.near || 0) + dt; drive(m, c, b.p.x, b.p.z); if (k.near > LATE[S] + k.seed * 0.12 && !c.was) { k.near = 0; if (m.rand() < [0.35, 0.45, 0.6][S]) out.action = true; else k.near = -1; } return out; }
    if (h === c && !(m.size > 1 && (feed(m, c) || (c.grounded && passes(m, c))))) { carry(m, c, dt); return out; } if (h === c) return out;
    if (b.oop?.by.team === c.team && fetch(m, c, dt)) return out;
  }
  if (h === c) {
    if (k.mode !== 'ball') { k.mode = 'ball'; plan(m, c); }
    const hoop = HOOPS[c.team], a = m.aim(c), ahead = front(hoop, c.p) > 11;
    let foe = null, fd = 99;
    for (const o of m.cars) if (o.team !== c.team) { const d = flat(o.p, c.p); if (d < fd) { fd = d; foe = o; } }
    // give it up under pressure if a team-mate is open
    if (!c.was && m.size > 1 && fd < 6 && c.safe <= 0 && k.wait <= 0) {
      k.wait = 0.5;
      const open = m.cars.some(o => o !== c && o.team === c.team && flat(o.p, hoop) < a.D + 8 && m.cars.every(e => e.team === c.team || flat(e.p, o.p) > 8));
      if (open && m.rand() < (m.shot === 'aim' ? 0.55 : 0.3)) { if (m.shot === 'aim') k.tap = 0.06; else if (b.holder === c) { out.action = out.pass = true; drive(m, c, hoop.x, hoop.z); return out; } }
    }
    if (k.tap > 0) { k.tap -= dt; out.action = k.tap > 0; drive(m, c, hoop.x, hoop.z); return out; }
    // too close to shoot: go back out and come round again
    if (b.holder === c && !(k.fire && c.arms[0].state === 'up') && (k.away || a.D < 13)) { k.away = a.D < 34; k.fire = false; const q = from(hoop, 46, wing(hoop, c.p) > 0 ? 14 : -14); drive(m, c, q.x, q.z); return out; }
    if (m.shot !== 'aim' && trick(m, c, hoop, a, ahead, foe, fd)) return out;
    const late = m.time - k.since > 7 || (m.clock < 2.5 && !m.overtime);
    if (!k.fire && ahead && abs(a.ang) < 0.5 && (a.D < k.spot.d + 6 || (late && a.D < 52)) && a.D > 12.5 && high(c.p) < 3) k.fire = true;
    if (k.fire && m.shot === 'aim') { // settle, rear up, and let go when the flight looks about right
      const want = a.D > 44 ? 10 : a.D > 30 ? 4 : 0;
      drive(m, c, hoop.x, hoop.z); out.throttle = c.speed > want + 3 ? -0.7 : c.speed < want - 2 ? 0.5 : 0;
      const [q] = m.raised(c), v = m.throwOf(c, [q || 0, q || 0]), l = m.landing(b.p, v);
      const past = l ? ((l.x - hoop.x) * (hoop.x - b.p.x) + (l.z - hoop.z) * (hoop.z - b.p.z)) / (a.D || 1) : -99;
      out.action = !(q > 0.99 || (q > 0.2 && past > k.miss));
      return out;
    }
    let tx = k.spot.x, tz = k.spot.z;
    if (flat(c.p, k.spot) < 4 || (a.D < k.spot.d + 3 && ahead)) { tx = hoop.x; tz = hoop.z; }
    if (foe && fd < 11) { // swerve round whoever is in the way
      const dx = tx - c.p.x, dz = tz - c.p.z, l = hypot(dx, dz) || 1, ox = foe.p.x - c.p.x, oz = foe.p.z - c.p.z;
      if ((ox * dx + oz * dz) / l > 0) { const side = sign(ox * -dz + oz * dx) || 1; tx = c.p.x + dx + dz / l * side * 9; tz = c.p.z + dz - dx / l * side * 9; }
    }
    drive(m, c, tx, tz);
    return out;
  }
  k.mode = ''; k.fire = false; k.tap = 0;

  const mates = m.cars.filter(o => o.team === c.team), own = HOOPS[1 - c.team], goal = HOOPS[c.team];

  if (h && h.team !== c.team) { // defend: closest pressures, the rest protect the hoop
    const order = mates.slice().sort((p, q) => flat(p.p, h.p) - flat(q.p, h.p)).indexOf(c), D = flat(c.p, h.p);
    if (order === 0) {
      const t = clamp(D / 30, 0, 0.8), goalward = D > 7 ? 0.22 : 0;
      drive(m, c, h.p.x + h.v.x * t + (own.x - h.p.x) * goalward, h.p.z + h.v.z * t + (own.z - h.p.z) * goalward, { dash: D > 20 });
      const on = abs(steerToward(c, h.p.x + h.v.x * 0.2 - c.p.x, h.p.z + h.v.z * 0.2 - c.p.z)) < 0.45; // lined up on the carrier?
      k.near = max(0, (k.near || 0) + (D < 9.5 && on && h.safe <= 0 ? dt : -dt));
      if (k.near > REACT[S] + k.seed * 0.2) flip(m, c);
    } else {
      const f = 0.3 + order * 0.12;
      drive(m, c, own.x + (h.p.x - own.x) * f, own.z + (h.p.z - own.z) * f, { stop: 3, dash: true });
    }
    return out;
  }

  if (h) { // our ball: get open, spread the floor
    const side = c.slot % 2 ? 1 : -1, w = wing(goal, h.p) * side > 4 ? -side : side, q = from(goal, 20 + c.slot * 4 + sin(m.time * 0.7 + c.id) * 4, w * (16 + sin(m.time * 0.5 + c.id * 2) * 4));
    drive(m, c, q.x, q.z, { stop: 2.5, dash: flat(c.p, goal) > 30 });
    return out;
  }

  // loose ball: whoever can meet it first goes, everybody else rotates
  const meet = (o) => {
    for (const q of m.path) if (high(q) < 3.6 && flat(o.p, q) / V < q.t + 0.1) return q;
    return { ...(m.path[m.path.length - 1] || b.p), t: 3 };
  };
  const mine = meet(c); let rank = 0;
  for (const o of mates) if (o !== c) { const q = meet(o); if (q.t < mine.t - 1e-6 || (abs(q.t - mine.t) < 1e-6 && (flat(o.p, q) < flat(c.p, mine)))) rank++; }
  if (rank === 0) {
    drive(m, c, mine.x, mine.z, { dash: S > 0 || flat(c.p, mine) > 26 });
    if (flat(c.p, mine) / V < mine.t - 0.7) out.throttle *= 0.5;
  } else drive(m, c, own.x * 0.45 + mine.x * 0.4, own.z * 0.45 + mine.z * 0.4 + (c.slot % 2 ? 10 : -10), { stop: 3 });
  // go up for a block
  if (b.shot && b.shot.by.team !== c.team && flat(b.p, c.p) < 5 && high(b.p) < 6 && m.rand() < [0.01, 0.03, 0.08][S]) flip(m, c);
  return out;
}
