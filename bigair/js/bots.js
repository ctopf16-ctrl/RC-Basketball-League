// Computer drivers. They only get the stick, the jump button and the jets, same as you.
import { COURT, CAR, HOOP, HIT, BOT } from './config.js';
import { strike, flight, aim, clamp } from './sim.js';
const { abs, hypot, max, min, sign, atan2, cos, sin } = Math;
const { miss: MISS, lag: LAG, air: AIR, brake: BRAKE, flip: FLIP, breath: BREATH } = BOT;
const out = { x: 0, y: 0, jump: false, jets: false };

// Which speed, hitting the ball from behind, drops it in? Try a spread and keep the best.
function plan(m, c, q, dir) {
  const nx = 0.955 * dir, ny = clamp((q.y - CAR.ride) / 3.3, 0.15, 0.75), l = hypot(nx, ny); let best = 0, bs = 1e9;
  for (let s = 13; s <= 45; s += 2) { const v = strike({ x: q.vx, y: q.vy }, nx / l, ny / l, { x: s * dir, y: 0 }); if (!v) continue; const f = flight(q, aim(q, v, c.team, HIT.bend * BOT.bend[m.skill]), dir), cost = f.side === dir ? 0.02 * s : 3 + f.near; if (cost < bs) { bs = cost; best = s; } }
  return { s: best, good: bs < 3 };
}

export function think(m, c, dt) {
  Object.assign(out, { x: 0, y: 0, jump: false, jets: false });
  const k = c.bot, b = m.ball, S = m.skill, dir = c.team ? -1 : 1, own = -dir * HOOP.x;
  if (m.phase !== 'play' || c.stun > 0) return out;
  k.tap = max(0, (k.tap || 0) - dt); k.wait = max(0, (k.wait || 0) - dt);
  const mates = m.cars.filter(o => o.team === c.team), rank = mates.filter(o => o !== c && eta(o, b, dir) < eta(c, b, dir)).length;

  if (c.touchT > 0) k.free = m.time + BREATH[S]; // just hit it: hang back for a moment
  if (!c.grounded) return fly(m, c, dir, dt);
  if (k.tap > 0) { out.jump = true; out.x = k.dx || 0; return out; }

  // nose to nose with somebody and going nowhere: hop over
  k.shove = abs(c.v.x) < 3 && m.cars.some(o => o !== c && abs(o.p.x - c.p.x) < 6.5 && abs(o.p.y - c.p.y) < 3) ? (k.shove || 0) + dt : 0;
  if (k.shove > 0.7) { k.shove = 0; k.tap = 0.16; k.dx = 0; k.fly = null; out.jump = true; return out; }
  if (rank > 0 || m.time < (k.free || 0) && b.p.x * dir > -10) { // team-mate has it: hang back between the ball and our ring
    const x = clamp((b.p.x + own * 1.1) / 2, -38, 38), d = x - c.p.x; if (abs(d) > 2.5) out.x = clamp(d / 8, -1, 1); return out;
  }
  // where will the ball be low enough to drive into?
  let q = null; for (const o of m.path) if (o.y < 4.4 && abs(o.x - dir * 3 - c.p.x) / 29 < o.t + 0.12) { q = o; break; }
  if (!q) q = m.path[m.path.length - 1] || { x: b.p.x, y: b.p.y, vx: 0, vy: 0, t: 0 };
  const gap = (q.x - c.p.x) * dir; // how far behind the ball we are
  k.go = max(0, (k.go || 0) - dt);

  // go up for a high ball: a block near our ring, or a tip near theirs
  if (k.wait <= 0 && c.jets > 45) { k.wait = LAG[S] + 0.1; for (const o of m.path) if (o.t > 0.28 && o.t < 0.95 && o.y > 7 && o.y < 24) { const dx = (o.x - dir * 1.6 - c.p.x); if (dx * dir > -2 && abs(dx - c.v.x * o.t * 0.6) < 24 * o.t && (o.vy < 6) && (gap > 0 || o.x * dir < -12) && m.rand() < AIR[S] * (o.x * dir < -14 || abs(o.x - dir * HOOP.x) < 16 ? 0.85 : 0.3)) { k.fly = { t: m.time + o.t, flip: m.rand() < FLIP[S] }; k.tap = 0.14; k.dx = 0; out.jump = true; return out; } } }

  if (gap < 3.2) { // wrong side of it: get round behind, hopping over if it is in the way
    const x = clamp(q.x - dir * 11, -COURT.halfL + 3, COURT.halfL - 3); out.x = sign(x - c.p.x) || -dir; k.plan = null;
    const near = (b.p.x - c.p.x) * -dir; if (b.p.y < 5 && near > 0 && near < 8.5 && abs(c.v.x) > 9 && c.v.x * -dir > 0) { k.tap = 0.16; k.dx = 0; k.fly = null; k.hopT = m.time; out.jump = true; }
    else if (abs(q.x) > COURT.halfL - 11 && abs(c.p.x - b.p.x) < 7 && b.p.y < 6 && abs(c.v.x) < 14) { k.tap = 0.16; k.hopT = m.time; out.jump = true; }
    if (abs(x - c.p.x) > 26 && c.jets > 50 && b.p.x * dir < 0) out.jets = true;
    return out;
  }
  if (!k.plan || m.time - k.planT > 0.12) { if (!k.plan) k.miss = (m.rand() + m.rand() - 1) * 2 * MISS[S]; k.plan = plan(m, c, q, dir); k.planT = m.time; }
  let s = k.plan.good ? k.plan.s * (1 + k.miss) : 25;
  const v = c.v.x * dir, need = gap - 3.1, late = need / max(0.05, q.t);
  s = min(s, CAR.jetTop * BOT.pace[S]);
  // be there on time, arriving at the right speed
  const foe = m.cars.some(o => o.team !== c.team && abs(o.p.x - b.p.x) < 13);
  const run = q.t > 0.25 && need < s * q.t * 0.85 && !(foe && S > 0) ? late * 0.8 : s;
  out.x = v < run - 0.7 ? dir : v > run + 1.5 ? -dir * BRAKE[S] * 0.6 : dir * min(BOT.pace[S], run / CAR.drive); out.jets = run > CAR.drive - 1 && v < run - 1 && c.jets > 8 && c.m === dir;
  // close under their ring a flat hit is too long: hop into it
  if (abs(q.x - dir * HOOP.x) < 14 && gap < 7 && b.p.y > 3.4 && b.p.y < 9 && k.wait <= 0) { k.tap = 0.1; k.dx = dir * 0.4; k.fly = { t: m.time + 0.3, flip: m.rand() < FLIP[S] }; k.wait = 0.5; out.jump = true; }
  return out;
}
const eta = (c, b, dir) => { const g = (b.p.x - c.p.x) * dir; return abs(b.p.x - c.p.x) + (g < 2 ? 14 : 0) + (c.stun ? 30 : 0) + c.slot * 0.5; };

function fly(m, c, dir, dt) {
  const k = c.bot, b = m.ball, S = m.skill; if (k.tap > 0) { out.jump = true; return out; }
  if (!k.fly || m.time > k.fly.t + 0.5) { // just falling: level out, facing the ball
    out.x = sign(b.p.x - c.p.x) || dir; if (k.fly) k.fly = null; return out;
  }
  const t = clamp(k.fly.t - m.time, 0.06, 1.2), o = m.path.find(o => o.t >= t) || b.p;
  // meet it from behind and underneath, so the hit goes up and forwards
  const tx = o.x - dir * 2.3 - (c.p.x + c.v.x * t), ty = o.y - 2.6 - (c.p.y + c.v.y * t - 0.5 * CAR.gravity * t * t), l = hypot(tx, ty) || 1;
  out.x = tx / l; out.y = ty / l + 0.25; const face = cos(c.a) * out.x + sin(c.a) * out.y; out.jets = l > 0.8 && face > 0.55 && c.jets > 2;
  const d = hypot(b.p.x - c.p.x, b.p.y - c.p.y); if (d < 5.2 && !c.used && k.fly.flip && (b.p.x - c.p.x) * dir > 0.6 && b.p.y > c.p.y - 0.5) { out.x = dir * 0.8; out.y = 0.55; out.jump = !c.held; }
  return out;
}
