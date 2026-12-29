// Slingshot: pull back and the car rears up, further back throws further, let go to shoot, push to keep the ball. Part of the car's own speed goes with
// the ball, so shots on the move are flat: fine from far out, hopeless from close in.
import { THROW } from './config.js';
import { PUSH, REACT, HOOPS, flat, clamp, out, due, job, drive, weave, danger, team, foes, eta, lands, give, nearest, dodge, slam, steerToward, from, front, wing, inside, blocked, high, ROLL, LEAP } from './brain.js';
const { abs, hypot, max, min, sin, cos } = Math;

//               rookie pro  all-star
export const MISS  = [12, 7.6, 5];       // how far long or short a shot can be from 25 away. Closer in it is less, from far out more
export const MOVE  = [6, 16, 28];        // how fast they dare to be going as they shoot
export const HURRY = [0.6, 0.9, 1.1];    // with a rival close, points they think another second of driving costs them
export const SLAM  = [0.15, 0.4, 0.65];  // how often they fancy a slam when they are already close
export const PATIENT = [1.5, 1.2, 1.4]; // more than 1: they wait longer than usual before they flip for the ball
export const LONG  = [3, 4, 4];        // how many of the nine spots they consider are outside the arc
const KINDS = [...ROLL, LEAP], REACH = [16, 52]; // from here to there a shot can get to the hoop
const off = (S, D) => MISS[S] * (0.45 + D / 45), pace = (S, D) => min(MOVE[S], clamp((D - 25) * 1.05, 0, 30)); // the most speed that still leaves a decent arc from here

// How good is a shot from here? Points it is worth on average
export function worth(m, c, D) { if (D < REACH[0] || D > REACH[1]) return 0; const e = off(m.skill, D) / 9.6; return (D > THROW.threeLine + 0.5 ? 3 : 2) * min(0.97, 1 / (1 + e * e)); }
// Pick a place to shoot from: worth it, not far out of the way, nobody standing on it
function plan(m, c) {
  const k = c.bot, S = m.skill, h = HOOPS[c.team], left = m.overtime ? 99 : m.clock, down = m.score[1 - c.team] - m.score[c.team]; let best = -1e9;
  for (let i = 0; i < 9; i++) {
    const three = i < LONG[S], D = three ? THROW.threeLine + 1.5 + m.rand() * 9 : 18 + m.rand() * 12, a = (m.rand() - 0.5) * (three ? 1.7 : 2), q = from(h, cos(a) * D, sin(a) * D), { x, z } = inside(q.x, q.z, 8), go = eta(c, x, z, 3);
    const room = min(16, ...foes(m, c).map((o) => flat({ x: o.p.x + o.v.x * 0.4, z: o.p.z + o.v.z * 0.4 }, { x, z })));
    const score = worth(m, c, flat({ x, z }, h)) - (blocked({ x, z }, h) ? 3 : 0) + room * 0.035 - go * 0.3 + (left < 14 && down === 3 && three ? 1 : 0) - (go > left - 1 ? 3 : 0) + m.rand() * [0.7, 0.35, 0.15][S]; if (score > best) { best = score; Object.assign(k, { sx: x, sz: z, sd: D }); }
  }
}

function carry(m, c, dt) {
  const k = c.bot, S = m.skill, b = m.ball, hoop = HOOPS[c.team], a = m.aim(c), up = c.arms[0].state === 'up';
  if (job(k, 'ball')) Object.assign(k, { fire: false, fk: false, tap: 0, away: false, sl: 0, since: m.time, pl: 0, sf: true, miss: (m.rand() + m.rand() + m.rand() - 1.5) / 0.75 });
  const ahead = front(hoop, c.p) > 10.5 && high(c.p) < 3 && !blocked(c.p, hoop), soon = danger(m, c), late = m.time - k.since > 7 || (m.clock < 2.604 && !m.overtime && !m.practice);
  if (k.sl) { if (m.time - k.st > 2.6) k.sl = 0; else return slam(m, c); }
  // a quick pull and let go is a pass
  if (k.tap > 0) { k.tap -= dt; out.action = k.tap > 0; if (up && !out.action && !lands(m, c, m.openMate(c)).ok) out.fake = true; drive(m, c, hoop.x, hoop.z); return; } // they moved off: keep it
  if (up && !k.fire) out.fake = true; // reared up and changed our mind: push it back down, letting go would throw it
  if (!up && !c.was && m.size > 1 && b.holdT > 0.3 && c.arms[0].state === 'down' && due(k, 'pt', dt, [0.5, 0.35, 0.25][S])) {
    const o = m.openMate(c); if (give(m, c, o, a.D, worth, soon)) { k.tap = 0.0625; out.action = true; drive(m, c, hoop.x, hoop.z); return; }
  }
  if (!up && dodge(m, c, k.sx ?? hoop.x, k.sz ?? 0, dt, KINDS)) { k.fire = false; return; }
  if (k.fire) {
    // square up, get down to a speed that leaves an arc, rear up, and let go when the flight looks right. With team-mates a very short pull is a pass, so not too soon
    drive(m, c, hoop.x, hoop.z); const want = pace(S, a.D); out.throttle = c.speed > want + 2 ? -0.8 : c.speed < want - 2 ? PUSH[S] : 0; out.steer *= 0.8;
    const [q] = m.raised(c), v = m.throwOf(c, [q || 0, q || 0]), lead = 0.07, p = { x: b.p.x + c.v.x * lead, y: b.p.y, z: b.p.z + c.v.z * lead }, l = m.landing(p, v), past = l ? ((l.x - hoop.x) * (hoop.x - p.x) + (l.z - hoop.z) * (hoop.z - p.z)) / (hypot(hoop.x - p.x, hoop.z - p.z) || 1) : -99;
    if (!up) {
      if (!c.was && abs(a.ang) * a.D < 5 && c.speed < want + 9) out.action = c.arms[0].state === 'down' && c.arms[0].rest <= 0;
      if (a.D < REACH[0] || abs(a.ang) > 1.2 || !ahead) k.fire = out.action = false; return;
    }
    const goal = 2 + min(1, c.speed / 20) + clamp(k.miss * off(S, a.D), -9, 9); out.action = !(q > 0.99 || (q > (m.size > 1 ? 0.155 : 0.06) && past > goal));
    if (S && !k.fk && soon < REACT[S] && past < goal - 9 && !late && m.rand() < dt * [0, 3, 8][S]) { out.fake = k.fk = true; k.fire = false; k.pl = 0; } // no time for this one: keep the ball
    if (abs(a.ang) > 0.7) { out.fake = true; k.fire = false; } return;
  }
  // already close: straight up the wall for a slam, now and then
  if (k.sf && ahead && a.D < 30 && c.speed > 16) { const z = wing(hoop, c.p) < 0 ? -1 : 1, q = from(hoop, 8, z * 9), slope = abs(steerToward(c, q.x - c.p.x, q.z - c.p.z)); if (slope < 0.6) { k.sf = false; if (soon > 0.4 && m.rand() < SLAM[S]) { k.sl = z; k.st = m.time; return slam(m, c); } } }
  if (k.away || a.D < REACH[0]) { k.away = a.D < 28; const q = from(hoop, 44, wing(hoop, c.p) > 0 ? 15 : -15); weave(m, c, q.x, q.z, dt); return; } // too close to shoot: back out
  if (due(k, 'pl', dt, [1.2, 0.7, 0.4][S])) plan(m, c);
  // shoot from here? When it points about right, and driving on would not buy anything better than what is there now
  const near = nearest(foes(m, c), c.p)[1], on = near < 22 ? HURRY[S] : 0.2, wait = max(0, c.speed - pace(S, a.D) - 9) / 85 + max(0, abs(a.ang) - 0.2) / 3, here = worth(m, c, a.D) * (soon < 0.12 ? 0.6 : 1) - wait * on, there = worth(m, c, k.sd) - eta(c, k.sx, k.sz, 4) * on;
  if (ahead && a.D > REACH[0] + 2 && a.D < REACH[1] && abs(a.ang) < 0.9 && c.arms[0].state === 'down' && (late || here > there)) { k.fire = true; return carry(m, c, 0); }
  let x = k.sx, z = k.sz; if (flat(c.p, { x, z }) < 6 || (a.D < k.sd + 4 && ahead)) { x = hoop.x; z = hoop.z; } weave(m, c, x, z, dt);
}
export function sling(m, c, dt) { if (m.owner === c) carry(m, c, dt); else team(m, c, dt, { want: 26, nerve: PATIENT[m.skill] }); }
