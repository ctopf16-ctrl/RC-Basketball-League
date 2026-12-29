// Quick Flick: both sticks let go throws the ball, and the speed of the car sets how far. One stick alone is a dodge that keeps it.
import { THROW, FLIPSHOT } from './config.js';
import { PUSH, HOOPS, flat, clamp, out, due, job, drive, weave, danger, team, foes, eta, lands, nearest, canFlip, dodge, move, slam, steerToward, ROLL, ABOUT } from './brain.js';
const { abs, hypot, max, min, sin, cos, sign } = Math;

//               rookie pro  all-star
export const MISS  = [12, 8.5, 5.8];     // how far long or short a throw can be from 25 away. Closer in it is less, from far out more
export const HURRY = [0.5, 0.8, 1.1];    // with a rival close, points they think another second of driving costs them
export const ROUND = [0.2, 0.7, 1];      // how often they think of the about-turn that keeps the ball
export const SLAM  = [0.15, 0.45, 0.7];  // how often they fancy a slam when they are already close
const MIDDLE = 2; // a throw may be more too long than too short: the wall behind the hoop helps
export const PATIENT = [1.3, 1.1, 1.1]; // more than 1: they wait longer than usual before they flip for the ball
const KINDS = [...ROLL, ABOUT], REACH = [14.5, 51]; // from here to there a throw can get to the hoop
const off = (S, D) => MISS[S] * (0.45 + D / 45), need = (D) => (D - 13.4) / 1.1; // the speed that throws it this far

// How good is a throw from here? Points it is worth on average
export function worth(m, c, D) { if (D < REACH[0] || D > REACH[1]) return 0; const e = off(m.skill, D) / 10.4; return (D > THROW.threeLine + 0.5 ? 3 : 2) * min(0.97, 1 / (1 + e * e)); }
// Pick a place to throw from: worth it, not far out of the way, nobody standing on it
function plan(m, c) {
  const k = c.bot, S = m.skill, h = HOOPS[c.team], s = -sign(h.x), left = m.overtime ? 99 : m.clock, down = m.score[1 - c.team] - m.score[c.team]; let best = -1e9;
  for (let i = 0; i < 9; i++) {
    const three = i > 4, D = three ? THROW.threeLine + 1.5 + m.rand() * 9 : 17 + m.rand() * 13, a = (m.rand() - 0.5) * (three ? 1.7 : 2), x = h.x + s * cos(a) * D, z = clamp(sin(a) * D, -34, 34), go = eta(c, x, z, 3);
    const room = min(16, ...foes(m, c).map((o) => flat({ x: o.p.x + o.v.x * 0.4, z: o.p.z + o.v.z * 0.4 }, { x, z })));
    const score = worth(m, c, D) + room * 0.035 - go * 0.3 + (left < 14 && down === 3 && three ? 1 : 0) - (go > left - 1 ? 3 : 0) + m.rand() * [0.7, 0.35, 0.15][S]; if (score > best) { best = score; Object.assign(k, { sx: x, sz: z, sd: D }); }
  }
}

function carry(m, c, dt) {
  const k = c.bot, S = m.skill, b = m.ball, hoop = HOOPS[c.team], s = sign(hoop.x), a = m.aim(c);
  if (job(k, 'ball')) { Object.assign(k, { fire: false, ps: 0, away: false, sl: 0, since: m.time, pl: 0, sf: true, miss: (m.rand() + m.rand() + m.rand() - 1.5) / 0.75 }); }
  const front = c.p.x * s < 56 && c.p.y < 3, soon = danger(m, c), late = m.time - k.since > 7 || (m.clock < 2.604 && !m.overtime && !m.practice);
  if (k.sl) { if (m.time - k.st > 2.6) k.sl = 0; else return slam(m, c); }
  // turned toward a team-mate: a flick at them is a pass
  if (k.ps > 0) { k.ps -= dt; const o = m.openMate(c), ang = steerToward(c, o.p.x + o.v.x * 0.5 - c.p.x, o.p.z + o.v.z * 0.5 - c.p.z); drive(m, c, o.p.x + o.v.x * 0.5, o.p.z + o.v.z * 0.5); if (abs(ang) < 0.5) { if (lands(m, c, o).ok) out.action = out.pass = !c.was; else k.ps = 0; } return; }
  if (!c.was && m.size > 1 && b.holdT > FLIPSHOT.wait && canFlip(c) && due(k, 'pt', dt, [0.5, 0.35, 0.25][S])) {
    const o = m.openMate(c), q = o && lands(m, c, o), D = q && flat(q, hoop), me = max(0.2, max(worth(m, c, a.D), 1.45 - max(0, a.D - 25) * 0.03) - (soon < 0.5 ? 0.6 : k.tight > 1.5 ? 0.3 : 0));
    if (q?.ok && D < 50 && abs(steerToward(c, q.x - c.p.x, q.z - c.p.z)) < 1.6 && worth(m, o, D) + min(q.room, 1) * 0.2 - q.t * 0.25 + (o.bot ? 0 : 0.15) > me && m.rand() < [0.4, 0.65, 0.85][S]) { k.ps = 0.55; k.fire = false; }
  }
  if (dodge(m, c, k.sx ?? hoop.x, k.sz ?? 0, dt, KINDS)) { k.fire = false; return; }
  if (k.fire) {
    // square up, get to the speed that throws it from here, and let go when the ring is where they want it
    drive(m, c, hoop.x, hoop.z); const v = m.flipThrow(c), l = m.landing(b.p, v), past = l ? ((l.x - hoop.x) * (hoop.x - b.p.x) + (l.z - hoop.z) * (hoop.z - b.p.z)) / (hypot(hoop.x - b.p.x, hoop.z - b.p.z) || 1) : -99;
    const want = MIDDLE + clamp(k.miss * off(S, a.D), -9, 9), over = past - want, on = abs(a.ang) * a.D < (S ? 3.6 : 4.4); out.throttle = over > 1 ? (c.speed > 3 ? -0.85 : 0) : PUSH[S];
    if (!c.was && canFlip(c) && on && (abs(over) < 1.4 || (over > 0 && c.speed < 4))) { out.action = true; return; }
    if (a.D < REACH[0] || a.D > REACH[1] + 4 || abs(a.ang) > 1.2 || !front) k.fire = false; return;
  }
  // already close: straight up the wall for a slam, now and then
  if (k.sf && front && a.D < 30 && c.p.x * s > 22 && c.speed > 16) { const z = c.p.z < 0 ? -1 : 1, slope = abs(steerToward(c, hoop.x - s * 10 - c.p.x, z * 9 - c.p.z)); if (slope < 0.6) { k.sf = false; if (soon > 0.4 && m.rand() < SLAM[S]) { k.sl = z; k.st = m.time; return slam(m, c); } } }
  if (due(k, 'pl', dt, [1.2, 0.7, 0.4][S])) plan(m, c);
  if (k.away || a.D < REACH[0]) k.away = a.D < 27; // too close to throw: back out
  let x = k.sx, z = k.sz; if (k.away) { x = hoop.x - s * 46; z = c.p.z > 0 ? 15 : -15; }
  else {
    // throw from here? When it points about right, and driving on would not buy anything better than what is there now
    const near = nearest(foes(m, c), c.p)[1], on = near < 22 ? HURRY[S] : 0.2, wait = abs(c.speed - need(a.D)) / 85 + max(0, abs(a.ang) - 0.2) / 3, here = worth(m, c, a.D) * (soon < 0.12 ? 0.6 : 1) - wait * on, there = worth(m, c, k.sd) - eta(c, k.sx, k.sz, 4) * on;
    if (front && b.holdT > 0.2 && a.D > REACH[0] + 1 && a.D < REACH[1] && abs(a.ang) < 0.9 && (late || here > there)) { k.fire = true; return carry(m, c, 0); }
    if (flat(c.p, { x, z }) < 6 || (a.D < k.sd + 4 && front)) { x = hoop.x; z = hoop.z; }
  }
  // it is behind us: pull both back and let go, and the car faces the other way with the ball still on board
  if (due(k, 'rl', dt, 0.25) && !(k.calm > 0) && canFlip(c) && c.speed > 15 && c.p.y < 2.5 && abs(steerToward(c, x - c.p.x, z - c.p.z)) > 2.1 && flat(c.p, { x, z }) > 12 && m.rand() < ROUND[S]) { k.calm = 0.8; move(c, ABOUT); return; }
  weave(m, c, x, z, dt);
}
export function quick(m, c, dt) { if (m.owner === c) carry(m, c, dt); else team(m, c, dt, { want: 26, nerve: PATIENT[m.skill] }); }
